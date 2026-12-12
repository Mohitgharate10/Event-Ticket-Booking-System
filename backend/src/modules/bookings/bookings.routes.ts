import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { authenticate } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/errors';
import { parsePositiveIntParam } from '../../utils/params';
import { addSeatsSchema, bookTicketsSchema } from './bookings.validation';

export const bookingsRouter = Router();

bookingsRouter.use(authenticate);

bookingsRouter.get(
  '/me',
  asyncHandler(async (req, res) => {
    const bookings = await prisma.booking.findMany({
      where: { userId: req.user!.userId },
      include: {
        event: {
          select: {
            id: true,
            eventCode: true,
            name: true,
            venue: true,
            category: true,
            dateTime: true,
            ticketPrice: true,
          },
        },
      },
      orderBy: { bookedAt: 'desc' },
    });

    res.status(200).json({ bookings });
  })
);

bookingsRouter.post(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const bookingId = parsePositiveIntParam(req.params.id, 'booking');
    const userId = req.user!.userId;

    const cancelledBooking = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }

      if (booking.status === 'CANCELLED') {
        throw new ConflictError('Booking is already cancelled');
      }

      if (booking.event.dateTime <= new Date()) {
        throw new BadRequestError(
          'Cannot cancel a booking after the event has started'
        );
      }

      const marked = await tx.booking.updateMany({
        where: { id: bookingId, status: 'CONFIRMED' },
        data: { status: 'CANCELLED' },
      });

      if (marked.count === 0) {
        throw new ConflictError('Booking is already cancelled');
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: { increment: booking.tickets } },
      });

      return tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });
    });

    res.status(200).json({ booking: cancelledBooking });
  })
);

export const bookEventHandler = asyncHandler(async (req, res) => {
  const eventId = parsePositiveIntParam(req.params.id, 'event');
  const { tickets } = bookTicketsSchema.parse(req.body);
  const userId = req.user!.userId;

  const booking = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new NotFoundError('Event not found');
    }

    if (event.dateTime <= now) {
      throw new BadRequestError(
        'Cannot book tickets for a past or already started event'
      );
    }

    if (event.seatsAvailable < tickets) {
      throw new BadRequestError('Not enough seats available for this event');
    }

    const updated = await tx.event.updateMany({
      where: {
        id: eventId,
        seatsAvailable: { gte: tickets },
        dateTime: { gt: now },
      },
      data: { seatsAvailable: { decrement: tickets } },
    });

    if (updated.count === 0) {
      throw new BadRequestError(
        'Not enough seats available or event has already started'
      );
    }

    const totalPrice = Number((event.ticketPrice * tickets).toFixed(2));
    return tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice,
        status: 'CONFIRMED',
      },
      include: {
        event: {
          select: {
            id: true,
            eventCode: true,
            name: true,
            venue: true,
            category: true,
            dateTime: true,
            ticketPrice: true,
          },
        },
      },
    });
  });

  res.status(201).json({ booking });
});

export const addSeatsHandler = asyncHandler(async (req, res) => {
  const eventId = parsePositiveIntParam(req.params.id, 'event');
  const { seats } = addSeatsSchema.parse(req.body);

  const existing = await prisma.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new NotFoundError('Event not found');
  }

  const event = await prisma.event.update({
    where: { id: eventId },
    data: { seatsAvailable: { increment: seats } },
  });

  res.status(200).json({ event });
});
