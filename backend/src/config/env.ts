import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: process.env.JWT_SECRET || 'dev-fallback-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  adminInviteCode: process.env.ADMIN_INVITE_CODE || '',
};
