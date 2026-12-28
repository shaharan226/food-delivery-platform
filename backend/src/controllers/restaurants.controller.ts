import { Response, NextFunction } from "express";
import { z } from "zod";
import prisma from "../prisma";
import { AuthRequest } from "../middleware/auth.middleware";

const restaurantSchema = z.object({ name: z.string().min(1), address: z.string().min(1) });
const menuSchema = z.object({ name: z.string().min(1), price: z.number().positive(), available: z.boolean().optional() });
const menuUpdateSchema = menuSchema.partial();

export async function createRestaurant(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const p = restaurantSchema.safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: "Invalid input" });
    const r = await prisma.restaurant.create({ data: { ...p.data, ownerId: req.user!.userId } });
    res.status(201).json(r);
  } catch (e) {
    next(e);
  }
}

export async function listRestaurants(_req: AuthRequest, res: Response, next: NextFunction) {
  try {
    res.status(200).json(await prisma.restaurant.findMany({ orderBy: { createdAt: "desc" } }));
  } catch (e) {
    next(e);
  }
}

export async function getMenu(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const restaurantId = Number(req.params.id);
    if (!Number.isInteger(restaurantId)) return res.status(400).json({ error: "Invalid id" });
    const items = await prisma.menuItem.findMany({ where: { restaurantId, available: true } });
    res.status(200).json(items);
  } catch (e) {
    next(e);
  }
}

async function ownsRestaurant(userId: number, restaurantId: number) {
  const r = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
  return r !== null && r.ownerId === userId;
}

export async function addMenuItem(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const restaurantId = Number(req.params.id);
    const p = menuSchema.safeParse(req.body);
    if (!Number.isInteger(restaurantId) || !p.success) return res.status(400).json({ error: "Invalid input" });
    if (!(await ownsRestaurant(req.user!.userId, restaurantId))) return res.status(403).json({ error: "Forbidden" });
    const item = await prisma.menuItem.create({ data: { ...p.data, restaurantId } });
    res.status(201).json(item);
  } catch (e) {
    next(e);
  }
}

export async function updateMenuItem(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.itemId);
    const p = menuUpdateSchema.safeParse(req.body);
    if (!Number.isInteger(id) || !p.success) return res.status(400).json({ error: "Invalid input" });
    const item = await prisma.menuItem.findUnique({ where: { id }, include: { restaurant: true } });
    if (!item) return res.status(404).json({ error: "Item not found" });
    if (item.restaurant.ownerId !== req.user!.userId) return res.status(403).json({ error: "Forbidden" });
    res.status(200).json(await prisma.menuItem.update({ where: { id }, data: p.data }));
  } catch (e) {
    next(e);
  }
}

export async function deleteMenuItem(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.itemId);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });
    const item = await prisma.menuItem.findUnique({ where: { id }, include: { restaurant: true } });
    if (!item) return res.status(404).json({ error: "Item not found" });
    if (item.restaurant.ownerId !== req.user!.userId) return res.status(403).json({ error: "Forbidden" });
    await prisma.menuItem.delete({ where: { id } });
    res.status(200).json({ message: "Deleted" });
  } catch (e) {
    next(e);
  }
}