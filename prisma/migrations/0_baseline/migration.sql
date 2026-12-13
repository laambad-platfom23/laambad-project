-- H1 baseline: the schema of the live database (Neon branch rehearsal-app, Postgres 18), schema "public" only,
-- as it was on 13 Dec 2026 (the end of the prisma/app-sql history). Made with
--   pg_dump --schema-only --no-owner --no-privileges --schema=public  (pg_dump 18, read-only role)
-- and then only these lines removed: \restrict/\unrestrict, SET …, set_config(search_path), CREATE SCHEMA public
-- and its comment (Postgres creates "public" already). One more change: users_notify_channel_chk is written as in
-- A48 (`IN (…)`), because the form pg_dump prints is stored differently when it is read again.
--
-- On a database that already has this schema (the live branch), do NOT run this file: mark it applied with
--   npx prisma migrate resolve --applied 0_baseline
-- (the owner does this, never a Claude session). A new, empty database gets it with `prisma migrate deploy`.
--
-- It keeps what schema.prisma cannot express: partial and expression indexes, CHECK constraints.
-- Not made with `prisma migrate diff --from-empty --to-url` (the spec's first idea): Prisma 6.19 leaves those
-- out. The live schema "laambad_migration" (data-migration tooling, not the app) is left out on purpose.

--
-- Name: affiliate_commissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliate_commissions (
    id uuid NOT NULL,
    affiliate_id uuid NOT NULL,
    order_kind character varying(8) NOT NULL,
    order_id uuid NOT NULL,
    buyer_id uuid NOT NULL,
    amount numeric(12,2) NOT NULL,
    rate numeric(5,2) NOT NULL,
    commission numeric(12,2) NOT NULL,
    currency character varying(8) DEFAULT 'USD'::character varying NOT NULL,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    reference character varying(200),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    paid_at timestamp with time zone,
    withdrawal_id uuid,
    approved_at timestamp with time zone
);

--
-- Name: affiliate_withdrawals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliate_withdrawals (
    id uuid NOT NULL,
    affiliate_id uuid NOT NULL,
    user_id uuid NOT NULL,
    amount numeric(12,2) NOT NULL,
    currency character varying(8) DEFAULT 'USD'::character varying NOT NULL,
    method character varying(32) NOT NULL,
    account character varying(255) NOT NULL,
    account_name character varying(255),
    note text,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    admin_note text,
    reference character varying(255),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    processed_at timestamp with time zone,
    processed_by uuid
);

--
-- Name: affiliates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.affiliates (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    code character varying(32) NOT NULL,
    rate numeric(5,2),
    status character varying(16) DEFAULT 'active'::character varying NOT NULL,
    clicks integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    balance_alert_at timestamp with time zone,
    payout_method character varying(32),
    payout_account character varying(255),
    payout_name character varying(255)
);

--
-- Name: assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.assignments (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    course_id uuid NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    due_at timestamp with time zone,
    max_points numeric(16,2) DEFAULT 100 NOT NULL,
    published boolean DEFAULT false NOT NULL,
    attachments_json text,
    legacy_wp_id bigint,
    pass_points numeric(16,2),
    section_id uuid,
    lesson_id uuid,
    sort_order integer DEFAULT 0 NOT NULL
);

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    user_id uuid,
    role_slug character varying(64),
    method character varying(16) NOT NULL,
    path character varying(512) NOT NULL,
    status_code bigint NOT NULL,
    duration_ms bigint,
    client_ip character varying(128),
    user_agent character varying(512),
    request_id character varying(64),
    metadata jsonb
);

--
-- Name: backup_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.backup_runs (
    id uuid NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    finished_at timestamp with time zone,
    status character varying(16) DEFAULT 'running'::character varying NOT NULL,
    size_bytes bigint,
    tables integer,
    restore_ok boolean,
    restore_note text,
    artifact character varying(255),
    run_url character varying(500),
    trigger character varying(16) DEFAULT 'scheduled'::character varying NOT NULL,
    note text,
    requested_by character varying(255)
);

--
-- Name: book_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.book_orders (
    id uuid NOT NULL,
    book_id uuid NOT NULL,
    user_id uuid NOT NULL,
    amount numeric(16,2) DEFAULT 0 NOT NULL,
    currency character varying(8) DEFAULT 'USD'::character varying NOT NULL,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    provider character varying(16) NOT NULL,
    provider_ref_id character varying(255),
    transaction_id character varying(255),
    note text,
    paid_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    coupon_id uuid
);

--
-- Name: book_progress; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.book_progress (
    user_id uuid NOT NULL,
    book_id uuid NOT NULL,
    last_page integer DEFAULT 1 NOT NULL,
    page_count integer,
    bookmarks jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: book_reading_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.book_reading_log (
    user_id uuid NOT NULL,
    book_id uuid NOT NULL,
    day date NOT NULL,
    pages integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: book_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.book_reviews (
    id uuid NOT NULL,
    book_id uuid NOT NULL,
    user_id uuid NOT NULL,
    rating smallint NOT NULL,
    comment text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT book_reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);

--
-- Name: books; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.books (
    id uuid NOT NULL,
    title character varying(255) NOT NULL,
    slug character varying(220) NOT NULL,
    author character varying(255),
    description text,
    cover_url character varying(1024),
    file_url character varying(1024),
    file_name character varying(255),
    file_size bigint,
    is_free boolean DEFAULT true NOT NULL,
    price numeric(16,2) DEFAULT 0 NOT NULL,
    currency character varying(8) DEFAULT 'USD'::character varying NOT NULL,
    status character varying(16) DEFAULT 'draft'::character varying NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    page_count integer,
    course_id uuid,
    review_note text,
    submitted_at timestamp with time zone
);

--
-- Name: bundle_courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bundle_courses (
    bundle_id uuid NOT NULL,
    course_id uuid NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL
);

--
-- Name: bundle_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bundle_orders (
    id uuid NOT NULL,
    bundle_id uuid NOT NULL,
    user_id uuid NOT NULL,
    amount numeric(16,2) DEFAULT 0 NOT NULL,
    currency character varying(8) DEFAULT 'USD'::character varying NOT NULL,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    provider character varying(16) NOT NULL,
    provider_ref_id character varying(255),
    transaction_id character varying(255),
    note text,
    paid_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: bundles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bundles (
    id uuid NOT NULL,
    title character varying(255) NOT NULL,
    slug character varying(220) NOT NULL,
    description text,
    cover_url character varying(1024),
    price numeric(16,2) DEFAULT 0 NOT NULL,
    sale_price numeric(16,2),
    currency character varying(8) DEFAULT 'USD'::character varying NOT NULL,
    status character varying(16) DEFAULT 'draft'::character varying NOT NULL,
    legacy_wp_id bigint,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    covers text,
    intro_video_url character varying(1024)
);

--
-- Name: campaigns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.campaigns (
    id uuid NOT NULL,
    title character varying(160) NOT NULL,
    percent_off integer DEFAULT 0 NOT NULL,
    applies_to character varying(16) DEFAULT 'all'::character varying NOT NULL,
    course_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    starts_at timestamp with time zone NOT NULL,
    ends_at timestamp with time zone NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    show_slider boolean DEFAULT true NOT NULL,
    show_popup boolean DEFAULT false NOT NULL,
    headline character varying(200),
    message text,
    image_url character varying(1024),
    cta_label character varying(60),
    cta_link character varying(500),
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    slider_style character varying(16) DEFAULT 'gradient'::character varying NOT NULL,
    popup_style character varying(16) DEFAULT 'classic'::character varying NOT NULL,
    discount_type character varying(16) DEFAULT 'percent'::character varying NOT NULL,
    discount_amount numeric(16,2),
    CONSTRAINT campaigns_percent_off_check CHECK (((percent_off >= 0) AND (percent_off <= 90)))
);

--
-- Name: certificate_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.certificate_templates (
    id uuid NOT NULL,
    name character varying(120) NOT NULL,
    design jsonb NOT NULL,
    is_default boolean DEFAULT false NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);

--
-- Name: certificates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.certificates (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    user_id uuid NOT NULL,
    course_id uuid NOT NULL,
    verification_id character varying(64) NOT NULL,
    issued_at timestamp with time zone NOT NULL,
    pdf_url character varying(2048),
    legacy_comment_id bigint
);

--
-- Name: commission_rates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.commission_rates (
    id uuid NOT NULL,
    user_id uuid,
    instructor_rate numeric(5,2) NOT NULL,
    effective_from timestamp with time zone NOT NULL,
    note text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT commission_rates_instructor_rate_check CHECK (((instructor_rate >= (0)::numeric) AND (instructor_rate <= (100)::numeric)))
);

--
-- Name: coupons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coupons (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    code character varying(191) NOT NULL,
    discount_percent numeric(8,2),
    expires_at timestamp with time zone,
    usage_limit bigint,
    usage_count bigint DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    discount_amount numeric(16,2),
    discount_type character varying(32) DEFAULT 'percent'::character varying NOT NULL,
    legacy_wp_id bigint,
    applies_to character varying(16) DEFAULT 'all'::character varying NOT NULL,
    included_course_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    excluded_course_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    usage_limit_per_user integer,
    starts_at timestamp with time zone,
    min_amount numeric(16,2),
    exclude_sale_items boolean DEFAULT false NOT NULL,
    allowed_emails text[] DEFAULT '{}'::text[] NOT NULL
);

--
-- Name: course_announcements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_announcements (
    id uuid NOT NULL,
    course_id uuid NOT NULL,
    author_id uuid,
    title character varying(255) NOT NULL,
    body text NOT NULL,
    legacy_wp_id bigint,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);

--
-- Name: course_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_categories (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    name character varying(128) NOT NULL,
    slug character varying(128) NOT NULL,
    sort_order bigint DEFAULT 0 NOT NULL,
    legacy_term_id bigint,
    parent_id uuid
);

--
-- Name: course_category_links; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_category_links (
    course_id uuid NOT NULL,
    category_id uuid NOT NULL,
    is_primary boolean DEFAULT false NOT NULL
);

--
-- Name: course_discussion_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_discussion_messages (
    id uuid NOT NULL,
    course_id uuid NOT NULL,
    user_id uuid NOT NULL,
    parent_id uuid,
    body text NOT NULL,
    is_pinned boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    image_url character varying(1024),
    audio_url character varying(1024),
    audio_seconds integer
);

--
-- Name: course_prerequisites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_prerequisites (
    course_id uuid NOT NULL,
    required_course_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT course_prerequisites_check CHECK ((course_id <> required_course_id))
);

--
-- Name: course_pricing; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_pricing (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    course_id uuid NOT NULL,
    price numeric(16,2) DEFAULT 0 NOT NULL,
    currency character varying(8) DEFAULT 'USD'::character varying NOT NULL,
    is_free boolean DEFAULT false NOT NULL,
    discount_price numeric(16,2),
    start_date timestamp with time zone,
    end_date timestamp with time zone,
    is_active boolean DEFAULT false NOT NULL
);

--
-- Name: course_resources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_resources (
    id uuid NOT NULL,
    course_id uuid NOT NULL,
    lesson_id uuid,
    title character varying(255) NOT NULL,
    kind character varying(8) DEFAULT 'file'::character varying NOT NULL,
    url character varying(2048) NOT NULL,
    file_name character varying(255),
    mime character varying(128),
    size bigint,
    sort_order integer DEFAULT 0 NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);

--
-- Name: course_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_reviews (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    user_id uuid NOT NULL,
    course_id uuid NOT NULL,
    rating bigint NOT NULL,
    comment text,
    is_approved boolean DEFAULT true NOT NULL,
    legacy_comment_id bigint
);

--
-- Name: courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.courses (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    title character varying(255) NOT NULL,
    slug character varying(220) NOT NULL,
    description text,
    instructor_id uuid NOT NULL,
    category_id uuid,
    status character varying(24) DEFAULT 'draft'::character varying NOT NULL,
    benefits text,
    excerpt text,
    is_public boolean DEFAULT false NOT NULL,
    legacy_product_id bigint,
    legacy_thumbnail_id bigint,
    legacy_wp_id bigint,
    level character varying(32),
    materials text,
    price_type character varying(16),
    requirements text,
    target_audience text,
    submitted_at timestamp with time zone,
    reviewed_at timestamp with time zone,
    reviewed_by uuid,
    review_note text,
    sequential_lessons boolean DEFAULT false NOT NULL,
    certificate_template_id uuid,
    cover_url character varying(1024),
    promo_video_url character varying(1024),
    seo_title character varying(160),
    seo_description character varying(320),
    provider_id uuid
);

--
-- Name: discussion_presence; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discussion_presence (
    course_id uuid NOT NULL,
    user_id uuid NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    last_read_at timestamp with time zone
);

--
-- Name: email_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_codes (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    purpose character varying(32) NOT NULL,
    code_hash character varying(128) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    consumed_at timestamp with time zone,
    ip character varying(255),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    channel character varying(10) DEFAULT 'email'::character varying NOT NULL
);

--
-- Name: email_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.email_log (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    kind character varying(40) NOT NULL,
    ref_key character varying(120) NOT NULL,
    ok boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.enrollments (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    user_id uuid NOT NULL,
    course_id uuid NOT NULL,
    status character varying(32) DEFAULT 'active'::character varying NOT NULL,
    payment_status character varying(32) DEFAULT 'pending'::character varying NOT NULL,
    enrolled_at timestamp with time zone NOT NULL,
    completed_at timestamp with time zone,
    legacy_order_id bigint,
    legacy_product_id bigint,
    legacy_wp_id bigint,
    order_id uuid,
    source_status character varying(32),
    retake_count integer DEFAULT 0 NOT NULL,
    last_retake_at timestamp with time zone
);

--
-- Name: exam_prep_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_prep_attempts (
    id uuid NOT NULL,
    exam_id uuid NOT NULL,
    user_id uuid NOT NULL,
    question_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    answers jsonb,
    score integer DEFAULT 0 NOT NULL,
    max_score integer DEFAULT 0 NOT NULL,
    percent integer DEFAULT 0 NOT NULL,
    passed boolean DEFAULT false NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    submitted_at timestamp with time zone,
    section_id uuid
);

--
-- Name: exam_prep_purchases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_prep_purchases (
    id uuid NOT NULL,
    exam_id uuid NOT NULL,
    user_id uuid NOT NULL,
    amount numeric(16,2) DEFAULT 0 NOT NULL,
    currency character varying(8) DEFAULT 'USD'::character varying NOT NULL,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    provider character varying(16) NOT NULL,
    provider_ref character varying(255),
    paid_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: exam_prep_questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_prep_questions (
    id uuid NOT NULL,
    exam_id uuid NOT NULL,
    type character varying(16) NOT NULL,
    prompt text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    explanation text,
    points integer DEFAULT 1 NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    section_id uuid,
    ref_page integer
);

--
-- Name: exam_prep_sections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_prep_sections (
    id uuid NOT NULL,
    exam_id uuid NOT NULL,
    title character varying(200) NOT NULL,
    page_from integer,
    page_to integer,
    question_count integer DEFAULT 10 NOT NULL,
    question_types character varying(16)[] DEFAULT '{mcq,true_false}'::character varying[] NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    generated_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);

--
-- Name: exam_preps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_preps (
    id uuid NOT NULL,
    title character varying(200) NOT NULL,
    slug character varying(220) NOT NULL,
    description text,
    cover_url character varying(1024),
    instructor_id uuid NOT NULL,
    course_id uuid,
    is_free boolean DEFAULT false NOT NULL,
    price numeric(16,2) DEFAULT 0 NOT NULL,
    sale_price numeric(16,2),
    currency character varying(8) DEFAULT 'USD'::character varying NOT NULL,
    time_limit_minutes integer,
    pass_percent integer DEFAULT 50 NOT NULL,
    shuffle_questions boolean DEFAULT true NOT NULL,
    status character varying(16) DEFAULT 'draft'::character varying NOT NULL,
    review_note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone,
    book_id uuid,
    questions_per_attempt integer,
    highlights text
);

--
-- Name: faqs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.faqs (
    id uuid NOT NULL,
    question text NOT NULL,
    answer text NOT NULL,
    category character varying(80) DEFAULT 'General'::character varying NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    is_published boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);

--
-- Name: google_connections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.google_connections (
    user_id uuid NOT NULL,
    google_email character varying(255),
    refresh_token_enc text NOT NULL,
    scope text,
    connected_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: instructor_applications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.instructor_applications (
    id uuid NOT NULL,
    user_id uuid,
    name character varying(160) NOT NULL,
    email character varying(255) NOT NULL,
    phone character varying(40),
    expertise character varying(200) NOT NULL,
    bio text NOT NULL,
    course_idea text,
    links text,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    admin_note text,
    terms_accepted_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    reviewed_at timestamp with time zone,
    reviewed_by uuid
);

--
-- Name: instructor_earnings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.instructor_earnings (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    user_id uuid,
    course_id uuid,
    order_id uuid,
    legacy_earning_id bigint,
    legacy_order_id bigint,
    order_status character varying(50),
    course_price_total numeric(16,2),
    grand_total numeric(16,2),
    instructor_amount numeric(16,2),
    instructor_rate numeric(16,2),
    admin_amount numeric(16,2),
    admin_rate numeric(16,2),
    commission_type character varying(20),
    deduct_fees_amount numeric(16,2),
    deduct_fees_name character varying(250),
    deduct_fees_type character varying(20),
    process_by character varying(20),
    payment_id uuid,
    book_order_id uuid,
    book_id uuid,
    paid_at timestamp with time zone,
    updated_at timestamp with time zone
);

--
-- Name: instructor_withdrawals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.instructor_withdrawals (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    user_id uuid,
    amount numeric(16,2),
    method_data text,
    status character varying(50),
    legacy_withdraw_id bigint,
    method character varying(32),
    account character varying(255),
    account_name character varying(255),
    note text,
    admin_note text,
    reference character varying(255),
    processed_at timestamp with time zone,
    processed_by uuid
);

--
-- Name: learning_days; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_days (
    user_id uuid NOT NULL,
    day date NOT NULL,
    activity_count integer DEFAULT 1 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: learning_path_courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_path_courses (
    path_id uuid NOT NULL,
    course_id uuid NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL
);

--
-- Name: learning_paths; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_paths (
    id uuid NOT NULL,
    title character varying(255) NOT NULL,
    slug character varying(220) NOT NULL,
    description text,
    cover_url character varying(1024),
    level character varying(32),
    status character varying(16) DEFAULT 'draft'::character varying NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);

--
-- Name: legacy_id_map; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.legacy_id_map (
    entity_type character varying(64) NOT NULL,
    legacy_id bigint NOT NULL,
    entity_uuid uuid NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: lesson_comments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lesson_comments (
    id uuid NOT NULL,
    lesson_id uuid NOT NULL,
    course_id uuid NOT NULL,
    user_id uuid NOT NULL,
    parent_id uuid,
    body text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);

--
-- Name: lesson_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lesson_notes (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    course_id uuid NOT NULL,
    lesson_id uuid NOT NULL,
    body text NOT NULL,
    position_secs integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);

--
-- Name: lesson_progresses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lesson_progresses (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    enrollment_id uuid,
    lesson_id uuid NOT NULL,
    completed boolean DEFAULT false NOT NULL,
    completed_percent bigint DEFAULT 0 NOT NULL,
    completed_at timestamp with time zone,
    legacy_umeta_id bigint,
    user_id uuid NOT NULL
);

--
-- Name: lesson_questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lesson_questions (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    lesson_id uuid,
    author_id uuid NOT NULL,
    body text NOT NULL,
    answer_body text,
    answerer_id uuid,
    answered_at timestamp with time zone,
    course_id uuid,
    legacy_comment_id bigint
);

--
-- Name: lessons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lessons (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    section_id uuid NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    content text,
    video_provider character varying(32),
    video_url character varying(2048),
    attachments_json text,
    sort_order bigint DEFAULT 0 NOT NULL,
    duration_seconds integer,
    is_preview boolean DEFAULT false NOT NULL,
    legacy_wp_id bigint,
    vdocipher_video_id character varying(64),
    video_parse_status character varying(24) DEFAULT 'none'::character varying NOT NULL,
    sub_section character varying(160)
);

--
-- Name: live_session_attendance; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.live_session_attendance (
    session_id uuid NOT NULL,
    user_id uuid NOT NULL,
    first_joined_at timestamp with time zone DEFAULT now() NOT NULL,
    last_joined_at timestamp with time zone DEFAULT now() NOT NULL,
    joins integer DEFAULT 1 NOT NULL
);

--
-- Name: live_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.live_sessions (
    id uuid NOT NULL,
    course_id uuid NOT NULL,
    instructor_id uuid NOT NULL,
    title character varying(255) NOT NULL,
    description text,
    starts_at timestamp with time zone NOT NULL,
    duration_min integer DEFAULT 60 NOT NULL,
    meet_url character varying(512),
    google_event_id character varying(255),
    status character varying(16) DEFAULT 'scheduled'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    series_id uuid,
    started_at timestamp with time zone,
    ended_at timestamp with time zone
);

--
-- Name: login_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.login_events (
    id uuid NOT NULL,
    user_id uuid,
    email character varying(255),
    method character varying(16) NOT NULL,
    success boolean NOT NULL,
    ip character varying(64),
    user_agent character varying(300),
    country character varying(8),
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: mentorship_program_courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mentorship_program_courses (
    program_id uuid NOT NULL,
    course_id uuid NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    month integer,
    unlock_on date,
    included boolean DEFAULT false NOT NULL
);

--
-- Name: mentorship_programs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mentorship_programs (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    course_id uuid NOT NULL,
    slug character varying(220) NOT NULL,
    title character varying(255) NOT NULL,
    tagline character varying(320),
    description text,
    covers text,
    duration character varying(160),
    delivery text,
    schedule character varying(255),
    starts_on date,
    seats integer,
    cover_url character varying(1024),
    approval character varying(16) DEFAULT 'review'::character varying NOT NULL,
    is_open boolean DEFAULT true NOT NULL,
    created_by uuid,
    months integer,
    ends_on date,
    reminders jsonb
);

--
-- Name: mentorship_registrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mentorship_registrations (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    program_id uuid NOT NULL,
    user_id uuid NOT NULL,
    phone character varying(40),
    motivation text,
    status character varying(16) DEFAULT 'pending'::character varying NOT NULL,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    access_until date,
    phone_verified boolean DEFAULT false NOT NULL,
    source character varying(16)
);

--
-- Name: mentorship_reminder_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mentorship_reminder_log (
    program_id uuid NOT NULL,
    user_id uuid NOT NULL,
    kind character varying(24) NOT NULL,
    ref character varying(120) NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: mentorship_unlocks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mentorship_unlocks (
    registration_id uuid NOT NULL,
    course_id uuid NOT NULL,
    unlocked_by uuid,
    created_at timestamp with time zone
);

--
-- Name: message_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.message_log (
    id uuid NOT NULL,
    user_id uuid,
    channel character varying(10) NOT NULL,
    template character varying(40) NOT NULL,
    provider_id character varying(64),
    status character varying(20) DEFAULT 'queued'::character varying NOT NULL,
    error_code character varying(16),
    payload text,
    code_id uuid,
    fallback_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: migration_exceptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.migration_exceptions (
    id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    entity_type character varying(64) NOT NULL,
    legacy_id bigint DEFAULT 0 NOT NULL,
    code character varying(64) NOT NULL,
    detail character varying(255)
);

--
-- Name: notification_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification_rules (
    kind character varying(40) NOT NULL,
    in_app boolean DEFAULT true NOT NULL,
    email boolean DEFAULT true NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by uuid,
    whatsapp boolean DEFAULT true NOT NULL,
    push boolean DEFAULT true NOT NULL
);

--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    user_id uuid NOT NULL,
    type character varying(64) NOT NULL,
    title character varying(512) NOT NULL,
    body text NOT NULL,
    meta jsonb,
    read_at timestamp with time zone
);

--
-- Name: order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_items (
    id uuid NOT NULL,
    order_id uuid NOT NULL,
    course_id uuid,
    coupon_id uuid,
    item_type character varying(32) NOT NULL,
    name character varying(500) NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    line_subtotal numeric(16,2),
    line_total numeric(16,2),
    coupon_code character varying(64),
    legacy_item_id bigint,
    legacy_product_id bigint
);

--
-- Name: order_refunds; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_refunds (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    order_id uuid NOT NULL,
    amount numeric(16,2) NOT NULL,
    reason text,
    legacy_wp_id bigint
);

--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    user_id uuid,
    status character varying(32) NOT NULL,
    source_status character varying(32) NOT NULL,
    currency character varying(8) DEFAULT 'USD'::character varying NOT NULL,
    total numeric(16,2) NOT NULL,
    provider character varying(64) NOT NULL,
    provider_title character varying(191),
    transaction_id character varying(255),
    paid_at timestamp with time zone,
    completed_at timestamp with time zone,
    legacy_wp_id bigint
);

--
-- Name: page_views; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.page_views (
    id uuid NOT NULL,
    session_id uuid NOT NULL,
    visitor_id uuid NOT NULL,
    user_id uuid,
    path character varying(500) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    user_id uuid,
    course_id uuid NOT NULL,
    amount numeric(16,2) NOT NULL,
    currency character varying(8) DEFAULT 'USD'::character varying NOT NULL,
    status character varying(32) DEFAULT 'pending'::character varying NOT NULL,
    provider character varying(32) DEFAULT 'stripe'::character varying NOT NULL,
    transaction_id character varying(255),
    idempotency_key character varying(128),
    coupon_id uuid,
    provider_ref_id character varying(255),
    paid_at timestamp with time zone,
    refunded_at timestamp with time zone,
    refund_reason text,
    legacy_order_item_id bigint,
    order_id uuid,
    order_item_id uuid
);

--
-- Name: payout_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payout_settings (
    id smallint DEFAULT 1 NOT NULL,
    min_withdrawal numeric(16,2) DEFAULT 10 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by uuid,
    CONSTRAINT payout_settings_id_check CHECK ((id = 1))
);

--
-- Name: permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permissions (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    name character varying(128) NOT NULL,
    key character varying(128) NOT NULL,
    description character varying(512)
);

--
-- Name: push_subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.push_subscriptions (
    id uuid NOT NULL,
    user_id uuid,
    endpoint text NOT NULL,
    p256dh character varying(200) NOT NULL,
    auth character varying(100) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_ok_at timestamp with time zone,
    fail_count integer DEFAULT 0 NOT NULL
);

--
-- Name: quiz_attempt_answers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quiz_attempt_answers (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    attempt_id uuid NOT NULL,
    question_id uuid NOT NULL,
    answer text NOT NULL,
    is_correct boolean DEFAULT false NOT NULL,
    points_awarded numeric(8,2) DEFAULT 0 NOT NULL,
    legacy_answer_id bigint,
    points_deducted numeric(8,2) DEFAULT 0 NOT NULL
);

--
-- Name: quiz_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quiz_attempts (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    quiz_id uuid NOT NULL,
    user_id uuid NOT NULL,
    started_at timestamp with time zone NOT NULL,
    finished_at timestamp with time zone,
    score numeric(9,2) DEFAULT 0 NOT NULL,
    max_score numeric(9,2) DEFAULT 0 NOT NULL,
    percent numeric(8,2) DEFAULT 0 NOT NULL,
    passed boolean DEFAULT false NOT NULL,
    attempt_num bigint DEFAULT 1 NOT NULL,
    attempt_info_json jsonb,
    attempt_ip character varying(64),
    attempt_status character varying(32),
    is_manually_reviewed boolean DEFAULT false NOT NULL,
    legacy_attempt_id bigint,
    manually_reviewed_at timestamp with time zone,
    result character varying(16),
    total_answered integer,
    total_questions integer
);

--
-- Name: quiz_questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quiz_questions (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    quiz_id uuid NOT NULL,
    type character varying(32) NOT NULL,
    text text NOT NULL,
    explanation text,
    points numeric(9,2) DEFAULT 1 NOT NULL,
    sort_order bigint DEFAULT 0 NOT NULL,
    options_json jsonb,
    correct_answer text,
    legacy_question_id bigint,
    reference_book_id uuid,
    reference_page integer
);

--
-- Name: quizzes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quizzes (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    course_id uuid NOT NULL,
    section_id uuid,
    title character varying(255) NOT NULL,
    description text,
    time_limit_secs bigint DEFAULT 0 NOT NULL,
    pass_percent numeric(8,2) DEFAULT 60 NOT NULL,
    max_attempts bigint DEFAULT 0 NOT NULL,
    shuffle_questions boolean DEFAULT false NOT NULL,
    published boolean DEFAULT false NOT NULL,
    required_for_cert boolean DEFAULT false NOT NULL,
    feedback_mode character varying(24),
    legacy_wp_id bigint,
    lesson_id uuid,
    sort_order integer DEFAULT 0 NOT NULL
);

--
-- Name: research_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.research_categories (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    name character varying(128) NOT NULL,
    slug character varying(64) NOT NULL
);

--
-- Name: research_paper_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.research_paper_categories (
    research_paper_id uuid NOT NULL,
    category_id uuid NOT NULL
);

--
-- Name: research_papers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.research_papers (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    author_id uuid NOT NULL,
    title character varying(512) NOT NULL,
    abstract text,
    pdf_url character varying(2048) NOT NULL,
    status character varying(32) DEFAULT 'draft'::character varying NOT NULL
);

--
-- Name: research_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.research_reviews (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    paper_id uuid NOT NULL,
    reviewer_id uuid NOT NULL,
    comment text NOT NULL,
    rating bigint
);

--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.role_permissions (
    permission_id uuid NOT NULL,
    role_id uuid NOT NULL
);

--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    name character varying(128) NOT NULL,
    slug character varying(64) NOT NULL,
    description character varying(512)
);

--
-- Name: sections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sections (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    course_id uuid NOT NULL,
    title character varying(255) NOT NULL,
    sort_order bigint DEFAULT 0 NOT NULL,
    legacy_wp_id bigint,
    schedule_days integer
);

--
-- Name: sent_emails; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sent_emails (
    id uuid NOT NULL,
    to_email character varying(255) NOT NULL,
    subject character varying(300) NOT NULL,
    ok boolean NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sessions (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    jti uuid NOT NULL,
    ip character varying(255),
    user_agent character varying(512),
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone
);

--
-- Name: site_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.site_settings (
    id uuid NOT NULL,
    key character varying(120) NOT NULL,
    value text NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);

--
-- Name: streak_badges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.streak_badges (
    id uuid NOT NULL,
    title character varying(80) NOT NULL,
    days integer NOT NULL,
    description character varying(300),
    icon character varying(24) DEFAULT 'flame'::character varying NOT NULL,
    gift_type character varying(16) DEFAULT 'none'::character varying NOT NULL,
    gift_percent integer,
    gift_course_id uuid,
    gift_text character varying(500),
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT streak_badges_days_check CHECK (((days >= 1) AND (days <= 3650))),
    CONSTRAINT streak_badges_gift_percent_check CHECK (((gift_percent IS NULL) OR ((gift_percent >= 1) AND (gift_percent <= 100))))
);

--
-- Name: study_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_plans (
    user_id uuid NOT NULL,
    course_id uuid NOT NULL,
    started_on date NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: submissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.submissions (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    assignment_id uuid NOT NULL,
    student_id uuid NOT NULL,
    file_url character varying(2048),
    submitted_at timestamp with time zone NOT NULL,
    grade numeric(16,2),
    feedback text,
    graded_at timestamp with time zone,
    graded_by_id uuid,
    attachments_json text,
    body text,
    legacy_comment_id bigint
);

--
-- Name: training_providers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.training_providers (
    id uuid NOT NULL,
    name character varying(200) NOT NULL,
    slug character varying(220) NOT NULL,
    logo_url character varying(1024),
    website character varying(500),
    description text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_at timestamp with time zone
);

--
-- Name: uploaded_files; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.uploaded_files (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    user_id uuid NOT NULL,
    storage_driver character varying(16) NOT NULL,
    storage_key character varying(512) NOT NULL,
    original_name character varying(255),
    content_type character varying(128) NOT NULL,
    size bigint NOT NULL
);

--
-- Name: user_badges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_badges (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    badge_id uuid NOT NULL,
    earned_at timestamp with time zone DEFAULT now() NOT NULL,
    streak_days integer,
    gift_type character varying(16),
    gift_detail character varying(500)
);

--
-- Name: user_legacy_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_legacy_roles (
    user_id uuid NOT NULL,
    role_slug character varying(64) NOT NULL
);

--
-- Name: user_passkeys; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_passkeys (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    credential_id character varying(512) NOT NULL,
    public_key bytea NOT NULL,
    counter bigint DEFAULT 0 NOT NULL,
    transports character varying(255),
    device_type character varying(32),
    backed_up boolean DEFAULT false NOT NULL,
    name character varying(100),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_used_at timestamp with time zone
);

--
-- Name: user_presence; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_presence (
    user_id uuid NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    place character varying(24)
);

--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid NOT NULL,
    created_at timestamp with time zone,
    updated_at timestamp with time zone,
    deleted_at timestamp with time zone,
    name character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    username character varying(100),
    phone character varying(30),
    address character varying(500),
    gender character varying(20),
    avatar_url character varying(1024),
    is_active boolean DEFAULT true NOT NULL,
    password character varying(255) NOT NULL,
    role_id uuid NOT NULL,
    legacy_password_hash character varying(255),
    legacy_registered_at timestamp with time zone,
    legacy_wp_id bigint,
    must_reset_password boolean DEFAULT false NOT NULL,
    password_scheme character varying(32) DEFAULT 'bcrypt'::character varying NOT NULL,
    email_verified_at timestamp with time zone,
    whatsapp_phone character varying(30),
    whatsapp_consent_at timestamp with time zone,
    email_reminders_off_at timestamp with time zone,
    terms_accepted_at timestamp with time zone,
    headline character varying(160),
    bio text,
    qualifications text,
    cover_url character varying(1024),
    referred_by uuid,
    referred_at timestamp with time zone,
    deactivated_reason character varying(160),
    deactivated_at timestamp with time zone,
    activity_clock_from timestamp with time zone,
    whatsapp_off_at timestamp with time zone,
    notify_channel character varying(10) DEFAULT 'both'::character varying NOT NULL,
    whatsapp_verified_phone character varying(30),
    whatsapp_verified_at timestamp with time zone,
    whatsapp_required_at timestamp with time zone,
    whatsapp_skipped_at timestamp with time zone,
    CONSTRAINT users_notify_channel_chk CHECK (notify_channel IN ('email', 'whatsapp', 'both'))
);

--
-- Name: visit_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.visit_sessions (
    id uuid NOT NULL,
    visitor_id uuid NOT NULL,
    user_id uuid,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    pages integer DEFAULT 0 NOT NULL,
    source character varying(32) DEFAULT 'direct'::character varying NOT NULL,
    referrer_host character varying(255),
    utm_campaign character varying(120),
    landing_path character varying(500),
    device character varying(16),
    country character varying(8)
);

--
-- Name: wallet_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wallet_transactions (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    amount numeric(16,2) NOT NULL,
    kind character varying(24) NOT NULL,
    payment_id uuid,
    course_id uuid,
    exam_prep_purchase_id uuid,
    reason text,
    watched_percent integer,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: webauthn_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.webauthn_challenges (
    id uuid NOT NULL,
    user_id uuid,
    purpose character varying(16) NOT NULL,
    challenge character varying(255) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: wishlists; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wishlists (
    user_id uuid NOT NULL,
    course_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: affiliate_commissions affiliate_commissions_order_kind_order_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_commissions
    ADD CONSTRAINT affiliate_commissions_order_kind_order_id_key UNIQUE (order_kind, order_id);

--
-- Name: affiliate_commissions affiliate_commissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_commissions
    ADD CONSTRAINT affiliate_commissions_pkey PRIMARY KEY (id);

--
-- Name: affiliate_withdrawals affiliate_withdrawals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_withdrawals
    ADD CONSTRAINT affiliate_withdrawals_pkey PRIMARY KEY (id);

--
-- Name: affiliates affiliates_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliates
    ADD CONSTRAINT affiliates_code_key UNIQUE (code);

--
-- Name: affiliates affiliates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliates
    ADD CONSTRAINT affiliates_pkey PRIMARY KEY (id);

--
-- Name: affiliates affiliates_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliates
    ADD CONSTRAINT affiliates_user_id_key UNIQUE (user_id);

--
-- Name: assignments assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assignments
    ADD CONSTRAINT assignments_pkey PRIMARY KEY (id);

--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);

--
-- Name: backup_runs backup_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.backup_runs
    ADD CONSTRAINT backup_runs_pkey PRIMARY KEY (id);

--
-- Name: book_orders book_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_orders
    ADD CONSTRAINT book_orders_pkey PRIMARY KEY (id);

--
-- Name: book_progress book_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_progress
    ADD CONSTRAINT book_progress_pkey PRIMARY KEY (user_id, book_id);

--
-- Name: book_reading_log book_reading_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_reading_log
    ADD CONSTRAINT book_reading_log_pkey PRIMARY KEY (user_id, book_id, day);

--
-- Name: book_reviews book_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_reviews
    ADD CONSTRAINT book_reviews_pkey PRIMARY KEY (id);

--
-- Name: books books_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.books
    ADD CONSTRAINT books_pkey PRIMARY KEY (id);

--
-- Name: books books_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.books
    ADD CONSTRAINT books_slug_key UNIQUE (slug);

--
-- Name: bundle_courses bundle_courses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bundle_courses
    ADD CONSTRAINT bundle_courses_pkey PRIMARY KEY (bundle_id, course_id);

--
-- Name: bundle_orders bundle_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bundle_orders
    ADD CONSTRAINT bundle_orders_pkey PRIMARY KEY (id);

--
-- Name: bundles bundles_legacy_wp_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bundles
    ADD CONSTRAINT bundles_legacy_wp_id_key UNIQUE (legacy_wp_id);

--
-- Name: bundles bundles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bundles
    ADD CONSTRAINT bundles_pkey PRIMARY KEY (id);

--
-- Name: bundles bundles_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bundles
    ADD CONSTRAINT bundles_slug_key UNIQUE (slug);

--
-- Name: campaigns campaigns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.campaigns
    ADD CONSTRAINT campaigns_pkey PRIMARY KEY (id);

--
-- Name: certificate_templates certificate_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificate_templates
    ADD CONSTRAINT certificate_templates_pkey PRIMARY KEY (id);

--
-- Name: certificates certificates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates
    ADD CONSTRAINT certificates_pkey PRIMARY KEY (id);

--
-- Name: commission_rates commission_rates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.commission_rates
    ADD CONSTRAINT commission_rates_pkey PRIMARY KEY (id);

--
-- Name: coupons coupons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coupons
    ADD CONSTRAINT coupons_pkey PRIMARY KEY (id);

--
-- Name: course_announcements course_announcements_legacy_wp_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_announcements
    ADD CONSTRAINT course_announcements_legacy_wp_id_key UNIQUE (legacy_wp_id);

--
-- Name: course_announcements course_announcements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_announcements
    ADD CONSTRAINT course_announcements_pkey PRIMARY KEY (id);

--
-- Name: course_categories course_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_categories
    ADD CONSTRAINT course_categories_pkey PRIMARY KEY (id);

--
-- Name: course_category_links course_category_links_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_category_links
    ADD CONSTRAINT course_category_links_pkey PRIMARY KEY (course_id, category_id);

--
-- Name: course_discussion_messages course_discussion_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_discussion_messages
    ADD CONSTRAINT course_discussion_messages_pkey PRIMARY KEY (id);

--
-- Name: course_prerequisites course_prerequisites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_prerequisites
    ADD CONSTRAINT course_prerequisites_pkey PRIMARY KEY (course_id, required_course_id);

--
-- Name: course_pricing course_pricing_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_pricing
    ADD CONSTRAINT course_pricing_pkey PRIMARY KEY (id);

--
-- Name: course_resources course_resources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_resources
    ADD CONSTRAINT course_resources_pkey PRIMARY KEY (id);

--
-- Name: course_reviews course_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_reviews
    ADD CONSTRAINT course_reviews_pkey PRIMARY KEY (id);

--
-- Name: courses courses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_pkey PRIMARY KEY (id);

--
-- Name: discussion_presence discussion_presence_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discussion_presence
    ADD CONSTRAINT discussion_presence_pkey PRIMARY KEY (course_id, user_id);

--
-- Name: email_codes email_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_codes
    ADD CONSTRAINT email_codes_pkey PRIMARY KEY (id);

--
-- Name: email_log email_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_log
    ADD CONSTRAINT email_log_pkey PRIMARY KEY (id);

--
-- Name: enrollments enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_pkey PRIMARY KEY (id);

--
-- Name: exam_prep_attempts exam_prep_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_prep_attempts
    ADD CONSTRAINT exam_prep_attempts_pkey PRIMARY KEY (id);

--
-- Name: exam_prep_purchases exam_prep_purchases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_prep_purchases
    ADD CONSTRAINT exam_prep_purchases_pkey PRIMARY KEY (id);

--
-- Name: exam_prep_questions exam_prep_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_prep_questions
    ADD CONSTRAINT exam_prep_questions_pkey PRIMARY KEY (id);

--
-- Name: exam_prep_sections exam_prep_sections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_prep_sections
    ADD CONSTRAINT exam_prep_sections_pkey PRIMARY KEY (id);

--
-- Name: exam_preps exam_preps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_preps
    ADD CONSTRAINT exam_preps_pkey PRIMARY KEY (id);

--
-- Name: exam_preps exam_preps_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_preps
    ADD CONSTRAINT exam_preps_slug_key UNIQUE (slug);

--
-- Name: faqs faqs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faqs
    ADD CONSTRAINT faqs_pkey PRIMARY KEY (id);

--
-- Name: google_connections google_connections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.google_connections
    ADD CONSTRAINT google_connections_pkey PRIMARY KEY (user_id);

--
-- Name: instructor_applications instructor_applications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_applications
    ADD CONSTRAINT instructor_applications_pkey PRIMARY KEY (id);

--
-- Name: instructor_earnings instructor_earnings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_earnings
    ADD CONSTRAINT instructor_earnings_pkey PRIMARY KEY (id);

--
-- Name: instructor_withdrawals instructor_withdrawals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_withdrawals
    ADD CONSTRAINT instructor_withdrawals_pkey PRIMARY KEY (id);

--
-- Name: learning_days learning_days_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_days
    ADD CONSTRAINT learning_days_pkey PRIMARY KEY (user_id, day);

--
-- Name: learning_path_courses learning_path_courses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_path_courses
    ADD CONSTRAINT learning_path_courses_pkey PRIMARY KEY (path_id, course_id);

--
-- Name: learning_paths learning_paths_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_paths
    ADD CONSTRAINT learning_paths_pkey PRIMARY KEY (id);

--
-- Name: learning_paths learning_paths_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_paths
    ADD CONSTRAINT learning_paths_slug_key UNIQUE (slug);

--
-- Name: legacy_id_map legacy_id_map_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.legacy_id_map
    ADD CONSTRAINT legacy_id_map_pkey PRIMARY KEY (entity_type, legacy_id);

--
-- Name: lesson_comments lesson_comments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_comments
    ADD CONSTRAINT lesson_comments_pkey PRIMARY KEY (id);

--
-- Name: lesson_notes lesson_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_notes
    ADD CONSTRAINT lesson_notes_pkey PRIMARY KEY (id);

--
-- Name: lesson_progresses lesson_progresses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_progresses
    ADD CONSTRAINT lesson_progresses_pkey PRIMARY KEY (id);

--
-- Name: lesson_questions lesson_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_questions
    ADD CONSTRAINT lesson_questions_pkey PRIMARY KEY (id);

--
-- Name: lessons lessons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lessons
    ADD CONSTRAINT lessons_pkey PRIMARY KEY (id);

--
-- Name: live_session_attendance live_session_attendance_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_session_attendance
    ADD CONSTRAINT live_session_attendance_pkey PRIMARY KEY (session_id, user_id);

--
-- Name: live_sessions live_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_sessions
    ADD CONSTRAINT live_sessions_pkey PRIMARY KEY (id);

--
-- Name: login_events login_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_events
    ADD CONSTRAINT login_events_pkey PRIMARY KEY (id);

--
-- Name: mentorship_program_courses mentorship_program_courses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_program_courses
    ADD CONSTRAINT mentorship_program_courses_pkey PRIMARY KEY (program_id, course_id);

--
-- Name: mentorship_programs mentorship_programs_course_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_programs
    ADD CONSTRAINT mentorship_programs_course_id_key UNIQUE (course_id);

--
-- Name: mentorship_programs mentorship_programs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_programs
    ADD CONSTRAINT mentorship_programs_pkey PRIMARY KEY (id);

--
-- Name: mentorship_programs mentorship_programs_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_programs
    ADD CONSTRAINT mentorship_programs_slug_key UNIQUE (slug);

--
-- Name: mentorship_registrations mentorship_registrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_registrations
    ADD CONSTRAINT mentorship_registrations_pkey PRIMARY KEY (id);

--
-- Name: mentorship_registrations mentorship_registrations_program_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_registrations
    ADD CONSTRAINT mentorship_registrations_program_id_user_id_key UNIQUE (program_id, user_id);

--
-- Name: mentorship_reminder_log mentorship_reminder_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_reminder_log
    ADD CONSTRAINT mentorship_reminder_log_pkey PRIMARY KEY (program_id, user_id, kind, ref);

--
-- Name: mentorship_unlocks mentorship_unlocks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_unlocks
    ADD CONSTRAINT mentorship_unlocks_pkey PRIMARY KEY (registration_id, course_id);

--
-- Name: message_log message_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_log
    ADD CONSTRAINT message_log_pkey PRIMARY KEY (id);

--
-- Name: migration_exceptions migration_exceptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.migration_exceptions
    ADD CONSTRAINT migration_exceptions_pkey PRIMARY KEY (id);

--
-- Name: notification_rules notification_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_rules
    ADD CONSTRAINT notification_rules_pkey PRIMARY KEY (kind);

--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);

--
-- Name: order_items order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);

--
-- Name: order_refunds order_refunds_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_refunds
    ADD CONSTRAINT order_refunds_pkey PRIMARY KEY (id);

--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);

--
-- Name: page_views page_views_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.page_views
    ADD CONSTRAINT page_views_pkey PRIMARY KEY (id);

--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);

--
-- Name: payout_settings payout_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payout_settings
    ADD CONSTRAINT payout_settings_pkey PRIMARY KEY (id);

--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);

--
-- Name: push_subscriptions push_subscriptions_endpoint_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint);

--
-- Name: push_subscriptions push_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id);

--
-- Name: quiz_attempt_answers quiz_attempt_answers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quiz_attempt_answers
    ADD CONSTRAINT quiz_attempt_answers_pkey PRIMARY KEY (id);

--
-- Name: quiz_attempts quiz_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quiz_attempts
    ADD CONSTRAINT quiz_attempts_pkey PRIMARY KEY (id);

--
-- Name: quiz_questions quiz_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quiz_questions
    ADD CONSTRAINT quiz_questions_pkey PRIMARY KEY (id);

--
-- Name: quizzes quizzes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quizzes
    ADD CONSTRAINT quizzes_pkey PRIMARY KEY (id);

--
-- Name: research_categories research_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.research_categories
    ADD CONSTRAINT research_categories_pkey PRIMARY KEY (id);

--
-- Name: research_paper_categories research_paper_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.research_paper_categories
    ADD CONSTRAINT research_paper_categories_pkey PRIMARY KEY (research_paper_id, category_id);

--
-- Name: research_papers research_papers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.research_papers
    ADD CONSTRAINT research_papers_pkey PRIMARY KEY (id);

--
-- Name: research_reviews research_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.research_reviews
    ADD CONSTRAINT research_reviews_pkey PRIMARY KEY (id);

--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (permission_id, role_id);

--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);

--
-- Name: sections sections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT sections_pkey PRIMARY KEY (id);

--
-- Name: sent_emails sent_emails_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sent_emails
    ADD CONSTRAINT sent_emails_pkey PRIMARY KEY (id);

--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);

--
-- Name: site_settings site_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_settings
    ADD CONSTRAINT site_settings_pkey PRIMARY KEY (id);

--
-- Name: streak_badges streak_badges_days_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.streak_badges
    ADD CONSTRAINT streak_badges_days_key UNIQUE (days);

--
-- Name: streak_badges streak_badges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.streak_badges
    ADD CONSTRAINT streak_badges_pkey PRIMARY KEY (id);

--
-- Name: study_plans study_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_plans
    ADD CONSTRAINT study_plans_pkey PRIMARY KEY (user_id, course_id);

--
-- Name: submissions submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.submissions
    ADD CONSTRAINT submissions_pkey PRIMARY KEY (id);

--
-- Name: training_providers training_providers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_providers
    ADD CONSTRAINT training_providers_pkey PRIMARY KEY (id);

--
-- Name: training_providers training_providers_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.training_providers
    ADD CONSTRAINT training_providers_slug_key UNIQUE (slug);

--
-- Name: uploaded_files uploaded_files_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.uploaded_files
    ADD CONSTRAINT uploaded_files_pkey PRIMARY KEY (id);

--
-- Name: user_badges user_badges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_pkey PRIMARY KEY (id);

--
-- Name: user_badges user_badges_user_badge_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_user_badge_uq UNIQUE (user_id, badge_id);

--
-- Name: user_legacy_roles user_legacy_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_legacy_roles
    ADD CONSTRAINT user_legacy_roles_pkey PRIMARY KEY (user_id, role_slug);

--
-- Name: user_passkeys user_passkeys_credential_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_passkeys
    ADD CONSTRAINT user_passkeys_credential_id_key UNIQUE (credential_id);

--
-- Name: user_passkeys user_passkeys_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_passkeys
    ADD CONSTRAINT user_passkeys_pkey PRIMARY KEY (id);

--
-- Name: user_presence user_presence_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_presence
    ADD CONSTRAINT user_presence_pkey PRIMARY KEY (user_id);

--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

--
-- Name: visit_sessions visit_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visit_sessions
    ADD CONSTRAINT visit_sessions_pkey PRIMARY KEY (id);

--
-- Name: wallet_transactions wallet_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wallet_transactions
    ADD CONSTRAINT wallet_transactions_pkey PRIMARY KEY (id);

--
-- Name: webauthn_challenges webauthn_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webauthn_challenges
    ADD CONSTRAINT webauthn_challenges_pkey PRIMARY KEY (id);

--
-- Name: wishlists wishlists_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wishlists
    ADD CONSTRAINT wishlists_pkey PRIMARY KEY (user_id, course_id);

--
-- Name: affiliate_commissions_aff_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX affiliate_commissions_aff_idx ON public.affiliate_commissions USING btree (affiliate_id, created_at);

--
-- Name: affiliate_commissions_withdrawal_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX affiliate_commissions_withdrawal_idx ON public.affiliate_commissions USING btree (withdrawal_id);

--
-- Name: affiliate_withdrawals_aff_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX affiliate_withdrawals_aff_idx ON public.affiliate_withdrawals USING btree (affiliate_id, created_at DESC);

--
-- Name: affiliate_withdrawals_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX affiliate_withdrawals_status_idx ON public.affiliate_withdrawals USING btree (status, created_at DESC);

--
-- Name: assignments_course_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX assignments_course_idx ON public.assignments USING btree (course_id);

--
-- Name: assignments_legacy_wp_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX assignments_legacy_wp_id_key ON public.assignments USING btree (legacy_wp_id);

--
-- Name: assignments_lesson_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX assignments_lesson_idx ON public.assignments USING btree (lesson_id);

--
-- Name: audit_logs_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_created_idx ON public.audit_logs USING btree (created_at DESC);

--
-- Name: audit_logs_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_user_idx ON public.audit_logs USING btree (user_id, created_at DESC) WHERE (user_id IS NOT NULL);

--
-- Name: backup_runs_started_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX backup_runs_started_idx ON public.backup_runs USING btree (started_at DESC);

--
-- Name: book_orders_coupon_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX book_orders_coupon_user_idx ON public.book_orders USING btree (coupon_id, user_id) WHERE (coupon_id IS NOT NULL);

--
-- Name: book_orders_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX book_orders_status_idx ON public.book_orders USING btree (status, created_at DESC);

--
-- Name: book_orders_user_book_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX book_orders_user_book_idx ON public.book_orders USING btree (user_id, book_id);

--
-- Name: book_reading_log_day_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX book_reading_log_day_idx ON public.book_reading_log USING btree (day);

--
-- Name: book_reviews_book_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX book_reviews_book_idx ON public.book_reviews USING btree (book_id, created_at DESC) WHERE (deleted_at IS NULL);

--
-- Name: book_reviews_one_per_user; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX book_reviews_one_per_user ON public.book_reviews USING btree (book_id, user_id) WHERE (deleted_at IS NULL);

--
-- Name: books_created_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX books_created_by_idx ON public.books USING btree (created_by);

--
-- Name: bundle_orders_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX bundle_orders_status_idx ON public.bundle_orders USING btree (status, created_at DESC);

--
-- Name: bundle_orders_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX bundle_orders_user_idx ON public.bundle_orders USING btree (user_id, bundle_id);

--
-- Name: campaigns_window_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX campaigns_window_idx ON public.campaigns USING btree (starts_at, ends_at) WHERE (deleted_at IS NULL);

--
-- Name: certificates_legacy_comment_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX certificates_legacy_comment_id_key ON public.certificates USING btree (legacy_comment_id);

--
-- Name: certificates_user_id_course_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX certificates_user_id_course_id_idx ON public.certificates USING btree (user_id, course_id);

--
-- Name: certificates_verification_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX certificates_verification_id_key ON public.certificates USING btree (verification_id);

--
-- Name: commission_rates_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX commission_rates_user_idx ON public.commission_rates USING btree (user_id, effective_from DESC);

--
-- Name: coupons_code_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX coupons_code_key ON public.coupons USING btree (code);

--
-- Name: coupons_legacy_wp_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX coupons_legacy_wp_id_key ON public.coupons USING btree (legacy_wp_id);

--
-- Name: course_announcements_course_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX course_announcements_course_idx ON public.course_announcements USING btree (course_id, created_at DESC);

--
-- Name: course_categories_legacy_term_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX course_categories_legacy_term_id_key ON public.course_categories USING btree (legacy_term_id);

--
-- Name: course_categories_slug_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX course_categories_slug_key ON public.course_categories USING btree (slug);

--
-- Name: course_category_links_category_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX course_category_links_category_id_idx ON public.course_category_links USING btree (category_id);

--
-- Name: course_discussion_course_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX course_discussion_course_created_idx ON public.course_discussion_messages USING btree (course_id, created_at DESC);

--
-- Name: course_pricing_course_id_is_active_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX course_pricing_course_id_is_active_idx ON public.course_pricing USING btree (course_id, is_active);

--
-- Name: course_resources_course_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX course_resources_course_idx ON public.course_resources USING btree (course_id, lesson_id);

--
-- Name: course_reviews_legacy_comment_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX course_reviews_legacy_comment_id_key ON public.course_reviews USING btree (legacy_comment_id);

--
-- Name: courses_instructor_id_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX courses_instructor_id_status_idx ON public.courses USING btree (instructor_id, status);

--
-- Name: courses_legacy_product_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX courses_legacy_product_id_idx ON public.courses USING btree (legacy_product_id);

--
-- Name: courses_legacy_wp_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX courses_legacy_wp_id_key ON public.courses USING btree (legacy_wp_id);

--
-- Name: courses_slug_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX courses_slug_key ON public.courses USING btree (slug);

--
-- Name: discussion_presence_course_seen_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX discussion_presence_course_seen_idx ON public.discussion_presence USING btree (course_id, last_seen_at DESC);

--
-- Name: email_codes_user_purpose_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX email_codes_user_purpose_created_idx ON public.email_codes USING btree (user_id, purpose, created_at DESC);

--
-- Name: email_log_kind_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX email_log_kind_created_idx ON public.email_log USING btree (kind, created_at DESC);

--
-- Name: email_log_user_kind_ref_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX email_log_user_kind_ref_uq ON public.email_log USING btree (user_id, kind, ref_key);

--
-- Name: enrollments_course_id_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX enrollments_course_id_status_idx ON public.enrollments USING btree (course_id, status);

--
-- Name: enrollments_legacy_order_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX enrollments_legacy_order_id_idx ON public.enrollments USING btree (legacy_order_id);

--
-- Name: enrollments_legacy_wp_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX enrollments_legacy_wp_id_key ON public.enrollments USING btree (legacy_wp_id);

--
-- Name: enrollments_user_id_course_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX enrollments_user_id_course_id_idx ON public.enrollments USING btree (user_id, course_id);

--
-- Name: exam_prep_attempts_submitted_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_prep_attempts_submitted_idx ON public.exam_prep_attempts USING btree (submitted_at) WHERE (submitted_at IS NOT NULL);

--
-- Name: exam_prep_attempts_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_prep_attempts_user_idx ON public.exam_prep_attempts USING btree (user_id, exam_id, started_at DESC);

--
-- Name: exam_prep_purchases_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_prep_purchases_user_idx ON public.exam_prep_purchases USING btree (user_id, exam_id);

--
-- Name: exam_prep_questions_exam_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_prep_questions_exam_idx ON public.exam_prep_questions USING btree (exam_id, sort_order) WHERE (deleted_at IS NULL);

--
-- Name: exam_prep_sections_exam_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_prep_sections_exam_idx ON public.exam_prep_sections USING btree (exam_id, sort_order) WHERE (deleted_at IS NULL);

--
-- Name: exam_preps_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_preps_status_idx ON public.exam_preps USING btree (status) WHERE (deleted_at IS NULL);

--
-- Name: instructor_applications_email_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX instructor_applications_email_idx ON public.instructor_applications USING btree (lower((email)::text));

--
-- Name: instructor_applications_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX instructor_applications_status_idx ON public.instructor_applications USING btree (status, created_at DESC);

--
-- Name: instructor_earnings_book_order_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX instructor_earnings_book_order_uq ON public.instructor_earnings USING btree (book_order_id) WHERE (book_order_id IS NOT NULL);

--
-- Name: instructor_earnings_legacy_earning_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX instructor_earnings_legacy_earning_id_key ON public.instructor_earnings USING btree (legacy_earning_id);

--
-- Name: instructor_earnings_order_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX instructor_earnings_order_id_idx ON public.instructor_earnings USING btree (order_id);

--
-- Name: instructor_earnings_payment_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX instructor_earnings_payment_uq ON public.instructor_earnings USING btree (payment_id) WHERE (payment_id IS NOT NULL);

--
-- Name: instructor_earnings_process_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX instructor_earnings_process_by_idx ON public.instructor_earnings USING btree (process_by);

--
-- Name: instructor_earnings_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX instructor_earnings_user_id_idx ON public.instructor_earnings USING btree (user_id);

--
-- Name: instructor_withdrawals_legacy_withdraw_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX instructor_withdrawals_legacy_withdraw_id_key ON public.instructor_withdrawals USING btree (legacy_withdraw_id);

--
-- Name: instructor_withdrawals_user_id_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX instructor_withdrawals_user_id_status_idx ON public.instructor_withdrawals USING btree (user_id, status);

--
-- Name: learning_days_day_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_days_day_idx ON public.learning_days USING btree (day);

--
-- Name: legacy_id_map_entity_uuid_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX legacy_id_map_entity_uuid_idx ON public.legacy_id_map USING btree (entity_uuid);

--
-- Name: lesson_comments_lesson_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lesson_comments_lesson_idx ON public.lesson_comments USING btree (lesson_id, created_at);

--
-- Name: lesson_notes_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lesson_notes_user_idx ON public.lesson_notes USING btree (user_id, course_id, created_at DESC);

--
-- Name: lesson_progresses_enrollment_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lesson_progresses_enrollment_id_idx ON public.lesson_progresses USING btree (enrollment_id);

--
-- Name: lesson_progresses_legacy_umeta_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX lesson_progresses_legacy_umeta_id_key ON public.lesson_progresses USING btree (legacy_umeta_id);

--
-- Name: lesson_progresses_user_completed_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lesson_progresses_user_completed_idx ON public.lesson_progresses USING btree (user_id, completed_at) WHERE ((completed = true) AND (deleted_at IS NULL));

--
-- Name: lesson_progresses_user_id_lesson_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX lesson_progresses_user_id_lesson_id_key ON public.lesson_progresses USING btree (user_id, lesson_id);

--
-- Name: lesson_questions_course_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lesson_questions_course_id_idx ON public.lesson_questions USING btree (course_id);

--
-- Name: lesson_questions_legacy_comment_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX lesson_questions_legacy_comment_id_key ON public.lesson_questions USING btree (legacy_comment_id);

--
-- Name: lessons_legacy_wp_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX lessons_legacy_wp_id_key ON public.lessons USING btree (legacy_wp_id);

--
-- Name: lessons_section_id_sort_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lessons_section_id_sort_order_idx ON public.lessons USING btree (section_id, sort_order);

--
-- Name: lessons_vdocipher_video_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lessons_vdocipher_video_id_idx ON public.lessons USING btree (vdocipher_video_id);

--
-- Name: live_sessions_course_start_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX live_sessions_course_start_idx ON public.live_sessions USING btree (course_id, starts_at);

--
-- Name: live_sessions_series_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX live_sessions_series_idx ON public.live_sessions USING btree (series_id) WHERE (series_id IS NOT NULL);

--
-- Name: login_events_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX login_events_created_idx ON public.login_events USING btree (created_at DESC);

--
-- Name: login_events_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX login_events_user_idx ON public.login_events USING btree (user_id, created_at DESC) WHERE (user_id IS NOT NULL);

--
-- Name: mentorship_program_courses_course; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX mentorship_program_courses_course ON public.mentorship_program_courses USING btree (course_id);

--
-- Name: mentorship_registrations_program_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX mentorship_registrations_program_status ON public.mentorship_registrations USING btree (program_id, status);

--
-- Name: message_log_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX message_log_created_idx ON public.message_log USING btree (created_at DESC);

--
-- Name: message_log_provider_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX message_log_provider_uq ON public.message_log USING btree (provider_id) WHERE (provider_id IS NOT NULL);

--
-- Name: message_log_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX message_log_user_idx ON public.message_log USING btree (user_id, created_at DESC);

--
-- Name: migration_exceptions_code_entity_type_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX migration_exceptions_code_entity_type_idx ON public.migration_exceptions USING btree (code, entity_type);

--
-- Name: migration_exceptions_code_entity_type_legacy_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX migration_exceptions_code_entity_type_legacy_id_key ON public.migration_exceptions USING btree (code, entity_type, legacy_id);

--
-- Name: order_items_course_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX order_items_course_id_idx ON public.order_items USING btree (course_id);

--
-- Name: order_items_legacy_item_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX order_items_legacy_item_id_key ON public.order_items USING btree (legacy_item_id);

--
-- Name: order_items_order_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX order_items_order_id_idx ON public.order_items USING btree (order_id);

--
-- Name: order_refunds_legacy_wp_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX order_refunds_legacy_wp_id_key ON public.order_refunds USING btree (legacy_wp_id);

--
-- Name: order_refunds_order_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX order_refunds_order_id_idx ON public.order_refunds USING btree (order_id);

--
-- Name: orders_legacy_wp_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX orders_legacy_wp_id_key ON public.orders USING btree (legacy_wp_id);

--
-- Name: orders_provider_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_provider_idx ON public.orders USING btree (provider);

--
-- Name: orders_user_id_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_user_id_status_idx ON public.orders USING btree (user_id, status);

--
-- Name: page_views_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX page_views_created_idx ON public.page_views USING btree (created_at DESC);

--
-- Name: payments_coupon_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payments_coupon_user_idx ON public.payments USING btree (coupon_id, user_id) WHERE (coupon_id IS NOT NULL);

--
-- Name: payments_idempotency_key_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX payments_idempotency_key_key ON public.payments USING btree (idempotency_key);

--
-- Name: payments_legacy_order_item_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX payments_legacy_order_item_id_key ON public.payments USING btree (legacy_order_item_id);

--
-- Name: payments_order_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payments_order_id_idx ON public.payments USING btree (order_id);

--
-- Name: payments_order_item_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX payments_order_item_id_key ON public.payments USING btree (order_item_id);

--
-- Name: payments_user_id_course_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payments_user_id_course_id_idx ON public.payments USING btree (user_id, course_id);

--
-- Name: permissions_key_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX permissions_key_key ON public.permissions USING btree (key);

--
-- Name: push_subscriptions_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions USING btree (user_id);

--
-- Name: quiz_attempt_answers_attempt_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX quiz_attempt_answers_attempt_id_idx ON public.quiz_attempt_answers USING btree (attempt_id);

--
-- Name: quiz_attempt_answers_legacy_answer_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX quiz_attempt_answers_legacy_answer_id_key ON public.quiz_attempt_answers USING btree (legacy_answer_id);

--
-- Name: quiz_attempts_legacy_attempt_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX quiz_attempts_legacy_attempt_id_key ON public.quiz_attempts USING btree (legacy_attempt_id);

--
-- Name: quiz_attempts_user_id_quiz_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX quiz_attempts_user_id_quiz_id_idx ON public.quiz_attempts USING btree (user_id, quiz_id);

--
-- Name: quiz_questions_legacy_question_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX quiz_questions_legacy_question_id_key ON public.quiz_questions USING btree (legacy_question_id);

--
-- Name: quiz_questions_quiz_id_sort_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX quiz_questions_quiz_id_sort_order_idx ON public.quiz_questions USING btree (quiz_id, sort_order);

--
-- Name: quizzes_course_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX quizzes_course_id_idx ON public.quizzes USING btree (course_id);

--
-- Name: quizzes_legacy_wp_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX quizzes_legacy_wp_id_key ON public.quizzes USING btree (legacy_wp_id);

--
-- Name: quizzes_lesson_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX quizzes_lesson_idx ON public.quizzes USING btree (lesson_id);

--
-- Name: research_categories_slug_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX research_categories_slug_key ON public.research_categories USING btree (slug);

--
-- Name: roles_slug_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX roles_slug_key ON public.roles USING btree (slug);

--
-- Name: sections_course_id_sort_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sections_course_id_sort_order_idx ON public.sections USING btree (course_id, sort_order);

--
-- Name: sections_legacy_wp_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX sections_legacy_wp_id_key ON public.sections USING btree (legacy_wp_id);

--
-- Name: sent_emails_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sent_emails_created_idx ON public.sent_emails USING btree (created_at DESC);

--
-- Name: sessions_jti_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX sessions_jti_key ON public.sessions USING btree (jti);

--
-- Name: site_settings_key_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX site_settings_key_key ON public.site_settings USING btree (key);

--
-- Name: submissions_assignment_id_student_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX submissions_assignment_id_student_id_idx ON public.submissions USING btree (assignment_id, student_id);

--
-- Name: submissions_legacy_comment_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX submissions_legacy_comment_id_key ON public.submissions USING btree (legacy_comment_id);

--
-- Name: uploaded_files_storage_key_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uploaded_files_storage_key_key ON public.uploaded_files USING btree (storage_key);

--
-- Name: user_badges_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_badges_user_idx ON public.user_badges USING btree (user_id, earned_at DESC);

--
-- Name: user_passkeys_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_passkeys_user_idx ON public.user_passkeys USING btree (user_id);

--
-- Name: user_presence_seen_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_presence_seen_idx ON public.user_presence USING btree (last_seen_at DESC);

--
-- Name: users_email_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);

--
-- Name: users_legacy_wp_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_legacy_wp_id_key ON public.users USING btree (legacy_wp_id);

--
-- Name: users_password_scheme_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_password_scheme_idx ON public.users USING btree (password_scheme);

--
-- Name: users_username_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_username_key ON public.users USING btree (username);

--
-- Name: visit_sessions_started_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX visit_sessions_started_idx ON public.visit_sessions USING btree (started_at DESC);

--
-- Name: visit_sessions_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX visit_sessions_user_idx ON public.visit_sessions USING btree (user_id, started_at DESC) WHERE (user_id IS NOT NULL);

--
-- Name: visit_sessions_visitor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX visit_sessions_visitor_idx ON public.visit_sessions USING btree (visitor_id);

--
-- Name: wallet_transactions_refund_once; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX wallet_transactions_refund_once ON public.wallet_transactions USING btree (payment_id) WHERE ((kind)::text = 'refund'::text);

--
-- Name: wallet_transactions_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX wallet_transactions_user_idx ON public.wallet_transactions USING btree (user_id, created_at DESC);

--
-- Name: affiliate_withdrawals affiliate_withdrawals_affiliate_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_withdrawals
    ADD CONSTRAINT affiliate_withdrawals_affiliate_id_fkey FOREIGN KEY (affiliate_id) REFERENCES public.affiliates(id);

--
-- Name: affiliate_withdrawals affiliate_withdrawals_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.affiliate_withdrawals
    ADD CONSTRAINT affiliate_withdrawals_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

--
-- Name: assignments assignments_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assignments
    ADD CONSTRAINT assignments_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: assignments assignments_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assignments
    ADD CONSTRAINT assignments_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id);

--
-- Name: assignments assignments_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.assignments
    ADD CONSTRAINT assignments_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id);

--
-- Name: audit_logs audit_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: book_orders book_orders_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_orders
    ADD CONSTRAINT book_orders_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id);

--
-- Name: book_orders book_orders_coupon_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_orders
    ADD CONSTRAINT book_orders_coupon_id_fkey FOREIGN KEY (coupon_id) REFERENCES public.coupons(id);

--
-- Name: book_orders book_orders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_orders
    ADD CONSTRAINT book_orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

--
-- Name: book_progress book_progress_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_progress
    ADD CONSTRAINT book_progress_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id);

--
-- Name: book_progress book_progress_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_progress
    ADD CONSTRAINT book_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

--
-- Name: book_reading_log book_reading_log_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_reading_log
    ADD CONSTRAINT book_reading_log_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id) ON DELETE CASCADE;

--
-- Name: book_reading_log book_reading_log_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_reading_log
    ADD CONSTRAINT book_reading_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: book_reviews book_reviews_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_reviews
    ADD CONSTRAINT book_reviews_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id);

--
-- Name: book_reviews book_reviews_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_reviews
    ADD CONSTRAINT book_reviews_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

--
-- Name: books books_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.books
    ADD CONSTRAINT books_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: books books_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.books
    ADD CONSTRAINT books_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);

--
-- Name: bundle_courses bundle_courses_bundle_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bundle_courses
    ADD CONSTRAINT bundle_courses_bundle_id_fkey FOREIGN KEY (bundle_id) REFERENCES public.bundles(id) ON DELETE CASCADE;

--
-- Name: bundle_courses bundle_courses_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bundle_courses
    ADD CONSTRAINT bundle_courses_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: bundle_orders bundle_orders_bundle_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bundle_orders
    ADD CONSTRAINT bundle_orders_bundle_id_fkey FOREIGN KEY (bundle_id) REFERENCES public.bundles(id);

--
-- Name: bundle_orders bundle_orders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bundle_orders
    ADD CONSTRAINT bundle_orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

--
-- Name: bundles bundles_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bundles
    ADD CONSTRAINT bundles_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);

--
-- Name: certificate_templates certificate_templates_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificate_templates
    ADD CONSTRAINT certificate_templates_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);

--
-- Name: certificates certificates_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates
    ADD CONSTRAINT certificates_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: certificates certificates_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates
    ADD CONSTRAINT certificates_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: commission_rates commission_rates_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.commission_rates
    ADD CONSTRAINT commission_rates_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: course_announcements course_announcements_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_announcements
    ADD CONSTRAINT course_announcements_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id);

--
-- Name: course_announcements course_announcements_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_announcements
    ADD CONSTRAINT course_announcements_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: course_categories course_categories_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_categories
    ADD CONSTRAINT course_categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.course_categories(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: course_category_links course_category_links_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_category_links
    ADD CONSTRAINT course_category_links_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.course_categories(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: course_category_links course_category_links_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_category_links
    ADD CONSTRAINT course_category_links_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: course_discussion_messages course_discussion_messages_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_discussion_messages
    ADD CONSTRAINT course_discussion_messages_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: course_discussion_messages course_discussion_messages_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_discussion_messages
    ADD CONSTRAINT course_discussion_messages_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.course_discussion_messages(id);

--
-- Name: course_discussion_messages course_discussion_messages_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_discussion_messages
    ADD CONSTRAINT course_discussion_messages_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: course_prerequisites course_prerequisites_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_prerequisites
    ADD CONSTRAINT course_prerequisites_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: course_prerequisites course_prerequisites_required_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_prerequisites
    ADD CONSTRAINT course_prerequisites_required_course_id_fkey FOREIGN KEY (required_course_id) REFERENCES public.courses(id);

--
-- Name: course_pricing course_pricing_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_pricing
    ADD CONSTRAINT course_pricing_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: course_resources course_resources_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_resources
    ADD CONSTRAINT course_resources_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: course_resources course_resources_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_resources
    ADD CONSTRAINT course_resources_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);

--
-- Name: course_resources course_resources_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_resources
    ADD CONSTRAINT course_resources_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id);

--
-- Name: course_reviews course_reviews_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_reviews
    ADD CONSTRAINT course_reviews_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: course_reviews course_reviews_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_reviews
    ADD CONSTRAINT course_reviews_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: courses courses_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.course_categories(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: courses courses_certificate_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_certificate_template_id_fkey FOREIGN KEY (certificate_template_id) REFERENCES public.certificate_templates(id);

--
-- Name: courses courses_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: courses courses_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id);

--
-- Name: discussion_presence discussion_presence_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discussion_presence
    ADD CONSTRAINT discussion_presence_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: discussion_presence discussion_presence_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discussion_presence
    ADD CONSTRAINT discussion_presence_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: email_codes email_codes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_codes
    ADD CONSTRAINT email_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: email_log email_log_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.email_log
    ADD CONSTRAINT email_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: enrollments enrollments_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: enrollments enrollments_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: enrollments enrollments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: exam_prep_attempts exam_prep_attempts_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_prep_attempts
    ADD CONSTRAINT exam_prep_attempts_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exam_preps(id) ON DELETE CASCADE;

--
-- Name: exam_prep_attempts exam_prep_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_prep_attempts
    ADD CONSTRAINT exam_prep_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: exam_prep_purchases exam_prep_purchases_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_prep_purchases
    ADD CONSTRAINT exam_prep_purchases_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exam_preps(id) ON DELETE CASCADE;

--
-- Name: exam_prep_purchases exam_prep_purchases_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_prep_purchases
    ADD CONSTRAINT exam_prep_purchases_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: exam_prep_questions exam_prep_questions_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_prep_questions
    ADD CONSTRAINT exam_prep_questions_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exam_preps(id) ON DELETE CASCADE;

--
-- Name: exam_prep_questions exam_prep_questions_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_prep_questions
    ADD CONSTRAINT exam_prep_questions_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.exam_prep_sections(id) ON DELETE SET NULL;

--
-- Name: exam_prep_sections exam_prep_sections_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_prep_sections
    ADD CONSTRAINT exam_prep_sections_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exam_preps(id) ON DELETE CASCADE;

--
-- Name: exam_preps exam_preps_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_preps
    ADD CONSTRAINT exam_preps_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id) ON DELETE SET NULL;

--
-- Name: exam_preps exam_preps_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_preps
    ADD CONSTRAINT exam_preps_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE SET NULL;

--
-- Name: exam_preps exam_preps_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_preps
    ADD CONSTRAINT exam_preps_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.users(id);

--
-- Name: google_connections google_connections_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.google_connections
    ADD CONSTRAINT google_connections_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: instructor_applications instructor_applications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_applications
    ADD CONSTRAINT instructor_applications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;

--
-- Name: instructor_earnings instructor_earnings_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_earnings
    ADD CONSTRAINT instructor_earnings_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: instructor_earnings instructor_earnings_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_earnings
    ADD CONSTRAINT instructor_earnings_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: instructor_earnings instructor_earnings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_earnings
    ADD CONSTRAINT instructor_earnings_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: instructor_withdrawals instructor_withdrawals_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_withdrawals
    ADD CONSTRAINT instructor_withdrawals_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: learning_days learning_days_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_days
    ADD CONSTRAINT learning_days_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: learning_path_courses learning_path_courses_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_path_courses
    ADD CONSTRAINT learning_path_courses_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: learning_path_courses learning_path_courses_path_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_path_courses
    ADD CONSTRAINT learning_path_courses_path_id_fkey FOREIGN KEY (path_id) REFERENCES public.learning_paths(id) ON DELETE CASCADE;

--
-- Name: learning_paths learning_paths_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_paths
    ADD CONSTRAINT learning_paths_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);

--
-- Name: lesson_notes lesson_notes_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_notes
    ADD CONSTRAINT lesson_notes_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: lesson_notes lesson_notes_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_notes
    ADD CONSTRAINT lesson_notes_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id);

--
-- Name: lesson_notes lesson_notes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_notes
    ADD CONSTRAINT lesson_notes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

--
-- Name: lesson_progresses lesson_progresses_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_progresses
    ADD CONSTRAINT lesson_progresses_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: lesson_progresses lesson_progresses_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_progresses
    ADD CONSTRAINT lesson_progresses_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: lesson_progresses lesson_progresses_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_progresses
    ADD CONSTRAINT lesson_progresses_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: lesson_questions lesson_questions_answerer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_questions
    ADD CONSTRAINT lesson_questions_answerer_id_fkey FOREIGN KEY (answerer_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: lesson_questions lesson_questions_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_questions
    ADD CONSTRAINT lesson_questions_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: lesson_questions lesson_questions_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_questions
    ADD CONSTRAINT lesson_questions_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: lesson_questions lesson_questions_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lesson_questions
    ADD CONSTRAINT lesson_questions_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: lessons lessons_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lessons
    ADD CONSTRAINT lessons_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: live_session_attendance live_session_attendance_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_session_attendance
    ADD CONSTRAINT live_session_attendance_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.live_sessions(id) ON DELETE CASCADE;

--
-- Name: live_session_attendance live_session_attendance_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_session_attendance
    ADD CONSTRAINT live_session_attendance_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: live_sessions live_sessions_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_sessions
    ADD CONSTRAINT live_sessions_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: live_sessions live_sessions_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.live_sessions
    ADD CONSTRAINT live_sessions_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.users(id);

--
-- Name: mentorship_program_courses mentorship_program_courses_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_program_courses
    ADD CONSTRAINT mentorship_program_courses_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: mentorship_program_courses mentorship_program_courses_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_program_courses
    ADD CONSTRAINT mentorship_program_courses_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.mentorship_programs(id) ON DELETE CASCADE;

--
-- Name: mentorship_programs mentorship_programs_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_programs
    ADD CONSTRAINT mentorship_programs_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: mentorship_registrations mentorship_registrations_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_registrations
    ADD CONSTRAINT mentorship_registrations_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.mentorship_programs(id);

--
-- Name: mentorship_registrations mentorship_registrations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_registrations
    ADD CONSTRAINT mentorship_registrations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

--
-- Name: mentorship_unlocks mentorship_unlocks_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_unlocks
    ADD CONSTRAINT mentorship_unlocks_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);

--
-- Name: mentorship_unlocks mentorship_unlocks_registration_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mentorship_unlocks
    ADD CONSTRAINT mentorship_unlocks_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES public.mentorship_registrations(id) ON DELETE CASCADE;

--
-- Name: message_log message_log_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.message_log
    ADD CONSTRAINT message_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: order_items order_items_coupon_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_coupon_id_fkey FOREIGN KEY (coupon_id) REFERENCES public.coupons(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: order_items order_items_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: order_items order_items_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: order_refunds order_refunds_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_refunds
    ADD CONSTRAINT order_refunds_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: orders orders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: payments payments_coupon_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_coupon_id_fkey FOREIGN KEY (coupon_id) REFERENCES public.coupons(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: payments payments_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: payments payments_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: payments payments_order_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_order_item_id_fkey FOREIGN KEY (order_item_id) REFERENCES public.order_items(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: payments payments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: quiz_attempt_answers quiz_attempt_answers_attempt_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quiz_attempt_answers
    ADD CONSTRAINT quiz_attempt_answers_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES public.quiz_attempts(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: quiz_attempt_answers quiz_attempt_answers_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quiz_attempt_answers
    ADD CONSTRAINT quiz_attempt_answers_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.quiz_questions(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: quiz_attempts quiz_attempts_quiz_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quiz_attempts
    ADD CONSTRAINT quiz_attempts_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES public.quizzes(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: quiz_attempts quiz_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quiz_attempts
    ADD CONSTRAINT quiz_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: quiz_questions quiz_questions_quiz_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quiz_questions
    ADD CONSTRAINT quiz_questions_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES public.quizzes(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: quiz_questions quiz_questions_reference_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quiz_questions
    ADD CONSTRAINT quiz_questions_reference_book_id_fkey FOREIGN KEY (reference_book_id) REFERENCES public.books(id) ON DELETE SET NULL;

--
-- Name: quizzes quizzes_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quizzes
    ADD CONSTRAINT quizzes_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: quizzes quizzes_lesson_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quizzes
    ADD CONSTRAINT quizzes_lesson_id_fkey FOREIGN KEY (lesson_id) REFERENCES public.lessons(id);

--
-- Name: quizzes quizzes_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quizzes
    ADD CONSTRAINT quizzes_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: research_paper_categories research_paper_categories_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.research_paper_categories
    ADD CONSTRAINT research_paper_categories_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.research_categories(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: research_paper_categories research_paper_categories_research_paper_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.research_paper_categories
    ADD CONSTRAINT research_paper_categories_research_paper_id_fkey FOREIGN KEY (research_paper_id) REFERENCES public.research_papers(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: research_papers research_papers_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.research_papers
    ADD CONSTRAINT research_papers_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: research_reviews research_reviews_paper_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.research_reviews
    ADD CONSTRAINT research_reviews_paper_id_fkey FOREIGN KEY (paper_id) REFERENCES public.research_papers(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: research_reviews research_reviews_reviewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.research_reviews
    ADD CONSTRAINT research_reviews_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: role_permissions role_permissions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.permissions(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: role_permissions role_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: sections sections_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT sections_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: sessions sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: streak_badges streak_badges_gift_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.streak_badges
    ADD CONSTRAINT streak_badges_gift_course_id_fkey FOREIGN KEY (gift_course_id) REFERENCES public.courses(id);

--
-- Name: study_plans study_plans_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_plans
    ADD CONSTRAINT study_plans_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;

--
-- Name: study_plans study_plans_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_plans
    ADD CONSTRAINT study_plans_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: submissions submissions_assignment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.submissions
    ADD CONSTRAINT submissions_assignment_id_fkey FOREIGN KEY (assignment_id) REFERENCES public.assignments(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: submissions submissions_graded_by_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.submissions
    ADD CONSTRAINT submissions_graded_by_id_fkey FOREIGN KEY (graded_by_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: submissions submissions_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.submissions
    ADD CONSTRAINT submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: uploaded_files uploaded_files_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.uploaded_files
    ADD CONSTRAINT uploaded_files_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: user_badges user_badges_badge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_badge_id_fkey FOREIGN KEY (badge_id) REFERENCES public.streak_badges(id);

--
-- Name: user_badges user_badges_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);

--
-- Name: user_legacy_roles user_legacy_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_legacy_roles
    ADD CONSTRAINT user_legacy_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: user_passkeys user_passkeys_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_passkeys
    ADD CONSTRAINT user_passkeys_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: user_presence user_presence_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_presence
    ADD CONSTRAINT user_presence_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: users users_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON UPDATE CASCADE ON DELETE RESTRICT;

--
-- Name: wallet_transactions wallet_transactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wallet_transactions
    ADD CONSTRAINT wallet_transactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

--
-- Name: webauthn_challenges webauthn_challenges_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.webauthn_challenges
    ADD CONSTRAINT webauthn_challenges_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
