-- B3: access tokens carry the account's token_version as `tv`. A role, active or password change and a
-- delete increase it, so access tokens issued before stop working on the next request.
ALTER TABLE public.users ADD COLUMN token_version integer NOT NULL DEFAULT 0;
