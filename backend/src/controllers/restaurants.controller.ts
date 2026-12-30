
import { Response, NextFunction } from "express";
import { z } from "zod";
import prisma from "../prisma";
import { AuthRequest } from "../middleware/auth.middleware";
import { cached, invalidate } from "../cache";

const restaurantSchema = z.object({
  name: z.string().min(1),
  address: z.string().min(1),
});

const menuSchema = z.object({
  name: z.string().min(1),
  price: z.number().positive(),
  available: z.boolean().optional(),
});

const menuUpdateSchema = menuSchema.partial();

const RESTAURANTS_CACHE_KEY = "restaurants:list";
const MENU_CACHE_KEY = (restaurantId: number) =>
  `restaurant:${restaurantId}:menu`;

export async function createRestaurant(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const p = restaurantSchema.safeParse(req.body);

    if (!p.success) {
      return res.status(400).json({ error: "Invalid input" });
    }

    const restaurant = await prisma.restaurant.create({
      data: {
        ...p.data,
        ownerId: req.user!.userId,
      },
    });

    await invalidate(RESTAURANTS_CACHE_KEY);

    return res.status(201).json(restaurant);
  } catch (e) {
    next(e);
  }
}

export async function listRestaurants(
  _req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const restaurants = await cached(
      RESTAURANTS_CACHE_KEY,
      60,
      () =>
        prisma.restaurant.findMany({
          orderBy: { createdAt: "desc" },
        })
    );

    console.log("RESTAURANTS FROM DATABASE:", restaurants.length);

    return res.status(200).json(restaurants);
  } catch (e) {
    next(e);
  }
}

export async function getMenu(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const restaurantId = Number(req.params.id);

    if (!Number.isInteger(restaurantId) || restaurantId <= 0) {
      return res.status(400).json({ error: "Invalid id" });
    }

    const items = await cached(
      MENU_CACHE_KEY(restaurantId),
      60,
      () =>
        prisma.menuItem.findMany({
          where: {
            restaurantId,
            available: true,
          },
        })
    );

    return res.status(200).json(items);
  } catch (e) {
    next(e);
  }
}

async function ownsRestaurant(userId: number, restaurantId: number) {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
  });

  return restaurant !== null && restaurant.ownerId === userId;
}

export async function addMenuItem(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const restaurantId = Number(req.params.id);
    const p = menuSchema.safeParse(req.body);

    if (
      !Number.isInteger(restaurantId) ||
      restaurantId <= 0 ||
      !p.success
    ) {
      return res.status(400).json({ error: "Invalid input" });
    }

    if (!(await ownsRestaurant(req.user!.userId, restaurantId))) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const item = await prisma.menuItem.create({
      data: {
        ...p.data,
        restaurantId,
      },
    });

    await invalidate(MENU_CACHE_KEY(restaurantId));

    return res.status(201).json(item);
  } catch (e) {
    next(e);
  }
}

export async function updateMenuItem(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const id = Number(req.params.itemId);
    const p = menuUpdateSchema.safeParse(req.body);

    if (!Number.isInteger(id) || id <= 0 || !p.success) {
      return res.status(400).json({ error: "Invalid input" });
    }

    const item = await prisma.menuItem.findUnique({
      where: { id },
      include: { restaurant: true },
    });

    if (!item) {
      return res.status(404).json({ error: "Item not found" });
    }

    if (item.restaurant.ownerId !== req.user!.userId) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const updatedItem = await prisma.menuItem.update({
      where: { id },
      data: p.data,
    });

    await invalidate(MENU_CACHE_KEY(item.restaurantId));

    return res.status(200).json(updatedItem);
  } catch (e) {
    next(e);
  }
}

export async function deleteMenuItem(
  req: AuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const id = Number(req.params.itemId);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "Invalid id" });
    }

    const item = await prisma.menuItem.findUnique({
      where: { id },
      include: { restaurant: true },
    });

    if (!item) {
      return res.status(404).json({ error: "Item not found" });
    }

    if (item.restaurant.ownerId !== req.user!.userId) {
      return res.status(403).json({ error: "Forbidden" });
    }

    await prisma.menuItem.delete({
      where: { id },
    });

    await invalidate(MENU_CACHE_KEY(item.restaurantId));

    return res.status(200).json({ message: "Deleted" });
  } catch (e) {
    next(e);
  }
}
