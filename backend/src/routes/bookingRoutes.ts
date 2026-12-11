import { Router } from 'express';
import { bookingDto } from '../serializers';
import type { BookingService } from '../services/bookingService';
import type { Clock } from '../types';
import { parseId } from './eventRoutes';

export function bookingRoutes(bookings: BookingService, clock: Clock): Router {
  const router = Router();

  router.get('/me', (req, res) => {
    const now = clock();
    res.json(bookings.listForUser(req.user!.id).map((b) => bookingDto(b, now)));
  });

  router.post('/:id/cancel', (req, res) => {
    const cancelled = bookings.cancel(req.user!.id, parseId(req.params.id));
    res.json(bookingDto(cancelled, clock()));
  });

  return router;
}
