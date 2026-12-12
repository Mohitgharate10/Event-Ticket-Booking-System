import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

describe('Events API', () => {
  const app = createApp();

  async function registerAndGetToken(role: 'USER' | 'ADMIN') {
    const email =
      role === 'ADMIN'
        ? `admin-${Math.random().toString(36).slice(2)}@example.com`
        : `user-${Math.random().toString(36).slice(2)}@example.com`;

    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: role === 'ADMIN' ? 'Admin User' : 'Regular User',
        email,
        password: 'password123',
        ...(role === 'ADMIN' ? { adminCode: 'TEST_ADMIN_CODE' } : {}),
      });

    return res.body.token as string;
  }

  function futureIso(daysFromNow: number): string {
    return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
  }

  function pastIso(daysAgo: number): string {
    return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
  }

  describe('Authentication & Admin Authorization', () => {
    it('rejects unauthenticated access to all event endpoints with 401', async () => {
      const listRes = await request(app).get('/api/events');
      const searchRes = await request(app).get('/api/events/search');
      const createRes = await request(app).post('/api/events').send({});
      const updateRes = await request(app).put('/api/events/1').send({});
      const deleteRes = await request(app).delete('/api/events/1');

      expect(listRes.status).toBe(401);
      expect(searchRes.status).toBe(401);
      expect(createRes.status).toBe(401);
      expect(updateRes.status).toBe(401);
      expect(deleteRes.status).toBe(401);
    });

    it('forbids regular USER from creating, updating, or deleting events (403)', async () => {
      const userToken = await registerAndGetToken('USER');

      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'CON-100',
          name: 'Rock Night',
          venue: 'Arena',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 500,
          seatsAvailable: 100,
        });

      const updateRes = await request(app)
        .put('/api/events/1')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });

      const deleteRes = await request(app)
        .delete('/api/events/1')
        .set('Authorization', `Bearer ${userToken}`);

      expect(createRes.status).toBe(403);
      expect(updateRes.status).toBe(403);
      expect(deleteRes.status).toBe(403);
    });
  });

  describe('POST /api/events', () => {
    it('allows ADMIN to create an event and normalizes eventCode to uppercase', async () => {
      const adminToken = await registerAndGetToken('ADMIN');
      const dateTime = futureIso(10);

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'conf-2026',
          name: 'JS Summit 2026',
          venue: 'Bangalore Convention Center',
          category: 'conference',
          dateTime,
          ticketPrice: 1499.5,
          seatsAvailable: 200,
        });

      expect(response.status).toBe(201);
      expect(response.body.event).toMatchObject({
        id: expect.any(Number),
        eventCode: 'CONF-2026',
        name: 'JS Summit 2026',
        venue: 'Bangalore Convention Center',
        category: 'conference',
        ticketPrice: 1499.5,
        seatsAvailable: 200,
      });
    });

    it('rejects duplicate eventCode (case-insensitive) with 409', async () => {
      const adminToken = await registerAndGetToken('ADMIN');

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-001',
          name: 'First Event',
          venue: 'Hall A',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 300,
          seatsAvailable: 50,
        });

      const duplicateRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'evt-001',
          name: 'Second Event',
          venue: 'Hall B',
          category: 'sports',
          dateTime: futureIso(6),
          ticketPrice: 400,
          seatsAvailable: 60,
        });

      expect(duplicateRes.status).toBe(409);
      expect(duplicateRes.body.error).toMatch(/event code/i);
    });

    it('rejects invalid event payload with 400', async () => {
      const adminToken = await registerAndGetToken('ADMIN');

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: '',
          name: 'Invalid Event',
          venue: 'Hall A',
          category: 'concert',
          dateTime: 'not-a-date',
          ticketPrice: -50,
          seatsAvailable: 10.5,
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events sorted chronologically', async () => {
      const adminToken = await registerAndGetToken('ADMIN');
      const userToken = await registerAndGetToken('USER');

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'PAST-1',
          name: 'Past Concert',
          venue: 'Old Hall',
          category: 'concert',
          dateTime: pastIso(2),
          ticketPrice: 200,
          seatsAvailable: 20,
        });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'LATER-1',
          name: 'Later Conference',
          venue: 'Tech Park',
          category: 'conference',
          dateTime: futureIso(12),
          ticketPrice: 900,
          seatsAvailable: 100,
        });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'SOON-1',
          name: 'Soon Sports Match',
          venue: 'Stadium',
          category: 'sports',
          dateTime: futureIso(3),
          ticketPrice: 500,
          seatsAvailable: 300,
        });

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.events).toHaveLength(2);
      expect(listRes.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'SOON-1',
        'LATER-1',
      ]);
    });
  });

  describe('GET /api/events/search', () => {
    it('filters upcoming events by name, venue, category, date range, and price range', async () => {
      const adminToken = await registerAndGetToken('ADMIN');
      const userToken = await registerAndGetToken('USER');

      const eventsToSeed = [
        {
          eventCode: 'ROCK-MUM',
          name: 'Indie Rock Night',
          venue: 'Mumbai Dome',
          category: 'concert',
          dateTime: futureIso(4),
          ticketPrice: 800,
          seatsAvailable: 100,
        },
        {
          eventCode: 'TECH-BLR',
          name: 'AI Builders Summit',
          venue: 'Bengaluru Expo',
          category: 'conference',
          dateTime: futureIso(15),
          ticketPrice: 2500,
          seatsAvailable: 150,
        },
        {
          eventCode: 'PLAY-MUM',
          name: 'Classic Theatre Evening',
          venue: 'Mumbai Opera House',
          category: 'theatre',
          dateTime: futureIso(8),
          ticketPrice: 1200,
          seatsAvailable: 80,
        },
      ];

      for (const evt of eventsToSeed) {
        await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(evt);
      }

      const byName = await request(app)
        .get('/api/events/search?name=rock')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'ROCK-MUM',
      ]);

      const byVenueAndPrice = await request(app)
        .get('/api/events/search?venue=mumbai&minPrice=1000&maxPrice=1500')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenueAndPrice.status).toBe(200);
      expect(
        byVenueAndPrice.body.events.map((e: { eventCode: string }) => e.eventCode)
      ).toEqual(['PLAY-MUM']);

      const byCategory = await request(app)
        .get('/api/events/search?category=CONFERENCE')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'TECH-BLR',
      ]);

      const byDateRange = await request(app)
        .get(
          `/api/events/search?startDate=${encodeURIComponent(futureIso(6))}&endDate=${encodeURIComponent(futureIso(10))}`
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(byDateRange.status).toBe(200);
      expect(byDateRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'PLAY-MUM',
      ]);
    });

    it('rejects invalid price or date search ranges with 400', async () => {
      const userToken = await registerAndGetToken('USER');

      const badPrice = await request(app)
        .get('/api/events/search?minPrice=1000&maxPrice=500')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badPrice.status).toBe(400);

      const badDate = await request(app)
        .get('/api/events/search?startDate=not-a-date')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badDate.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('updates an existing event and prevents duplicate eventCode collisions', async () => {
      const adminToken = await registerAndGetToken('ADMIN');

      const first = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-A',
          name: 'Event A',
          venue: 'Venue A',
          category: 'concert',
          dateTime: futureIso(5),
          ticketPrice: 400,
          seatsAvailable: 50,
        });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-B',
          name: 'Event B',
          venue: 'Venue B',
          category: 'sports',
          dateTime: futureIso(7),
          ticketPrice: 600,
          seatsAvailable: 80,
        });

      const firstId = first.body.event.id as number;

      // Updating with same eventCode and new price succeeds
      const okUpdate = await request(app)
        .put(`/api/events/${firstId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'evt-a',
          name: 'Event A Updated',
          ticketPrice: 450,
        });

      expect(okUpdate.status).toBe(200);
      expect(okUpdate.body.event).toMatchObject({
        id: firstId,
        eventCode: 'EVT-A',
        name: 'Event A Updated',
        ticketPrice: 450,
      });

      // Updating to another event's code fails with 409
      const conflictUpdate = await request(app)
        .put(`/api/events/${firstId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EVT-B' });

      expect(conflictUpdate.status).toBe(409);
      expect(conflictUpdate.body.error).toMatch(/event code/i);
    });

    it('returns 404 when updating a non-existent event and 400 on invalid id', async () => {
      const adminToken = await registerAndGetToken('ADMIN');

      const notFound = await request(app)
        .put('/api/events/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Missing' });
      expect(notFound.status).toBe(404);

      const badId = await request(app)
        .put('/api/events/abc')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Bad ID' });
      expect(badId.status).toBe(400);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('deletes an existing event and returns 404 for missing events', async () => {
      const adminToken = await registerAndGetToken('ADMIN');

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'DEL-1',
          name: 'Deletable Event',
          venue: 'Main Hall',
          category: 'theatre',
          dateTime: futureIso(5),
          ticketPrice: 300,
          seatsAvailable: 40,
        });

      const eventId = created.body.event.id as number;

      const deleteRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deleteRes.status).toBe(200);

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(listRes.body.events).toHaveLength(0);

      const secondDelete = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(secondDelete.status).toBe(404);
    });
  });
});
