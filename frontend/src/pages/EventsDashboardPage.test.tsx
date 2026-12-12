import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { eventsApi, bookingsApi } from '../api/client';
import EventsDashboardPage from './EventsDashboardPage';

vi.mock('../api/client', () => ({
  eventsApi: {
    list: vi.fn(),
    search: vi.fn(),
  },
  bookingsApi: {
    book: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

describe('EventsDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders upcoming events and disables Book button when sold out or already started', async () => {
    vi.mocked(eventsApi.list).mockResolvedValue([
      {
        id: 1,
        eventCode: 'CON-1',
        name: 'Summer Rock Concert',
        venue: 'City Arena',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 500,
        seatsAvailable: 12,
      },
      {
        id: 2,
        eventCode: 'CONF-2',
        name: 'Sold Out Tech Conf',
        venue: 'Expo Center',
        category: 'conference',
        dateTime: futureDate,
        ticketPrice: 1200,
        seatsAvailable: 0,
      },
      {
        id: 3,
        eventCode: 'PAST-3',
        name: 'Started Match',
        venue: 'Old Stadium',
        category: 'sports',
        dateTime: pastDate,
        ticketPrice: 300,
        seatsAvailable: 25,
      },
    ]);

    render(<EventsDashboardPage />);

    expect(await screen.findByText('Summer Rock Concert')).toBeInTheDocument();
    expect(screen.getByText('Sold Out Tech Conf')).toBeInTheDocument();
    expect(screen.getByText('Started Match')).toBeInTheDocument();

    const bookButton = screen.getByRole('button', { name: /^book$/i });
    const soldOutButton = screen.getByRole('button', { name: /sold out/i });
    const startedButton = screen.getByRole('button', { name: /event started/i });

    expect(bookButton).toBeEnabled();
    expect(soldOutButton).toBeDisabled();
    expect(startedButton).toBeDisabled();
  });

  it('allows booking selected ticket count and updates seats available', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.list).mockResolvedValue([
      {
        id: 1,
        eventCode: 'CON-1',
        name: 'Summer Rock Concert',
        venue: 'City Arena',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 500,
        seatsAvailable: 10,
      },
    ]);
    vi.mocked(bookingsApi.book).mockResolvedValue({
      id: 99,
      userId: 1,
      eventId: 1,
      tickets: 3,
      totalPrice: 1500,
      bookedAt: new Date().toISOString(),
      status: 'CONFIRMED',
    });

    render(<EventsDashboardPage />);
    await screen.findByText('Summer Rock Concert');

    const qtyInput = screen.getByLabelText(/tickets for summer rock concert/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');
    await user.click(screen.getByRole('button', { name: /^book$/i }));

    await waitFor(() => {
      expect(bookingsApi.book).toHaveBeenCalledWith(1, 3);
    });
    expect(await screen.findByText(/booked 3 ticket/i)).toBeInTheDocument();
    expect(screen.getByText(/7 seats left/i)).toBeInTheDocument();
  });

  it('searches events via eventsApi.search when filters are submitted', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.list).mockResolvedValue([]);
    vi.mocked(eventsApi.search).mockResolvedValue([
      {
        id: 5,
        eventCode: 'JAZZ-5',
        name: 'Jazz Evening',
        venue: 'Blue Note',
        category: 'concert',
        dateTime: futureDate,
        ticketPrice: 800,
        seatsAvailable: 30,
      },
    ]);

    render(<EventsDashboardPage />);
    await screen.findByText(/no upcoming events/i);

    await user.type(screen.getByPlaceholderText(/search by event name/i), 'Jazz');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Jazz' })
      );
    });
    expect(await screen.findByText('Jazz Evening')).toBeInTheDocument();
  });
});
