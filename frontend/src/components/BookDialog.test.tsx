import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '../api/client';
import type { EventItem } from '../api/types';
import BookDialog from './BookDialog';

const event: EventItem = {
  id: 7, code: 'TECH-1', name: 'Tech Talk', venue: 'Hall A', category: 'conference',
  startsAt: '2030-02-01T18:00:00Z', price: 100, seatsAvailable: 3,
};

beforeEach(() => vi.restoreAllMocks());

describe('BookDialog', () => {
  it('shows the running total as the quantity changes', async () => {
    render(<BookDialog event={event} onClose={vi.fn()} onBooked={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: /more tickets/i }));
    expect(screen.getByText('₹200.00')).toBeInTheDocument();
  });

  it('does not allow more tickets than there are seats', async () => {
    render(<BookDialog event={event} onClose={vi.fn()} onBooked={vi.fn()} />);
    const more = screen.getByRole('button', { name: /more tickets/i });
    await userEvent.click(more);
    await userEvent.click(more);
    expect(more).toBeDisabled();
    expect(screen.getByLabelText(/how many tickets/i)).toHaveValue(3);
  });

  it('disables confirm for an invalid quantity', async () => {
    render(<BookDialog event={event} onClose={vi.fn()} onBooked={vi.fn()} />);
    const input = screen.getByLabelText(/how many tickets/i);
    await userEvent.clear(input);
    await userEvent.type(input, '9');
    expect(screen.getByRole('button', { name: /confirm booking/i })).toBeDisabled();
  });

  it('sends the booking and reports success', async () => {
    const booking = { id: 1, tickets: 1 } as never;
    const spy = vi.spyOn(api, 'bookTickets').mockResolvedValue(booking);
    const onBooked = vi.fn();
    render(<BookDialog event={event} onClose={vi.fn()} onBooked={onBooked} />);

    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => expect(onBooked).toHaveBeenCalledWith(booking));
    expect(spy).toHaveBeenCalledWith(7, 1);
  });

  it('shows the server error when booking fails', async () => {
    vi.spyOn(api, 'bookTickets').mockRejectedValue(new ApiError(409, 'This event is sold out'));
    render(<BookDialog event={event} onClose={vi.fn()} onBooked={vi.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('This event is sold out');
  });
});
