import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';

describe('Auth API', () => {
  const app = createApp();

  describe('POST /api/auth/register', () => {
    it('registers a standard user and returns a JWT without exposing passwordHash', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: 'Alice@Example.com',
        password: 'password123',
      });

      expect(response.status).toBe(201);
      expect(response.body.token).toEqual(expect.any(String));
      expect(response.body.user).toMatchObject({
        name: 'Alice Johnson',
        email: 'alice@example.com',
        role: 'USER',
      });
      expect(response.body.user.id).toEqual(expect.any(Number));
      expect(response.body.user.passwordHash).toBeUndefined();
      expect(response.body.user.password).toBeUndefined();
    });

    it('registers an admin user when a valid adminCode is provided', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Admin User',
        email: 'admin@example.com',
        password: 'securePassword1!',
        adminCode: 'TEST_ADMIN_CODE',
      });

      expect(response.status).toBe(201);
      expect(response.body.user.role).toBe('ADMIN');
    });

    it('rejects registration with an invalid adminCode', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Fake Admin',
        email: 'fake@example.com',
        password: 'securePassword1!',
        adminCode: 'WRONG_CODE',
      });

      expect(response.status).toBe(403);
      expect(response.body.error).toBeDefined();
    });

    it('rejects duplicate email registration (case-insensitive)', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'password123',
      });

      const duplicate = await request(app).post('/api/auth/register').send({
        name: 'Alice Two',
        email: 'ALICE@example.com',
        password: 'password123',
      });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error).toMatch(/already/i);
    });

    it('rejects invalid registration input', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'not-an-email',
        password: '123',
      });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in a registered user and returns a valid JWT', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'password123',
      });

      const response = await request(app).post('/api/auth/login').send({
        email: 'BOB@example.com',
        password: 'password123',
      });

      expect(response.status).toBe(200);
      expect(response.body.token).toEqual(expect.any(String));
      expect(response.body.user).toMatchObject({
        name: 'Bob Smith',
        email: 'bob@example.com',
        role: 'USER',
      });
      expect(response.body.user.passwordHash).toBeUndefined();
    });

    it('rejects incorrect password with 401', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'password123',
      });

      const response = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'wrongPassword',
      });

      expect(response.status).toBe(401);
      expect(response.body.error).toBeDefined();
    });

    it('rejects unregistered email with 401', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'password123',
      });

      expect(response.status).toBe(401);
      expect(response.body.error).toBeDefined();
    });

    it('rejects malformed login payload with 400', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'invalid-email',
        password: '',
      });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/auth/me & Token Protection', () => {
    it('returns the current user when a valid Bearer token is sent', async () => {
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Clara',
        email: 'clara@example.com',
        password: 'password123',
      });

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${registerRes.body.token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.user).toMatchObject({
        name: 'Clara',
        email: 'clara@example.com',
        role: 'USER',
      });
      expect(meRes.body.user.passwordHash).toBeUndefined();
    });

    it('rejects requests without a token or with a malformed token', async () => {
      const noToken = await request(app).get('/api/auth/me');
      expect(noToken.status).toBe(401);

      const badToken = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');
      expect(badToken.status).toBe(401);
    });
  });

  describe('requireAdmin middleware', () => {
    it('allows ADMIN users and rejects USER role with ForbiddenError', async () => {
      const { requireAdmin } = await import('../src/middleware/auth');

      const nextAdmin = vi.fn();
      requireAdmin(
        { user: { userId: 1, email: 'a@b.com', role: 'ADMIN' } } as never,
        {} as never,
        nextAdmin
      );
      expect(nextAdmin).toHaveBeenCalledWith();

      const nextUser = vi.fn();
      requireAdmin(
        { user: { userId: 2, email: 'u@b.com', role: 'USER' } } as never,
        {} as never,
        nextUser
      );
      expect(nextUser).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 403 })
      );
    });
  });
});
