import type { AddMemberInput, CreateFarmInput } from '@goliath/shared';
import { prisma } from '../../config/prisma';
import { conflict, notFound } from '../../utils/errors';

export async function createFarm(userId: string, input: CreateFarmInput) {
  const farm = await prisma.$transaction(async (tx) => {
    const created = await tx.farm.create({ data: { name: input.name } });
    await tx.farmMember.create({
      data: { farmId: created.id, userId, role: 'OWNER' }
    });
    return created;
  });

  return { id: farm.id, name: farm.name, role: 'OWNER' as const };
}

export async function listFarms(userId: string) {
  const memberships = await prisma.farmMember.findMany({
    where: { userId },
    include: { farm: true },
    orderBy: { farm: { createdAt: 'asc' } }
  });

  return memberships.map((membership) => ({
    id: membership.farm.id,
    name: membership.farm.name,
    role: membership.role
  }));
}

export async function listMembers(farmId: string) {
  const members = await prisma.farmMember.findMany({
    where: { farmId },
    include: { user: { select: { id: true, email: true, name: true } } },
    orderBy: { user: { name: 'asc' } }
  });

  return members.map((member) => ({
    id: member.id,
    userId: member.userId,
    email: member.user.email,
    name: member.user.name,
    role: member.role
  }));
}

export async function addMember(farmId: string, input: AddMemberInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase().trim() } });
  if (!user) throw notFound('Aucun utilisateur avec cet email');

  const existing = await prisma.farmMember.findUnique({
    where: { farmId_userId: { farmId, userId: user.id } }
  });

  if (existing?.role === 'OWNER') {
    throw conflict('Le propriétaire de la ferme ne peut pas être modifié');
  }

  const member = await prisma.farmMember.upsert({
    where: { farmId_userId: { farmId, userId: user.id } },
    create: { farmId, userId: user.id, role: input.role },
    update: { role: input.role }
  });

  return { id: member.id, userId: user.id, email: user.email, name: user.name, role: member.role };
}
