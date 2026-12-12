import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../utils/errors';
import type { LoginInput, RegisterInput } from './auth.validation';

const BCRYPT_SALT_ROUNDS = 10;

const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: 'USER' | 'ADMIN';
  createdAt: Date;
}

function signAuthToken(user: Pick<PublicUser, 'id' | 'email' | 'role'>): string {
  return jwt.sign(
    { userId: user.id, email: user.email, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
  );
}

function resolveRegistrationRole(adminCode?: string): 'USER' | 'ADMIN' {
  if (adminCode === undefined || adminCode === '') {
    return 'USER';
  }
  if (!env.adminInviteCode || adminCode !== env.adminInviteCode) {
    throw new ForbiddenError('Invalid admin invite code');
  }
  return 'ADMIN';
}

export async function registerUser(input: RegisterInput) {
  const normalizedEmail = input.email.toLowerCase();

  const existing = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const role = resolveRegistrationRole(input.adminCode);
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: normalizedEmail,
      passwordHash,
      role,
    },
    select: PUBLIC_USER_SELECT,
  });

  const token = signAuthToken(user);
  return { user, token };
}

export async function loginUser(input: LoginInput) {
  const normalizedEmail = input.email.toLowerCase();

  const userRecord = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (!userRecord) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const passwordMatches = await bcrypt.compare(
    input.password,
    userRecord.passwordHash
  );
  if (!passwordMatches) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const user: PublicUser = {
    id: userRecord.id,
    name: userRecord.name,
    email: userRecord.email,
    role: userRecord.role,
    createdAt: userRecord.createdAt,
  };

  const token = signAuthToken(user);
  return { user, token };
}

export async function getCurrentUser(userId: number) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PUBLIC_USER_SELECT,
  });

  if (!user) {
    throw new NotFoundError('User not found');
  }

  return user;
}
