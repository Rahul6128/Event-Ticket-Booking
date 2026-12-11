import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { EventItem } from '../api/types';
import EventCard from './EventCard';

const now = new Date('2030-01-01T10:00:00Z');
const base: EventItem = {
  id: 1, code: 'JAZZ-1', name: 'Jazz Night', venue: 'Blue Room', category: 'concert',
  startsAt: '2030-02-01T18:00:00Z', price: 800, seatsAvailable: 20,
};

describe('EventCard', () => {
  it('lets the user book an open event', async () => {
    const onBook = vi.fn();
    render(<EventCard event={base} onBook={onBook} now={now} />);

    const button = screen.getByRole('button', { name: /book tickets/i });
    expect(button).toBeEnabled();
    await userEvent.click(button);
    expect(onBook).toHaveBeenCalledWith(base);
  });

  it('disables the button when sold out', () => {
    render(<EventCard event={{ ...base, seatsAvailable: 0 }} onBook={vi.fn()} now={now} />);
    expect(screen.getByRole('button', { name: /sold out/i })).toBeDisabled();
  });

  it('disables the button when the event has started', () => {
    render(<EventCard event={{ ...base, startsAt: '2029-12-31T18:00:00Z' }} onBook={vi.fn()} now={now} />);
    expect(screen.getByRole('button', { name: /already started/i })).toBeDisabled();
  });

  it('shows the remaining seats', () => {
    render(<EventCard event={base} onBook={vi.fn()} now={now} />);
    expect(screen.getByText('20 seats left')).toBeInTheDocument();
  });
});
