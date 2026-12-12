import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';

describe('Bookings API', () => {
  const app = createApp();

  async function registerUser(role: 'USER' | 'ADMIN', label = 'user') {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: `${label} (${role})`,
        email: `${label}-${Math.random().toString(36).slice(2)}@example.com`,
        password: 'password123',
        ...(role === 'ADMIN' ? { adminCode: 'TEST_ADMIN_CODE' } : {}),
      });

    return {
      token: res.body.token as string,
      user: res.body.user as { id: number; email: string; role: string },
    };
  }

  function futureIso(daysFromNow: number): string {
    return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
  }

  function pastIso(daysAgo: number): string {
    return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
  }

  async function createEventAsAdmin(
    adminToken: string,
    overrides: Partial<{
      eventCode: string;
      name: string;
      venue: string;
      category: string;
      dateTime: string;
      ticketPrice: number;
      seatsAvailable: number;
    }> = {}
  ) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `EVT-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
        name: 'Sample Concert',
        venue: 'City Arena',
        category: 'concert',
        dateTime: futureIso(5),
        ticketPrice: 250,
        seatsAvailable: 10,
        ...overrides,
      });

    return res.body.event as {
      id: number;
      eventCode: string;
      ticketPrice: number;
      seatsAvailable: number;
    };
  }

  describe('Authentication', () => {
    it('rejects unauthenticated access to all booking and seat endpoints with 401', async () => {
      const bookRes = await request(app)
        .post('/api/events/1/book')
        .send({ tickets: 1 });
      const addSeatsRes = await request(app)
        .post('/api/events/1/add-seats')
        .send({ seats: 10 });
      const meRes = await request(app).get('/api/bookings/me');
      const cancelRes = await request(app).post('/api/bookings/1/cancel');

      expect(bookRes.status).toBe(401);
      expect(addSeatsRes.status).toBe(401);
      expect(meRes.status).toBe(401);
      expect(cancelRes.status).toBe(401);
    });
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets, calculates totalPrice, stores CONFIRMED booking, and decrements seatsAvailable', async () => {
      const admin = await registerUser('ADMIN', 'admin');
      const customer = await registerUser('USER', 'alice');
      const event = await createEventAsAdmin(admin.token, {
        ticketPrice: 499.5,
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${customer.token}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking).toMatchObject({
        id: expect.any(Number),
        userId: customer.user.id,
        eventId: event.id,
        tickets: 3,
        totalPrice: 1498.5,
        status: 'CONFIRMED',
      });
      expect(bookRes.body.booking.bookedAt).toBeDefined();

      const updatedEvent = await prisma.event.findUnique({
        where: { id: event.id },
      });
      expect(updatedEvent?.seatsAvailable).toBe(7);

      // Verify booking keeps original totalPrice even if event price changes later
      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ ticketPrice: 999 });

      const myBookings = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${customer.token}`);
      expect(myBookings.body.bookings[0].totalPrice).toBe(1498.5);
    });

    it('rejects invalid ticket counts (0, negative, decimal) without changing seatsAvailable', async () => {
      const admin = await registerUser('ADMIN', 'admin');
      const customer = await registerUser('USER', 'bob');
      const event = await createEventAsAdmin(admin.token, { seatsAvailable: 5 });

      for (const badTickets of [0, -2, 1.5, 'two']) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${customer.token}`)
          .send({ tickets: badTickets });

        expect(res.status).toBe(400);
        expect(res.body.error).toBeDefined();
      }

      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(5);
    });

    it('rejects booking more tickets than seats available without changing seats', async () => {
      const admin = await registerUser('ADMIN', 'admin');
      const customer = await registerUser('USER', 'bob');
      const event = await createEventAsAdmin(admin.token, { seatsAvailable: 3 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${customer.token}`)
        .send({ tickets: 4 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/seat|available/i);

      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(3);
    });

    it('rejects booking an event whose dateTime has already passed', async () => {
      const admin = await registerUser('ADMIN', 'admin');
      const customer = await registerUser('USER', 'bob');
      const pastEvent = await createEventAsAdmin(admin.token, {
        dateTime: pastIso(1),
        seatsAvailable: 10,
      });

      const res = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${customer.token}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/past|started/i);

      const unchanged = await prisma.event.findUnique({
        where: { id: pastEvent.id },
      });
      expect(unchanged?.seatsAvailable).toBe(10);
    });

    it('returns 404 for non-existent event and 400 for invalid event ID', async () => {
      const customer = await registerUser('USER', 'bob');

      const notFound = await request(app)
        .post('/api/events/99999/book')
        .set('Authorization', `Bearer ${customer.token}`)
        .send({ tickets: 1 });
      expect(notFound.status).toBe(404);

      const badId = await request(app)
        .post('/api/events/abc/book')
        .set('Authorization', `Bearer ${customer.token}`)
        .send({ tickets: 1 });
      expect(badId.status).toBe(400);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows ADMIN to add seats and forbids regular USER', async () => {
      const admin = await registerUser('ADMIN', 'admin');
      const user = await registerUser('USER', 'user');
      const event = await createEventAsAdmin(admin.token, { seatsAvailable: 20 });

      const forbiddenRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${user.token}`)
        .send({ seats: 50 });
      expect(forbiddenRes.status).toBe(403);

      const adminRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ seats: 50 });
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.event.seatsAvailable).toBe(70);
    });

    it('rejects invalid seat counts with 400 and missing event with 404', async () => {
      const admin = await registerUser('ADMIN', 'admin');
      const event = await createEventAsAdmin(admin.token, { seatsAvailable: 10 });

      const badSeats = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ seats: 0 });
      expect(badSeats.status).toBe(400);

      const notFound = await request(app)
        .post('/api/events/99999/add-seats')
        .set('Authorization', `Bearer ${admin.token}`)
        .send({ seats: 10 });
      expect(notFound.status).toBe(404);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the logged-in user bookings with nested event details', async () => {
      const admin = await registerUser('ADMIN', 'admin');
      const alice = await registerUser('USER', 'alice');
      const bob = await registerUser('USER', 'bob');

      const event = await createEventAsAdmin(admin.token, {
        eventCode: 'SHOW-1',
        name: 'Jazz Night',
        seatsAvailable: 20,
      });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${bob.token}`)
        .send({ tickets: 1 });

      const aliceRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${alice.token}`);

      expect(aliceRes.status).toBe(200);
      expect(aliceRes.body.bookings).toHaveLength(1);
      expect(aliceRes.body.bookings[0]).toMatchObject({
        tickets: 2,
        status: 'CONFIRMED',
        event: {
          eventCode: 'SHOW-1',
          name: 'Jazz Night',
        },
      });
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('allows booking owner to cancel before event starts and restores seats', async () => {
      const admin = await registerUser('ADMIN', 'admin');
      const alice = await registerUser('USER', 'alice');
      const event = await createEventAsAdmin(admin.token, { seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id as number;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${alice.token}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('CANCELLED');

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(10);
    });

    it('forbids another user from cancelling someone else booking (403)', async () => {
      const admin = await registerUser('ADMIN', 'admin');
      const alice = await registerUser('USER', 'alice');
      const bob = await registerUser('USER', 'bob');
      const event = await createEventAsAdmin(admin.token, { seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.booking.id as number;

      const bobCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${bob.token}`);

      expect(bobCancel.status).toBe(403);

      const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchangedEvent?.seatsAvailable).toBe(8);
    });

    it('prevents cancelling the same booking twice (409) without duplicating seats', async () => {
      const admin = await registerUser('ADMIN', 'admin');
      const alice = await registerUser('USER', 'alice');
      const event = await createEventAsAdmin(admin.token, { seatsAvailable: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ tickets: 3 });
      const bookingId = bookRes.body.booking.id as number;

      await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${alice.token}`);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${alice.token}`);

      expect(secondCancel.status).toBe(409);
      expect(secondCancel.body.error).toMatch(/already cancelled/i);

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(10);
    });

    it('prevents cancelling a booking after the event has already started (400)', async () => {
      const admin = await registerUser('ADMIN', 'admin');
      const alice = await registerUser('USER', 'alice');
      const event = await createEventAsAdmin(admin.token, {
        dateTime: futureIso(2),
        seatsAvailable: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${alice.token}`)
        .send({ tickets: 2 });
      const bookingId = bookRes.body.booking.id as number;

      // Simulate time passing so the event has started
      await prisma.event.update({
        where: { id: event.id },
        data: { dateTime: new Date(pastIso(1)) },
      });

      const lateCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${alice.token}`);

      expect(lateCancel.status).toBe(400);
      expect(lateCancel.body.error).toMatch(/started|past/i);

      const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
      expect(booking?.status).toBe('CONFIRMED');
    });

    it('returns 404 for non-existent booking and 400 for invalid booking ID', async () => {
      const alice = await registerUser('USER', 'alice');

      const notFound = await request(app)
        .post('/api/bookings/99999/cancel')
        .set('Authorization', `Bearer ${alice.token}`);
      expect(notFound.status).toBe(404);

      const badId = await request(app)
        .post('/api/bookings/abc/cancel')
        .set('Authorization', `Bearer ${alice.token}`);
      expect(badId.status).toBe(400);
    });
  });
});
