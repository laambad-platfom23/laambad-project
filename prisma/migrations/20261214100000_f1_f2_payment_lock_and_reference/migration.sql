-- F1: one WaafiPay prompt in progress per user, for any product (src/server/services/payment-lock.ts).
-- Taken with one INSERT … ON CONFLICT (user_id) DO UPDATE … WHERE expires_at < now(); released when the
-- outcome is known. A lock left behind by a killed function simply expires.
CREATE TABLE public.payment_locks (
    user_id uuid NOT NULL,
    reference character varying(64) NOT NULL,
    started_at timestamp with time zone NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    CONSTRAINT payment_locks_pkey PRIMARY KEY (user_id)
);

-- F2: the referenceId sent to WaafiPay, on every row a WaafiPay checkout writes (a cart: one reference for
-- all its rows). Existing rows stay NULL.
ALTER TABLE public.payments ADD COLUMN provider_reference character varying(64);
ALTER TABLE public.book_orders ADD COLUMN provider_reference character varying(64);
ALTER TABLE public.bundle_orders ADD COLUMN provider_reference character varying(64);
ALTER TABLE public.exam_prep_purchases ADD COLUMN provider_reference character varying(64);

CREATE INDEX payments_provider_reference_idx ON public.payments (provider_reference);
CREATE INDEX book_orders_provider_reference_idx ON public.book_orders (provider_reference);
CREATE INDEX bundle_orders_provider_reference_idx ON public.bundle_orders (provider_reference);
CREATE INDEX exam_prep_purchases_provider_reference_idx ON public.exam_prep_purchases (provider_reference);
