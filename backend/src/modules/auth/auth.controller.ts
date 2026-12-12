import type { Request, Response } from 'express';
import { getCurrentUser, loginUser, registerUser } from './auth.service';
import { loginSchema, registerSchema } from './auth.validation';

export async function registerHandler(
  req: Request,
  res: Response
): Promise<void> {
  const input = registerSchema.parse(req.body);
  const result = await registerUser(input);
  res.status(201).json(result);
}

export async function loginHandler(req: Request, res: Response): Promise<void> {
  const input = loginSchema.parse(req.body);
  const result = await loginUser(input);
  res.status(200).json(result);
}

export async function meHandler(req: Request, res: Response): Promise<void> {
  const user = await getCurrentUser(req.user!.userId);
  res.status(200).json({ user });
}
