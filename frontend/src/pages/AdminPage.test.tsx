import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookingsApi, eventsApi } from '../api/client';
import AdminPage from './AdminPage';

vi.mock('../api/client', () => ({
  eventsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  bookingsApi: {
    addSeats: vi.fn(),
  },
}));

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

describe('AdminPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates an event and adds seats to an existing event', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.list).mockResolvedValue([
      {
        id: 1,
        eventCode: 'EVT-1',
        name: 'Tech Conference',
        venue: 'Convention Center',
        category: 'conference',
        dateTime: futureDate,
        ticketPrice: 999,
        seatsAvailable: 40,
      },
    ]);
    vi.mocked(eventsApi.create).mockResolvedValue({
      id: 2,
      eventCode: 'NEW-2',
      name: 'New Concert',
      venue: 'Stadium',
      category: 'concert',
      dateTime: futureDate,
      ticketPrice: 750,
      seatsAvailable: 120,
    });
    vi.mocked(bookingsApi.addSeats).mockResolvedValue({
      id: 1,
      eventCode: 'EVT-1',
      name: 'Tech Conference',
      venue: 'Convention Center',
      category: 'conference',
      dateTime: futureDate,
      ticketPrice: 999,
      seatsAvailable: 90,
    });

    render(<AdminPage />);
    expect(await screen.findByText('Tech Conference')).toBeInTheDocument();

    // Add seats to existing event
    const addSeatsInput = screen.getByLabelText(/add seats for tech conference/i);
    await user.clear(addSeatsInput);
    await user.type(addSeatsInput, '50');
    await user.click(screen.getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(bookingsApi.addSeats).toHaveBeenCalledWith(1, 50);
    });
    expect(await screen.findByText(/90 seats/i)).toBeInTheDocument();

    // Create a new event
    await user.type(screen.getByLabelText(/event code/i), 'NEW-2');
    await user.type(screen.getByLabelText(/^event name/i), 'New Concert');
    await user.type(screen.getByLabelText(/venue/i), 'Stadium');
    await user.type(screen.getByLabelText(/date & time/i), '2026-12-25T18:00');
    await user.type(screen.getByLabelText(/ticket price/i), '750');
    await user.type(screen.getByLabelText(/initial seats/i), '120');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(eventsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventCode: 'NEW-2',
          name: 'New Concert',
          venue: 'Stadium',
          ticketPrice: 750,
          seatsAvailable: 120,
        })
      );
    });
    expect(await screen.findByText('New Concert')).toBeInTheDocument();
  });

  it('deletes an event when Delete is clicked', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.list).mockResolvedValue([
      {
        id: 1,
        eventCode: 'EVT-1',
        name: 'Tech Conference',
        venue: 'Convention Center',
        category: 'conference',
        dateTime: futureDate,
        ticketPrice: 999,
        seatsAvailable: 40,
      },
    ]);
    vi.mocked(eventsApi.remove).mockResolvedValue(undefined);

    render(<AdminPage />);
    expect(await screen.findByText('Tech Conference')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete/i }));

    await waitFor(() => {
      expect(eventsApi.remove).toHaveBeenCalledWith(1);
    });
    expect(screen.queryByText('Tech Conference')).not.toBeInTheDocument();
  });
});
