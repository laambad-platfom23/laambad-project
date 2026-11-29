-- A16 (Phase 2 feedback): coupon rules like the old shop's — only these courses / never these courses,
-- uses per learner, a start date, a minimum price, "not on courses already on sale", and coupons for
-- named learners (e-mail list). Empty lists / NULL mean "no rule", so every existing coupon works as before.
-- Additive and re-runnable (IF NOT EXISTS).

ALTER TABLE coupons ADD COLUMN IF NOT EXISTS included_course_ids  uuid[]        NOT NULL DEFAULT '{}';
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS excluded_course_ids  uuid[]        NOT NULL DEFAULT '{}';
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS usage_limit_per_user integer       NULL;
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS starts_at            timestamptz   NULL;
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS min_amount           numeric(16,2) NULL;
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS exclude_sale_items   boolean       NOT NULL DEFAULT false;
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS allowed_emails       text[]        NOT NULL DEFAULT '{}';

-- "uses per learner" counts a learner's orders that carry the coupon
CREATE INDEX IF NOT EXISTS payments_coupon_user_idx ON payments (coupon_id, user_id) WHERE coupon_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS book_orders_coupon_user_idx ON book_orders (coupon_id, user_id) WHERE coupon_id IS NOT NULL;
