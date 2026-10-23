import argon2 from 'argon2';
import type { LoginInput, RegisterInput } from '@goliath/shared';
import { prisma } from '../../config/prisma';
import {
  generateRefreshToken,
  hashRefreshToken,
  refreshExpiryDate,
  signAccessToken
} from '../../config/jwt';
import { conflict, unauthorized } from '../../utils/errors';

async function issueRefreshToken(userId: string): Promise<string> {
  const token = generateRefreshToken();
  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashRefreshToken(token),
      expiresAt: refreshExpiryDate()
    }
  });
  return token;
}

function publicUser(user: {
  id: string;
  email: string;
  name: string;
  memberships: Array<{ role: string; farm: { id: string; name: string } }>;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    farms: user.memberships.map((member) => ({
      id: member.farm.id,
      name: member.farm.name,
      role: member.role
    }))
  };
}

const userInclude = {
  memberships: { include: { farm: { select: { id: true, name: true } } } }
} as const;

export async function register(input: RegisterInput) {
  const email = input.email.toLowerCase().trim();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw conflict('Un compte existe déjà avec cet email');

  const passwordHash = await argon2.hash(input.password);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: { email, name: input.name, passwordHash }
    });

    if (input.farmName) {
      const farm = await tx.farm.create({ data: { name: input.farmName } });
      await tx.farmMember.create({
        data: { farmId: farm.id, userId: created.id, role: 'OWNER' }
      });
    }

    return tx.user.findUniqueOrThrow({ where: { id: created.id }, include: userInclude });
  });

  const refreshToken = await issueRefreshToken(user.id);
  return {
    user: publicUser(user),
    accessToken: signAccessToken(user.id, user.email),
    refreshToken
  };
}

export async function login(input: LoginInput) {
  const email = input.email.toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email }, include: userInclude });
  if (!user) throw unauthorized('Identifiants invalides');

  const valid = await argon2.verify(user.passwordHash, input.password);
  if (!valid) throw unauthorized('Identifiants invalides');

  const refreshToken = await issueRefreshToken(user.id);
  return {
    user: publicUser(user),
    accessToken: signAccessToken(user.id, user.email),
    refreshToken
  };
}

export async function rotateRefreshToken(rawToken: string) {
  const tokenHash = hashRefreshToken(rawToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: { include: userInclude } }
  });

  if (!stored || stored.revokedAt || stored.expiresAt.getTime() < Date.now()) {
    throw unauthorized('Session expirée, veuillez vous reconnecter');
  }

  const nextToken = generateRefreshToken();
  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() }
    }),
    prisma.refreshToken.create({
      data: {
        userId: stored.userId,
        tokenHash: hashRefreshToken(nextToken),
        expiresAt: refreshExpiryDate()
      }
    })
  ]);

  return {
    user: publicUser(stored.user),
    accessToken: signAccessToken(stored.user.id, stored.user.email),
    refreshToken: nextToken
  };
}

export async function revokeRefreshToken(rawToken: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashRefreshToken(rawToken), revokedAt: null },
    data: { revokedAt: new Date() }
  });
}

export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: userInclude });
  if (!user) throw unauthorized('Utilisateur introuvable');
  return publicUser(user);
}
