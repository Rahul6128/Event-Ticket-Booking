import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Booking } from '../api/types';
import { BookingRow } from './MyBookingsPage';

const booking: Booking = {
  id: 5, eventId: 1, eventName: 'Jazz Night', eventCode: 'JAZZ-1', venue: 'Blue Room',
  startsAt: '2030-02-01T18:00:00Z', tickets: 2, totalPrice: 1600, bookedAt: '2030-01-01T10:00:00Z',
  status: 'confirmed', cancelledAt: null, canCancel: true,
};

describe('BookingRow', () => {
  it('offers Cancel for a booking that can still be cancelled', () => {
    render(<BookingRow booking={booking} onCancel={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('hides Cancel once the booking can no longer be cancelled', () => {
    render(<BookingRow booking={{ ...booking, canCancel: false }} onCancel={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('shows a cancelled booking as cancelled without a Cancel button', () => {
    render(<BookingRow booking={{ ...booking, status: 'cancelled', canCancel: false }} onCancel={vi.fn()} />);
    expect(screen.getByText('cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });
});
