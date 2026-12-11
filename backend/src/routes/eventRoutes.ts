import { Router } from 'express';
import { badRequest } from '../errors';
import { requireAdmin } from '../middleware/auth';
import { bookingDto, eventDto } from '../serializers';
import type { BookingService } from '../services/bookingService';
import type { EventService } from '../services/eventService';
import type { Clock } from '../types';
import { addSeatsSchema, createEventSchema, parse, searchSchema, updateEventSchema } from '../validation';

export function parseId(raw: string | string[] | undefined): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw badRequest('Id must be a positive whole number');
  return id;
}

export function eventRoutes(events: EventService, bookings: BookingService, clock: Clock): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json(events.search().map(eventDto));
  });

  // must stay above "/:id" or "search" would be read as an id
  router.get('/search', (req, res) => {
    res.json(events.search(parse(searchSchema, req.query)).map(eventDto));
  });

  router.get('/:id', (req, res) => {
    res.json(eventDto(events.getById(parseId(req.params.id))));
  });

  router.post('/', requireAdmin, (req, res) => {
    res.status(201).json(eventDto(events.create(parse(createEventSchema, req.body))));
  });

  router.put('/:id', requireAdmin, (req, res) => {
    const changes = parse(updateEventSchema, req.body);
    res.json(eventDto(events.update(parseId(req.params.id), changes)));
  });

  router.delete('/:id', requireAdmin, (req, res) => {
    events.remove(parseId(req.params.id));
    res.status(204).end();
  });

  router.post('/:id/add-seats', requireAdmin, (req, res) => {
    const { seats } = parse(addSeatsSchema, req.body);
    res.json(eventDto(events.addSeats(parseId(req.params.id), seats)));
  });

  router.post('/:id/book', (req, res) => {
    const booking = bookings.book(req.user!.id, parseId(req.params.id), req.body?.tickets);
    res.status(201).json(bookingDto(booking, clock()));
  });

  return router;
}
