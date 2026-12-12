import { prisma } from '../../config/prisma';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/errors';

const BOOKING_EVENT_SELECT = {
  id: true,
  eventCode: true,
  name: true,
  venue: true,
  category: true,
  dateTime: true,
  ticketPrice: true,
} as const;

export async function getUserBookings(userId: number) {
  return prisma.booking.findMany({
    where: { userId },
    include: { event: { select: BOOKING_EVENT_SELECT } },
    orderBy: { bookedAt: 'desc' },
  });
}

export async function bookEventTickets(
  userId: number,
  eventId: number,
  tickets: number
) {
  return prisma.$transaction(async (tx) => {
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

    // Conditional update prevents overselling when concurrent requests race for remaining seats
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
      include: { event: { select: BOOKING_EVENT_SELECT } },
    });
  });
}

export async function addEventSeats(eventId: number, seats: number) {
  const existing = await prisma.event.findUnique({ where: { id: eventId } });
  if (!existing) {
    throw new NotFoundError('Event not found');
  }

  return prisma.event.update({
    where: { id: eventId },
    data: { seatsAvailable: { increment: seats } },
  });
}

export async function cancelUserBooking(userId: number, bookingId: number) {
  return prisma.$transaction(async (tx) => {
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
      include: { event: { select: BOOKING_EVENT_SELECT } },
    });
  });
}
