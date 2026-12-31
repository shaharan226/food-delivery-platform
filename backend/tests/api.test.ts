
import request from "supertest";
import bcrypt from "bcrypt";
import app from "../src/app";
import prisma from "../src/prisma";
import crypto from "crypto";
import { closeCache } from "../src/cache";

const stamp = Date.now();
const pw = "abc12345";

const emails = {
  cust: `cust_${stamp}@t.com`,
  owner: `owner_${stamp}@t.com`,
  rider: `rider_${stamp}@t.com`,
  rider2: `rider2_${stamp}@t.com`,
  public: `public_${stamp}@t.com`,
  escalation: `escalation_${stamp}@t.com`,
};

let custToken = "";
let ownerToken = "";
let riderToken = "";
let rider2Token = "";

let restaurantId = 0;
let itemId = 0;
let orderId = 0;

const auth = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

async function createTestUser(
  email: string,
  name: string,
  role: "CUSTOMER" | "RESTAURANT" | "RIDER"
) {
  return prisma.user.create({
    data: {
      email,
      name,
      role,
      passwordHash: await bcrypt.hash(pw, 10),
    },
  });
}

async function login(email: string) {
  const response = await request(app)
    .post("/api/auth/login")
    .send({ email, password: pw });

  if (response.status !== 200 || !response.body.accessToken) {
    throw new Error(`Login failed for ${email}`);
  }

  return response.body.accessToken as string;
}

beforeAll(async () => {
  await createTestUser(emails.cust, "Cust", "CUSTOMER");
  await createTestUser(emails.owner, "Owner", "RESTAURANT");
  await createTestUser(emails.rider, "Rider", "RIDER");
  await createTestUser(emails.rider2, "Rider Two", "RIDER");

  custToken = await login(emails.cust);
  ownerToken = await login(emails.owner);
  riderToken = await login(emails.rider);
  rider2Token = await login(emails.rider2);
});

afterAll(async () => {
      closeCache();
  await prisma.$disconnect();
  const users = await prisma.user.findMany({
    where: {
      email: { in: Object.values(emails) },
    },
    select: { id: true },
  });

  const userIds = users.map((user) => user.id);

  const restaurants = await prisma.restaurant.findMany({
    where: { ownerId: { in: userIds } },
    select: { id: true },
  });

  const restaurantIds = restaurants.map((restaurant) => restaurant.id);

  const orders = await prisma.order.findMany({
    where: {
      OR: [
        { customerId: { in: userIds } },
        { riderId: { in: userIds } },
        { restaurantId: { in: restaurantIds } },
      ],
    },
    select: { id: true },
  });

  const orderIds = orders.map((order) => order.id);

  if (orderIds.length > 0) {
    await prisma.orderItem.deleteMany({
      where: { orderId: { in: orderIds } },
    });

    await prisma.order.deleteMany({
      where: { id: { in: orderIds } },
    });
  }

  if (restaurantIds.length > 0) {
    await prisma.menuItem.deleteMany({
      where: { restaurantId: { in: restaurantIds } },
    });

    await prisma.restaurant.deleteMany({
      where: { id: { in: restaurantIds } },
    });
  }

  if (userIds.length > 0) {
    await prisma.refreshToken.deleteMany({
      where: { userId: { in: userIds } },
    });

    await prisma.user.deleteMany({
      where: { id: { in: userIds } },
    });
  }

  await prisma.$disconnect();
});

describe("Health & auth", () => {
  it("health ok", async () => {
    expect((await request(app).get("/health")).status).toBe(200);
  });

  it("rejects invalid register", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ email: "bad", password: "1" });

    expect(response.status).toBe(400);
  });

  it("registers a new account as CUSTOMER by default", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        email: emails.public,
        password: pw,
        name: "Public Customer",
      });

    expect(response.status).toBe(201);
    expect(response.body.role).toBe("CUSTOMER");

    const user = await prisma.user.findUnique({
      where: { email: emails.public },
    });

    expect(user?.role).toBe("CUSTOMER");
  });

  it("rejects public role escalation", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        email: emails.escalation,
        password: pw,
        name: "Unauthorized Owner",
        role: "RESTAURANT",
      });

    expect(response.status).toBe(400);

    const user = await prisma.user.findUnique({
      where: { email: emails.escalation },
    });

    expect(user).toBeNull();
  });

  it("rejects duplicate email", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({
        email: emails.cust,
        password: pw,
        name: "Duplicate",
      });

    expect(response.status).toBe(409);
  });

  it("rejects wrong password", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({
        email: emails.cust,
        password: "wrongpass",
      });

    expect(response.status).toBe(401);
  });

  it("rejects login from an untrusted origin", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set("Origin", "https://malicious.example")
      .send({
        email: emails.cust,
        password: pw,
      });

    expect(response.status).toBe(403);
  });

  it("rejects refresh from an untrusted origin", async () => {
    const response = await request(app)
      .post("/api/auth/refresh")
      .set("Origin", "https://malicious.example");

    expect(response.status).toBe(403);
  });

  it("rejects logout from an untrusted origin", async () => {
    const response = await request(app)
      .post("/api/auth/logout")
      .set("Origin", "https://malicious.example");

    expect(response.status).toBe(403);
  });

  it("refresh rotates token", async () => {
    const agent = request.agent(app);

    await agent.post("/api/auth/login").send({
      email: emails.cust,
      password: pw,
    });

    const response = await agent.post("/api/auth/refresh");

    expect(response.status).toBe(200);
    expect(response.body.accessToken).toBeDefined();
  });

  it("allows only one concurrent refresh using the same token", async () => {
    const loginResponse = await request(app)
      .post("/api/auth/login")
      .send({
        email: emails.cust,
        password: pw,
      });

    expect(loginResponse.status).toBe(200);

    const setCookie = loginResponse.headers["set-cookie"];

    expect(setCookie).toBeDefined();

    const cookie = (Array.isArray(setCookie) ? setCookie[0] : setCookie)
      .split(";")[0];

    const activeTokensBefore = await prisma.refreshToken.count({
      where: {
        userId: (
          await prisma.user.findUniqueOrThrow({
            where: { email: emails.cust },
            select: { id: true },
          })
        ).id,
        revoked: false,
        expiresAt: { gt: new Date() },
      },
    });

    const responses = await Promise.all([
      request(app)
        .post("/api/auth/refresh")
        .set("Cookie", cookie),

      request(app)
        .post("/api/auth/refresh")
        .set("Cookie", cookie),
    ]);

    const statuses = responses
      .map((response) => response.status)
      .sort((a, b) => a - b);

    expect(statuses).toEqual([200, 401]);

    const user = await prisma.user.findUnique({
      where: { email: emails.cust },
      select: { id: true },
    });

    expect(user).not.toBeNull();

    const activeTokens = await prisma.refreshToken.count({
      where: {
        userId: user!.id,
        revoked: false,
        expiresAt: { gt: new Date() },
      },
    });

    expect(activeTokens).toBe(activeTokensBefore);
  });
});

describe("RBAC", () => {
  it("blocks requests without token", async () => {
    const response = await request(app).get("/api/restaurants");
    expect(response.status).toBe(401);
  });

  it("customer cannot create restaurant", async () => {
    const response = await request(app)
      .post("/api/restaurants")
      .set(auth(custToken))
      .send({
        name: "Unauthorized Kitchen",
        address: "Nashik",
      });

    expect(response.status).toBe(403);
  });

  it("owner creates restaurant and menu", async () => {
    const restaurantResponse = await request(app)
      .post("/api/restaurants")
      .set(auth(ownerToken))
      .send({
        name: "Test Kitchen",
        address: "Nashik",
      });

    expect(restaurantResponse.status).toBe(201);
    restaurantId = restaurantResponse.body.id;

    const menuResponse = await request(app)
      .post(`/api/restaurants/${restaurantId}/menu`)
      .set(auth(ownerToken))
      .send({
        name: "Dosa",
        price: 100.5,
      });

    expect(menuResponse.status).toBe(201);
    itemId = menuResponse.body.id;
  });
});

describe("Orders & status flow", () => {
  it("places order with server-side pricing", async () => {
    const response = await request(app)
      .post("/api/orders")
      .set(auth(custToken))
      .send({
        restaurantId,
        deliveryAddress: "123 Main Road, Hyderabad",
        customerPhone: "9876543210",
        items: [{ menuItemId: itemId, quantity: 3 }],
      });

    expect(response.status).toBe(201);
    expect(Number(response.body.totalPrice)).toBe(301.5);
    expect(response.body.status).toBe("PLACED");

    orderId = response.body.id;
  });

  it("rejects invalid items", async () => {
    const response = await request(app)
      .post("/api/orders")
      .set(auth(custToken))
      .send({
        restaurantId,
        deliveryAddress: "123 Main Road, Hyderabad",
        customerPhone: "9876543210",
        items: [{ menuItemId: 999999, quantity: 1 }],
      });

    expect(response.status).toBe(400);
  });

  it("rider cannot skip delivery steps", async () => {
    const response = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set(auth(riderToken))
      .send({ status: "DELIVERED" });

    expect(response.status).toBe(409);
  });

  it("completes restaurant preparation flow", async () => {
    for (const status of ["ACCEPTED", "PREPARING", "READY"]) {
      const response = await request(app)
        .patch(`/api/orders/${orderId}/status`)
        .set(auth(ownerToken))
        .send({ status });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe(status);
    }
  });

  it("allows only one rider to claim an order concurrently", async () => {
    const responses = await Promise.all([
      request(app)
        .patch(`/api/orders/${orderId}/status`)
        .set(auth(riderToken))
        .send({ status: "PICKED_UP" }),

      request(app)
        .patch(`/api/orders/${orderId}/status`)
        .set(auth(rider2Token))
        .send({ status: "PICKED_UP" }),
    ]);

    const statuses = responses.map((response) => response.status).sort();

    expect(statuses).toEqual([200, 409]);

    const winner = responses.find((response) => response.status === 200);

    expect(winner).toBeDefined();
    expect(winner?.body.status).toBe("PICKED_UP");

    const savedOrder = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(savedOrder?.status).toBe("PICKED_UP");
    expect([savedOrder?.riderId]).toContain(winner?.body.riderId);
  });

  it("allows only the assigned rider to deliver", async () => {
    const savedOrder = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(savedOrder?.riderId).toBeDefined();

    const winningToken =
      savedOrder?.riderId ===
      (await prisma.user.findUnique({
        where: { email: emails.rider },
        select: { id: true },
      }))?.id
        ? riderToken
        : rider2Token;

    const losingToken =
      winningToken === riderToken ? rider2Token : riderToken;

    const rejected = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set(auth(losingToken))
      .send({ status: "DELIVERED" });

    expect(rejected.status).toBe(403);

    const delivered = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set(auth(winningToken))
      .send({ status: "DELIVERED" });

    expect(delivered.status).toBe(200);
    expect(delivered.body.status).toBe("DELIVERED");
  });
});


describe("Webhook", () => {
  const testSecret = "jest-only-webhook-secret-123456789";
  const previousSecret = process.env.WEBHOOK_SECRET;

  beforeAll(() => {
    process.env.WEBHOOK_SECRET = testSecret;
  });

  afterAll(() => {
    if (previousSecret === undefined) {
      delete process.env.WEBHOOK_SECRET;
    } else {
      process.env.WEBHOOK_SECRET = previousSecret;
    }
  });

  function signedRequest(payload: {
    orderId?: number;
    status?: string;
  }) {
    const rawBody = Buffer.from(JSON.stringify(payload));

    const signature = crypto
      .createHmac("sha256", testSecret)
      .update(rawBody)
      .digest("hex");

    return request(app)
  .post("/api/webhooks/payment")
  .set("Content-Type", "application/json")
  .set("x-signature", signature)
  .send(payload);
  }

  it("rejects bad signature", async () => {
    const response = await request(app)
      .post("/api/webhooks/payment")
      .set("x-signature", "fake")
      .send({ orderId, status: "paid" });

    expect(response.status).toBe(401);
  });

  it("rejects missing signature", async () => {
    const response = await request(app)
      .post("/api/webhooks/payment")
      .send({ orderId, status: "paid" });

    expect(response.status).toBe(401);
  });

  it("rejects invalid payload with valid signature", async () => {
    const response = await signedRequest({
      orderId,
      status: "pending",
    });

    expect(response.status).toBe(400);
  });

    it("returns 404 for unknown order ID", async () => {
    const response = await signedRequest({
      orderId: 999999999,
      status: "paid",
    });

    expect(response.status).toBe(404);
    expect(response.body.error).toBe("Order not found");
  });

  it("marks order as paid with valid signature", async () => {
    const response = await signedRequest({
      orderId,
      status: "paid",
    });

    expect(response.status).toBe(200);
    expect(response.body.received).toBe(true);

    const updatedOrder = await prisma.order.findUnique({
      where: { id: orderId },
    });

    expect(updatedOrder?.paymentPaid).toBe(true);
  });
});
