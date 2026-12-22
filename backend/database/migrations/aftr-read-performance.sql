-- Run outside a transaction after the base AFTR tables exist.
SET lock_timeout = '5s';

CREATE INDEX CONCURRENTLY IF NOT EXISTS aftr_bookings_event_recent
  ON public.bookings (event_id, created_at DESC, id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS aftr_ticket_types_event
  ON public.ticket_types (event_id, id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS aftr_published_content_order
  ON public.aftr_content (kind, sort_order, title) WHERE published;

RESET lock_timeout;
