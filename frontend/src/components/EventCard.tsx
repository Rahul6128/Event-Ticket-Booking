import type { EventItem } from '../api/types';
import { formatDateTime, formatPrice } from '../lib/format';
import { getEventStatus } from '../lib/eventStatus';
import CategoryBadge from './CategoryBadge';

interface Props {
  event: EventItem;
  onBook: (event: EventItem) => void;
  now?: Date;
}

const BUTTON_LABEL = { open: 'Book tickets', 'sold-out': 'Sold out', started: 'Already started' } as const;

export default function EventCard({ event, onBook, now }: Props) {
  const status = getEventStatus(event, now);
  const fewLeft = status === 'open' && event.seatsAvailable <= 10;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="h-2 bg-gradient-to-r from-indigo-500 to-fuchsia-500" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center justify-between">
          <CategoryBadge category={event.category} />
          <span className="font-mono text-xs text-slate-400">{event.code}</span>
        </div>

        <h3 className="text-lg font-bold leading-snug text-slate-900">{event.name}</h3>

        <ul className="space-y-1 text-sm text-slate-600">
          <li>📍 {event.venue}</li>
          <li>🗓️ {formatDateTime(event.startsAt)}</li>
        </ul>

        <div className="mt-auto flex items-end justify-between pt-2">
          <div>
            <p className="text-xl font-extrabold text-indigo-700">{formatPrice(event.price)}</p>
            <p className={`text-xs font-medium ${fewLeft ? 'text-rose-600' : 'text-slate-500'}`}>
              {event.seatsAvailable === 0 ? 'No seats left' : `${event.seatsAvailable} seats left`}
            </p>
          </div>
          <button className="btn-primary" disabled={status !== 'open'} onClick={() => onBook(event)}>
            {BUTTON_LABEL[status]}
          </button>
        </div>
      </div>
    </article>
  );
}
