import request from "supertest";
import app from "../src/app";
import prisma from "../src/prisma";

const stamp = Date.now();
const pw = "abc12345";
const emails = {
  cust: `cust_${stamp}@t.com`,
  owner: `owner_${stamp}@t.com`,
  rider: `rider_${stamp}@t.com`,
};
let custToken = "", ownerToken = "", riderToken = "";
let restaurantId = 0, itemId = 0, orderId = 0;
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

async function signup(email: string, role: string, name: string) {
  await request(app).post("/api/auth/register").send({ email, password: pw, name, role });
  const res = await request(app).post("/api/auth/login").send({ email, password: pw });
  return res.body.accessToken as string;
}

beforeAll(async () => {
  custToken = await signup(emails.cust, "CUSTOMER", "Cust");
  ownerToken = await signup(emails.owner, "RESTAURANT", "Owner");
  riderToken = await signup(emails.rider, "RIDER", "Rider");
});

afterAll(async () => {
  const users = await prisma.user.findMany({
    where: { email: { in: Object.values(emails) } },
    select: { id: true },
  });
  const ids = users.map((u) => u.id);
  await prisma.order.deleteMany({
    where: { OR: [{ customerId: { in: ids } }, { riderId: { in: ids } }] },
  });
  await prisma.restaurant.deleteMany({ where: { ownerId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
});

describe("Health & auth", () => {
  it("health ok", async () => {
    expect((await request(app).get("/health")).status).toBe(200);
  });
  it("rejects invalid register", async () => {
    const r = await request(app).post("/api/auth/register").send({ email: "bad", password: "1" });
    expect(r.status).toBe(400);
  });
  it("rejects duplicate email", async () => {
    const r = await request(app).post("/api/auth/register").send({ email: emails.cust, password: pw, name: "x" });
    expect(r.status).toBe(409);
  });
  it("rejects wrong password", async () => {
    const r = await request(app).post("/api/auth/login").send({ email: emails.cust, password: "wrongpass" });
    expect(r.status).toBe(401);
  });
  it("refresh rotates token", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({ email: emails.cust, password: pw });
    const r = await agent.post("/api/auth/refresh");
    expect(r.status).toBe(200);
    expect(r.body.accessToken).toBeDefined();
  });
});

describe("RBAC", () => {
  it("blocks no token", async () => {
    expect((await request(app).get("/api/restaurants")).status).toBe(401);
  });
  it("customer cannot create restaurant", async () => {
    const r = await request(app).post("/api/restaurants").set(auth(custToken)).send({ name: "X", address: "Y" });
    expect(r.status).toBe(403);
  });
  it("owner creates restaurant and menu", async () => {
    const r = await request(app).post("/api/restaurants").set(auth(ownerToken)).send({ name: "Test Kitchen", address: "Nashik" });
    expect(r.status).toBe(201);
    restaurantId = r.body.id;
    const m = await request(app).post(`/api/restaurants/${restaurantId}/menu`).set(auth(ownerToken)).send({ name: "Dosa", price: 100.5 });
    expect(m.status).toBe(201);
    itemId = m.body.id;
  });
});

describe("Orders & status flow", () => {
  it("places order with server-side pricing", async () => {
    const r = await request(app)
      .post("/api/orders")
      .set(auth(custToken))
      .send({
        restaurantId,
        deliveryAddress: "123 Main Road, Hyderabad",
        customerPhone: "9876543210",
        items: [{ menuItemId: itemId, quantity: 3 }],
      });

    expect(r.status).toBe(201);
    expect(Number(r.body.totalPrice)).toBe(301.5);
    expect(r.body.status).toBe("PLACED");
    orderId = r.body.id;
  });

  it("rejects invalid items", async () => {
    const r = await request(app)
      .post("/api/orders")
      .set(auth(custToken))
      .send({
        restaurantId,
        deliveryAddress: "123 Main Road, Hyderabad",
        customerPhone: "9876543210",
        items: [{ menuItemId: 999999, quantity: 1 }],
      });

    expect(r.status).toBe(400);
  });

  it("rider cannot skip steps", async () => {
    const r = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set(auth(riderToken))
      .send({ status: "DELIVERED" });

    expect(r.status).toBe(409);
  });

  it("full flow works", async () => {
    for (const s of ["ACCEPTED", "PREPARING", "READY"]) {
      const r = await request(app)
        .patch(`/api/orders/${orderId}/status`)
        .set(auth(ownerToken))
        .send({ status: s });

      expect(r.status).toBe(200);
    }

    for (const s of ["PICKED_UP", "DELIVERED"]) {
      const r = await request(app)
        .patch(`/api/orders/${orderId}/status`)
        .set(auth(riderToken))
        .send({ status: s });

      expect(r.status).toBe(200);
      expect(r.body.status).toBe(s);
    }
  });
});

describe("Webhook", () => {
  it("rejects bad signature", async () => {
    const r = await request(app).post("/api/webhooks/payment").set("x-signature", "fake").send({ orderId, status: "paid" });
    expect(r.status).toBe(401);
  });
});