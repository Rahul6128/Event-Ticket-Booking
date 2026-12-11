import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import { CATEGORIES, type Category, type EventItem } from '../api/types';
import { toLocalInputValue } from '../lib/format';
import Modal from './Modal';

interface Props {
  event?: EventItem; // present when editing
  onClose: () => void;
  onSaved: () => void;
}

export default function EventForm({ event, onClose, onSaved }: Props) {
  const editing = Boolean(event);
  const [form, setForm] = useState({
    code: event?.code ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: (event?.category ?? 'concert') as Category,
    startsAt: event ? toLocalInputValue(event.startsAt) : '',
    price: event ? String(event.price) : '',
    seatsAvailable: '',
  });
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors([]);
    try {
      const base = {
        code: form.code,
        name: form.name,
        venue: form.venue,
        category: form.category,
        startsAt: new Date(form.startsAt).toISOString(),
        price: Number(form.price),
      };
      if (event) await api.updateEvent(event.id, base);
      else await api.createEvent({ ...base, seatsAvailable: Number(form.seatsAvailable) });
      onSaved();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.details.length ? err.details : [err.message]);
      else setErrors(['Please check the date and try again']);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={editing ? 'Edit event' : 'Add a new event'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Labeled label="Event code" htmlFor="code">
          <input id="code" className="field uppercase" required value={form.code} onChange={set('code')} placeholder="e.g. JAZZ-001" />
        </Labeled>
        <Labeled label="Name" htmlFor="name">
          <input id="name" className="field" required value={form.name} onChange={set('name')} />
        </Labeled>
        <Labeled label="Venue" htmlFor="venue">
          <input id="venue" className="field" required value={form.venue} onChange={set('venue')} />
        </Labeled>
        <div className="grid grid-cols-2 gap-3">
          <Labeled label="Category" htmlFor="category">
            <select id="category" className="field capitalize" value={form.category} onChange={set('category')}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Labeled>
          <Labeled label="Price (₹)" htmlFor="price">
            <input id="price" className="field" type="number" min={0} step="0.01" required value={form.price} onChange={set('price')} />
          </Labeled>
        </div>
        <Labeled label="Date and time" htmlFor="startsAt">
          <input id="startsAt" className="field" type="datetime-local" required value={form.startsAt} onChange={set('startsAt')} />
        </Labeled>
        {!editing && (
          <Labeled label="Seats available" htmlFor="seats">
            <input id="seats" className="field" type="number" min={0} step={1} required value={form.seatsAvailable} onChange={set('seatsAvailable')} />
          </Labeled>
        )}
        {editing && <p className="text-xs text-slate-500">To change the number of seats, use “Add seats” on the event.</p>}

        {errors.length > 0 && (
          <ul role="alert" className="list-disc rounded-lg bg-rose-50 py-2 pl-7 pr-3 text-sm text-rose-700">
            {errors.map((m) => <li key={m}>{m}</li>)}
          </ul>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create event'}</button>
        </div>
      </form>
    </Modal>
  );
}

function Labeled({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      {children}
    </div>
  );
}
