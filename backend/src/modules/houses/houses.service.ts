import type { CreateHouseInput, UpdateHouseInput } from '@goliath/shared';
import { prisma } from '../../config/prisma';
import { notFound } from '../../utils/errors';
import { serializeHouse } from '../../utils/serialize';

export async function listHouses(farmId: string) {
  const houses = await prisma.house.findMany({
    where: { farmId },
    orderBy: { name: 'asc' }
  });
  return houses.map(serializeHouse);
}

export async function createHouse(farmId: string, input: CreateHouseInput) {
  const house = await prisma.house.create({
    data: { farmId, name: input.name, surfaceSqm: input.surfaceSqm }
  });
  return serializeHouse(house);
}

export async function updateHouse(farmId: string, houseId: string, input: UpdateHouseInput) {
  const existing = await prisma.house.findFirst({ where: { id: houseId, farmId } });
  if (!existing) throw notFound('Bâtiment introuvable');

  const house = await prisma.house.update({
    where: { id: houseId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.surfaceSqm !== undefined ? { surfaceSqm: input.surfaceSqm } : {})
    }
  });
  return serializeHouse(house);
}

export async function deleteHouse(farmId: string, houseId: string) {
  const existing = await prisma.house.findFirst({ where: { id: houseId, farmId } });
  if (!existing) throw notFound('Bâtiment introuvable');
  await prisma.house.delete({ where: { id: houseId } });
}
