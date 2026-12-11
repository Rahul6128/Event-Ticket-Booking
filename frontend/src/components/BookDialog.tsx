import { useState } from 'react';
import { api, ApiError } from '../api/client';
import type { Booking, EventItem } from '../api/types';
import { formatDateTime, formatPrice } from '../lib/format';
import Modal from './Modal';

interface Props {
  event: EventItem;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
}

export default function BookDialog({ event, onClose, onBooked }: Props) {
  const [tickets, setTickets] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const valid = Number.isInteger(tickets) && tickets >= 1 && tickets <= event.seatsAvailable;
  const clamp = (n: number) => Math.min(Math.max(n, 1), event.seatsAvailable);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      onBooked(await api.bookTickets(event.id, tickets));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Booking failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Book: ${event.name}`} onClose={onClose}>
      <p className="text-sm text-slate-600">
        {event.venue} · {formatDateTime(event.startsAt)}
      </p>

      <div className="mt-5">
        <label htmlFor="tickets" className="mb-1 block text-sm font-medium text-slate-700">
          How many tickets?
        </label>
        <div className="flex items-center gap-3">
          <button type="button" className="btn-ghost h-10 w-10 p-0!" aria-label="Fewer tickets" onClick={() => setTickets((t) => clamp(t - 1))} disabled={tickets <= 1}>
            −
          </button>
          <input
            id="tickets"
            type="number"
            min={1}
            max={event.seatsAvailable}
            value={Number.isNaN(tickets) ? '' : tickets}
            onChange={(e) => setTickets(e.target.value === '' ? NaN : Number(e.target.value))}
            className="field w-20 text-center"
          />
          <button type="button" className="btn-ghost h-10 w-10 p-0!" aria-label="More tickets" onClick={() => setTickets((t) => clamp(t + 1))} disabled={tickets >= event.seatsAvailable}>
            +
          </button>
          <span className="text-xs text-slate-500">{event.seatsAvailable} available</span>
        </div>
        {!valid && (
          <p className="mt-2 text-sm text-rose-600">Choose a whole number between 1 and {event.seatsAvailable}.</p>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between rounded-xl bg-indigo-50 px-4 py-3">
        <span className="text-sm text-slate-600">Total</span>
        <span className="text-xl font-extrabold text-indigo-700">{valid ? formatPrice(event.price * tickets) : '-'}</span>
      </div>

      {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}

      <div className="mt-6 flex justify-end gap-3">
        <button className="btn-ghost" onClick={onClose}>Not now</button>
        <button className="btn-primary" disabled={!valid || busy} onClick={submit}>
          {busy ? 'Booking…' : 'Confirm booking'}
        </button>
      </div>
    </Modal>
  );
}
