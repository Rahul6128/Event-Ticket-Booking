import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { EventItem } from '../api/types';
import CategoryBadge from '../components/CategoryBadge';
import ConfirmDialog from '../components/ConfirmDialog';
import EventForm from '../components/EventForm';
import Modal from '../components/Modal';
import { useToast } from '../components/Toast';
import { formatDateTime, formatPrice } from '../lib/format';

function AddSeatsDialog({ event, onClose, onDone }: { event: EventItem; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [seats, setSeats] = useState('10');
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const updated = await api.addSeats(event.id, Number(seats));
      toast('success', `${event.name} now has ${updated.seatsAvailable} seats`);
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? (err.details[0] ?? err.message) : 'Could not add seats');
    }
  };

  return (
    <Modal title={`Add seats: ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm text-slate-500">Currently {event.seatsAvailable} seats available.</p>
        <label htmlFor="seats" className="block text-sm font-medium text-slate-700">Seats to add</label>
        <input id="seats" type="number" min={1} step={1} required className="field" value={seats} onChange={(e) => setSeats(e.target.value)} />
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary">Add seats</button>
        </div>
      </form>
    </Modal>
  );
}

type Dialog = { kind: 'create' } | { kind: 'edit' | 'delete' | 'seats'; event: EventItem } | null;

export default function AdminPage() {
  const toast = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<Dialog>(null);

  const load = useCallback(async () => {
    try {
      setEvents(await api.listEvents());
    } catch (err) {
      toast('error', err instanceof ApiError ? err.message : 'Could not load events');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const refreshAndClose = (message?: string) => {
    if (message) toast('success', message);
    setDialog(null);
    load();
  };

  const remove = async (event: EventItem) => {
    try {
      await api.deleteEvent(event.id);
      refreshAndClose(`Deleted ${event.name}`);
    } catch (err) {
      toast('error', err instanceof ApiError ? err.message : 'Could not delete');
      setDialog(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Manage events</h1>
          <p className="text-slate-500">Create, edit and remove upcoming events.</p>
        </div>
        <button className="btn-primary" onClick={() => setDialog({ kind: 'create' })}>+ New event</button>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-slate-200" aria-busy="true" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((ev) => (
                <tr key={ev.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{ev.name}</p>
                    <p className="flex items-center gap-2 text-xs text-slate-500">
                      <CategoryBadge category={ev.category} /> <span className="font-mono">{ev.code}</span> · {ev.venue}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDateTime(ev.startsAt)}</td>
                  <td className="px-4 py-3 font-medium">{formatPrice(ev.price)}</td>
                  <td className="px-4 py-3">{ev.seatsAvailable}</td>
                  <td className="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                    <button className="font-medium text-indigo-600 hover:underline" onClick={() => setDialog({ kind: 'seats', event: ev })}>Add seats</button>
                    <button className="font-medium text-slate-600 hover:underline" onClick={() => setDialog({ kind: 'edit', event: ev })}>Edit</button>
                    <button className="font-medium text-rose-600 hover:underline" onClick={() => setDialog({ kind: 'delete', event: ev })}>Delete</button>
                  </td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">No upcoming events. Create the first one!</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {dialog?.kind === 'create' && (
        <EventForm onClose={() => setDialog(null)} onSaved={() => refreshAndClose('Event created')} />
      )}
      {dialog?.kind === 'edit' && (
        <EventForm event={dialog.event} onClose={() => setDialog(null)} onSaved={() => refreshAndClose('Event updated')} />
      )}
      {dialog?.kind === 'seats' && (
        <AddSeatsDialog event={dialog.event} onClose={() => setDialog(null)} onDone={() => refreshAndClose()} />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title="Delete this event?"
          message={`"${dialog.event.name}" will be removed for good. Events with confirmed bookings can't be deleted.`}
          confirmLabel="Delete event"
          onConfirm={() => remove(dialog.event)}
          onCancel={() => setDialog(null)}
        />
      )}
    </div>
  );
}
