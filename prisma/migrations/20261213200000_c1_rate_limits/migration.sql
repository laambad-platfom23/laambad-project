-- C1: shared, durable rate limiter. One row per (hashed key, fixed window); see src/server/rate-limit.ts.
-- key is an HMAC-SHA256 (hex) of the logical key, so the table holds no IPs, e-mails or phone numbers.
CREATE TABLE public.rate_limits (
    key text NOT NULL,
    window_start timestamp with time zone NOT NULL,
    hits integer NOT NULL,
    CONSTRAINT rate_limits_pkey PRIMARY KEY (key, window_start)
);

-- the daily cron deletes old windows by window_start
CREATE INDEX rate_limits_window_start_idx ON public.rate_limits (window_start);
