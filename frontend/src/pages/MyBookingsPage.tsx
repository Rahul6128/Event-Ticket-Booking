import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { Booking } from '../api/types';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { formatDateTime, formatPrice } from '../lib/format';

export function BookingRow({ booking, onCancel }: { booking: Booking; onCancel: (b: Booking) => void }) {
  const cancelled = booking.status === 'cancelled';
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-bold text-slate-900">{booking.eventName}</h3>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cancelled ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-700'}`}>
            {booking.status}
          </span>
        </div>
        <p className="text-sm text-slate-600">📍 {booking.venue} · 🗓️ {formatDateTime(booking.startsAt)}</p>
        <p className="text-xs text-slate-500">
          Booked on {formatDateTime(booking.bookedAt)} · ref #{booking.id}
        </p>
      </div>
      <div className="flex items-center justify-between gap-6 sm:justify-end">
        <div className="text-right">
          <p className="text-sm text-slate-500">{booking.tickets} ticket{booking.tickets > 1 ? 's' : ''}</p>
          <p className={`text-lg font-extrabold ${cancelled ? 'text-slate-400 line-through' : 'text-indigo-700'}`}>{formatPrice(booking.totalPrice)}</p>
        </div>
        {booking.canCancel && (
          <button className="btn-ghost border-rose-300! text-rose-600! hover:bg-rose-50!" onClick={() => onCancel(booking)}>Cancel</button>
        )}
      </div>
    </li>
  );
}

export default function MyBookingsPage() {
  const toast = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [toCancel, setToCancel] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setBookings(await api.myBookings());
    } catch (err) {
      toast('error', err instanceof ApiError ? err.message : 'Could not load bookings');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmCancel = async () => {
    if (!toCancel) return;
    setBusy(true);
    try {
      await api.cancelBooking(toCancel.id);
      toast('success', 'Booking cancelled. Your seats were released.');
      setToCancel(null);
      await load();
    } catch (err) {
      toast('error', err instanceof ApiError ? err.message : 'Could not cancel');
      setToCancel(null);
      await load(); // the booking may have changed under us (e.g. event just started)
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-extrabold tracking-tight text-slate-900">My bookings</h1>

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[1, 2].map((n) => <div key={n} className="h-28 animate-pulse rounded-2xl bg-slate-200" />)}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 py-16 text-center">
          <p className="text-4xl" aria-hidden>🎫</p>
          <p className="mt-2 font-semibold text-slate-700">No bookings yet</p>
          <Link to="/" className="btn-primary mt-4">Browse events</Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {bookings.map((b) => <BookingRow key={b.id} booking={b} onCancel={setToCancel} />)}
        </ul>
      )}

      {toCancel && (
        <ConfirmDialog
          title="Cancel this booking?"
          message={`${toCancel.tickets} ticket${toCancel.tickets > 1 ? 's' : ''} for ${toCancel.eventName} will be released. This can't be undone.`}
          confirmLabel="Yes, cancel booking"
          busy={busy}
          onConfirm={confirmCancel}
          onCancel={() => setToCancel(null)}
        />
      )}
    </div>
  );
}
