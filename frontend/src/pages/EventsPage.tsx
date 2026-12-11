import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import { CATEGORIES, type EventItem, type EventSearch } from '../api/types';
import BookDialog from '../components/BookDialog';
import EventCard from '../components/EventCard';
import { useToast } from '../components/Toast';
import { useDebounced } from '../lib/useDebounced';

const EMPTY: EventSearch = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

export default function EventsPage() {
  const toast = useToast();
  const [filters, setFilters] = useState<EventSearch>(EMPTY);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<EventItem | null>(null);

  const debounced = useDebounced(filters);
  const hasFilters = Object.values(filters).some(Boolean);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setEvents(await api.listEvents(debounced));
    } catch (err) {
      setEvents([]);
      setError(err instanceof ApiError ? (err.details[0] ?? err.message) : 'Could not load events');
    } finally {
      setLoading(false);
    }
  }, [debounced]);

  useEffect(() => {
    load();
  }, [load]);

  const update = (key: keyof EventSearch) => (e: { target: { value: string } }) =>
    setFilters((f) => ({ ...f, [key]: e.target.value }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Upcoming events</h1>
        <p className="text-slate-500">Find something worth leaving the house for.</p>
      </div>

      <section aria-label="Search and filter" className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input className="field" placeholder="Search by name" aria-label="Event name" value={filters.name} onChange={update('name')} />
          <input className="field" placeholder="Venue" aria-label="Venue" value={filters.venue} onChange={update('venue')} />
          <select className="field capitalize" aria-label="Category" value={filters.category} onChange={update('category')}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <div className="flex gap-2">
            <input className="field" type="number" min={0} placeholder="Min ₹" aria-label="Minimum price" value={filters.minPrice} onChange={update('minPrice')} />
            <input className="field" type="number" min={0} placeholder="Max ₹" aria-label="Maximum price" value={filters.maxPrice} onChange={update('maxPrice')} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-500">
            From <input className="field" type="date" aria-label="From date" value={filters.from} onChange={update('from')} />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-500">
            To <input className="field" type="date" aria-label="To date" value={filters.to} onChange={update('to')} />
          </label>
          {hasFilters && (
            <button className="btn-ghost sm:col-span-2 lg:col-span-1" onClick={() => setFilters(EMPTY)}>Clear filters</button>
          )}
        </div>
      </section>

      {error && <p role="alert" className="mb-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[1, 2, 3].map((n) => <div key={n} className="h-56 animate-pulse rounded-2xl bg-slate-200" />)}
        </div>
      ) : events.length === 0 && !error ? (
        <div className="rounded-2xl border border-dashed border-slate-300 py-16 text-center">
          <p className="text-4xl" aria-hidden>🔍</p>
          <p className="mt-2 font-semibold text-slate-700">No events found</p>
          <p className="text-sm text-slate-500">{hasFilters ? 'Try loosening your filters.' : 'Check back soon.'}</p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => <EventCard key={ev.id} event={ev} onBook={setSelected} />)}
        </div>
      )}

      {selected && (
        <BookDialog
          event={selected}
          onClose={() => setSelected(null)}
          onBooked={(b) => {
            setSelected(null);
            toast('success', `Booked ${b.tickets} ticket${b.tickets > 1 ? 's' : ''} for ${b.eventName}`);
            load();
          }}
        />
      )}
    </div>
  );
}
