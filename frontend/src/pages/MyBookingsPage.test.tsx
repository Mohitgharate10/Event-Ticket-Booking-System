import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookingsApi } from '../api/client';
import MyBookingsPage from './MyBookingsPage';

vi.mock('../api/client', () => ({
  bookingsApi: {
    myBookings: vi.fn(),
    cancel: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString();

describe('MyBookingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists bookings and allows cancelling only upcoming CONFIRMED bookings', async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.myBookings).mockResolvedValue([
      {
        id: 10,
        userId: 1,
        eventId: 1,
        tickets: 2,
        totalPrice: 1000,
        bookedAt: new Date().toISOString(),
        status: 'CONFIRMED',
        event: {
          id: 1,
          eventCode: 'EVT-1',
          name: 'Upcoming Gala',
          venue: 'Grand Hall',
          category: 'theatre',
          dateTime: futureDate,
          ticketPrice: 500,
        },
      },
      {
        id: 11,
        userId: 1,
        eventId: 2,
        tickets: 1,
        totalPrice: 400,
        bookedAt: new Date().toISOString(),
        status: 'CANCELLED',
        event: {
          id: 2,
          eventCode: 'EVT-2',
          name: 'Already Cancelled Show',
          venue: 'Small Hall',
          category: 'concert',
          dateTime: futureDate,
          ticketPrice: 400,
        },
      },
      {
        id: 12,
        userId: 1,
        eventId: 3,
        tickets: 1,
        totalPrice: 300,
        bookedAt: new Date().toISOString(),
        status: 'CONFIRMED',
        event: {
          id: 3,
          eventCode: 'EVT-3',
          name: 'Past Expo',
          venue: 'Expo Center',
          category: 'conference',
          dateTime: pastDate,
          ticketPrice: 300,
        },
      },
    ]);

    vi.mocked(bookingsApi.cancel).mockResolvedValue({
      id: 10,
      userId: 1,
      eventId: 1,
      tickets: 2,
      totalPrice: 1000,
      bookedAt: new Date().toISOString(),
      status: 'CANCELLED',
    });

    render(<MyBookingsPage />);

    expect(await screen.findByText('Upcoming Gala')).toBeInTheDocument();
    expect(screen.getByText('Already Cancelled Show')).toBeInTheDocument();
    expect(screen.getByText('Past Expo')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);

    await waitFor(() => {
      expect(bookingsApi.cancel).toHaveBeenCalledWith(10);
    });
    expect(await screen.findByText(/booking cancelled/i)).toBeInTheDocument();
  });
});
