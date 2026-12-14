#!/usr/bin/env bash
# K4 — local test of .github/scripts/nightly-backup.sh. Needs Docker; touches no real database.
#   bash .github/scripts/nightly-backup.test.sh
# Starts a fake "live" PostgreSQL 18, a restore PostgreSQL 18 and a runner container, then runs the script's
# stages in the same order as .github/workflows/nightly-backup.yml and checks the backup_runs row, the
# encrypted file and the log. `gh` is replaced by a stand-in that answers the repository's visibility.
set -uo pipefail
# Git Bash on Windows: keep container paths as they are
export MSYS_NO_PATHCONV=1

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
IMAGE=postgres:18
NET=k4-backup-test
LIVE=k4-live
RESTORE=k4-restore
RUNNER=k4-runner
PASS="correct horse battery staple 2026 laambad"
LIVE_URL="postgresql://app:Sup3r-Secret-Pw@$LIVE:5432/laambad"
LOGS="${TMPDIR:-/tmp}"

failures=0
ok()   { echo "  ok   - $1"; }
bad()  { echo "  FAIL - $1"; failures=$((failures + 1)); }
check() { if eval "$2"; then ok "$1"; else bad "$1"; fi; }

cleanup() { docker rm -f "$LIVE" "$RESTORE" "$RUNNER" >/dev/null 2>&1; docker network rm "$NET" >/dev/null 2>&1; }
trap cleanup EXIT
cleanup

docker network create "$NET" >/dev/null
docker run -d --name "$LIVE" --network "$NET" -e POSTGRES_USER=app -e POSTGRES_PASSWORD=Sup3r-Secret-Pw -e POSTGRES_DB=laambad "$IMAGE" >/dev/null
docker run -d --name "$RESTORE" --network "$NET" -e POSTGRES_USER=restore -e POSTGRES_PASSWORD=restore -e POSTGRES_DB=restore "$IMAGE" >/dev/null
docker run -d --name "$RUNNER" --network "$NET" --entrypoint sleep "$IMAGE" infinity >/dev/null
wait_ready() { for _ in $(seq 60); do docker exec "$1" psql -U "$2" -d "$3" -c 'select 1' >/dev/null 2>&1 && return 0; sleep 1; done; echo "$1 did not start"; exit 1; }
wait_ready "$LIVE" app laambad
wait_ready "$RESTORE" restore restore

live_sql() { docker exec -i "$LIVE" psql -X -q -At -v ON_ERROR_STOP=1 -U app -d laambad "$@"; }

# the live schema: the six checked tables with some rows, plus backup_runs as A21 + A23 create it
live_sql >/dev/null <<'SQL'
create table users (id serial primary key, email text);
create table courses (id serial primary key);
create table enrollments (id serial primary key);
create table payments (id serial primary key);
create table lesson_progresses (id serial primary key);
create table certificates (id serial primary key);
create table other_stuff (id serial primary key);
insert into users (email) select 'u' || g || '@example.com' from generate_series(1, 25) g;
insert into courses select from generate_series(1, 4);
insert into enrollments select from generate_series(1, 40);
insert into payments select from generate_series(1, 12);
insert into lesson_progresses select from generate_series(1, 300);
insert into certificates select from generate_series(1, 3);
CREATE TABLE IF NOT EXISTS backup_runs (
  id           uuid          PRIMARY KEY,
  started_at   timestamptz   NOT NULL DEFAULT now(),
  finished_at  timestamptz   NULL,
  status       varchar(16)   NOT NULL DEFAULT 'running',
  size_bytes   bigint        NULL,
  tables       integer       NULL,
  restore_ok   boolean       NULL,
  restore_note text          NULL,
  artifact     varchar(255)  NULL,
  run_url      varchar(500)  NULL
);
ALTER TABLE backup_runs ADD COLUMN IF NOT EXISTS trigger varchar(16) NOT NULL DEFAULT 'scheduled';
ALTER TABLE backup_runs ADD COLUMN IF NOT EXISTS note text NULL;
ALTER TABLE backup_runs ADD COLUMN IF NOT EXISTS requested_by varchar(255) NULL;
SQL

src="$HERE/nightly-backup.sh"; command -v cygpath >/dev/null && src=$(cygpath -w "$src")
docker cp "$src" "$RUNNER:/nightly-backup.sh" >/dev/null
# the GitHub runner has jq; the postgres image does not
docker exec "$RUNNER" sh -c 'apt-get update -qq && apt-get install -y -qq jq' >/dev/null 2>&1 || { echo "could not install jq in the runner"; exit 1; }
docker exec "$RUNNER" sh -c 'mkdir -p /stub && printf "#!/bin/sh\n[ \"\$FAKE_GH_FAIL\" = 1 ] && exit 1\necho \"\$FAKE_PRIVATE\"\n" > /stub/gh && chmod +x /stub/gh'

# run_workflow <name> [VAR=value ...] — the workflow's steps in order: a failed step skips the rest, finish always runs.
# Each run gets a fresh, empty restore database (the workflow gets a fresh service container).
run_workflow() {
  local name=$1; shift
  docker exec "$RESTORE" sh -c 'dropdb -U restore --if-exists restore_t; createdb -U restore restore_t' >/dev/null 2>&1
  [[ -n ${PREPARE_RESTORE:-} ]] && docker exec -i "$RESTORE" psql -q -U restore -d restore_t <<< "$PREPARE_RESTORE" >/dev/null
  docker exec "${@/#/-e}" \
    -e PATH="/stub:/usr/lib/postgresql/18/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" \
    "$RUNNER" bash -c '
      export BACKUP_WORK=/work/'"$name"' GITHUB_OUTPUT=/work/'"$name"'.out
      rm -rf "$BACKUP_WORK" "$GITHUB_OUTPUT"; mkdir -p /work
      status=success
      for stage in prepare check-private start dump encrypt restore-test upload; do
        if [ "$stage" = upload ]; then
          # stands in for actions/upload-artifact: the file named by the prepare step must exist
          name=$(sed -n "s/^artifact=//p" "$GITHUB_OUTPUT")
          [ -f "$BACKUP_WORK/out/$name.dump.gpg" ] || { status=failure; break; }
          continue
        fi
        bash /nightly-backup.sh "$stage" || { status=failure; break; }
      done
      JOB_STATUS=$status bash /nightly-backup.sh finish
    ' > "$LOGS/k4-$name.log" 2>&1
  echo $? > "$LOGS/k4-$name.rc"
}
rc() { cat "$LOGS/k4-$1.rc"; }

common=(
  "BACKUP_DATABASE_URL=$LIVE_URL"
  "BACKUP_PASSPHRASE=$PASS"
  "RESTORE_DATABASE_URL=postgresql://restore:restore@$RESTORE:5432/restore_t"
  "GITHUB_REPOSITORY=laambad/test"
  "GITHUB_RUN_URL=https://github.com/laambad/test/actions/runs/1"
  "FAKE_PRIVATE=true"
)

row() { live_sql -F '|' -c "select $1 from backup_runs order by started_at desc limit 1"; }

echo "1. scheduled run, everything works"
live_sql -c 'delete from backup_runs'
run_workflow scheduled "${common[@]}" TRIGGER=scheduled
check "workflow exits 0" '[[ $(rc scheduled) == 0 ]]'
check "row status ok" '[[ $(row status) == ok ]]'
check "restore_ok true" '[[ $(row restore_ok) == t ]]'
check "trigger scheduled, no note, no requester" '[[ $(row "trigger || coalesce(note, '"'-'"') || coalesce(requested_by, '"'-'"')") == "scheduled--" ]]'
check "finished_at, size and table count set" '[[ $(row "finished_at is not null and size_bytes > 0 and tables = 8") == t ]]'
check "artifact name laambad-db-YYYYMMDD-HHMM" '[[ $(row artifact) =~ ^laambad-db-[0-9]{8}-[0-9]{4}$ ]]'
check "run_url kept" '[[ $(row run_url) == https://github.com/laambad/test/actions/runs/1 ]]'
check "restore note names the row counts" '[[ $(row restore_note) == *"users 25"* && $(row restore_note) == *"lesson_progresses 300"* ]]'
# shellcheck disable=SC2034 # used inside the check below
art=$(row artifact)
check "encrypted file decrypts with the passphrase to a dump that lists the users table" \
  'docker exec "$RUNNER" bash -c "export GNUPGHOME=\$(mktemp -d); gpg --batch -q --pinentry-mode loopback --passphrase-fd 3 -d /work/scheduled/out/$art.dump.gpg 3<<<\"$PASS\" | pg_restore -l | grep -q \"TABLE public users\""'
check "no plaintext dump left on the runner" '! docker exec "$RUNNER" sh -c "ls /work/scheduled/*.dump" >/dev/null 2>&1'
check "log shows no passphrase, password or connection string" '! grep -q -e "$PASS" -e "Sup3r-Secret-Pw" -e "$LIVE_URL" "$LOGS/k4-scheduled.log"'

echo "2. manual run from Back up now: reason and requester kept as given, requester not in the log"
live_sql -c 'delete from backup_runs'
REASON="before fixing payments; it's O'Brien's '); drop table users; --"
run_workflow manual "${common[@]}" TRIGGER=manual "REASON=$REASON" REQUESTED_BY=admin.person@example.org
check "workflow exits 0" '[[ $(rc manual) == 0 ]]'
check "row status ok, trigger manual" '[[ $(row "status || trigger") == okmanual ]]'
check "note is the reason, exactly" '[[ $(row note) == "$REASON" ]]'
check "requested_by is the e-mail" '[[ $(row requested_by) == admin.person@example.org ]]'
check "users table still there" '[[ $(live_sql -c "select count(*) from users") == 25 ]]'
check "log does not show the requester or secrets" '! grep -q -e admin.person@example.org -e "$PASS" -e Sup3r-Secret-Pw "$LOGS/k4-manual.log"'

echo "2b. in Actions, prepare masks the requester read from the event file (no step gets it in its env before that)"
docker exec "$RUNNER" sh -c 'echo "{\"inputs\":{\"reason\":\"x\",\"requested_by\":\"admin.person@example.org\"}}" > /work/event.json'
docker exec -e BACKUP_WORK=/work/mask -e GITHUB_ACTIONS=true -e GITHUB_EVENT_PATH=/work/event.json -e "BACKUP_DATABASE_URL=$LIVE_URL" \
  "$RUNNER" bash /nightly-backup.sh prepare > "$LOGS/k4-mask.log" 2>&1
check "the e-mail is masked" 'grep -qx "::add-mask::admin.person@example.org" "$LOGS/k4-mask.log"'
check "the connection string's password is masked" 'grep -qx "::add-mask::Sup3r-Secret-Pw" "$LOGS/k4-mask.log"'

no_dump() { ! docker exec "$RUNNER" sh -c "ls /work/$1/*.dump /work/$1/out/*" >/dev/null 2>&1 && ! grep -q '^dump:' "$LOGS/k4-$1.log"; }

echo "3. repository is not private: fails before any dump, the row says why"
live_sql -c 'delete from backup_runs'
run_workflow public "${common[@]}" TRIGGER=scheduled FAKE_PRIVATE=false
check "workflow fails" '[[ $(rc public) != 0 ]]'
check "row failed, reason names privacy" '[[ $(row status) == failed && $(row restore_note) == *"not private"* ]]'
check "restore_ok and artifact empty" '[[ $(row "restore_ok is null and artifact is null") == t ]]'
check "nothing was dumped" 'no_dump public'

echo "4. visibility cannot be read: fails closed, before any dump"
live_sql -c 'delete from backup_runs'
run_workflow ghdown "${common[@]}" TRIGGER=scheduled FAKE_GH_FAIL=1
check "workflow fails" '[[ $(rc ghdown) != 0 ]]'
check "row failed" '[[ $(row status) == failed && $(row restore_note) == *"could not read whether the repository is private"* ]]'
check "nothing was dumped" 'no_dump ghdown'

echo "5. restore test fails: row failed with restore_ok false and the reason; no artifact"
live_sql -c 'delete from backup_runs'
PREPARE_RESTORE='create table users (x int);' run_workflow badrestore "${common[@]}" TRIGGER=scheduled
check "workflow fails" '[[ $(rc badrestore) != 0 ]]'
check "row failed, restore_ok false" '[[ $(row "status || restore_ok") == failedfalse ]]'
check "reason names the restore test" '[[ $(row restore_note) == "Failed: restore test: pg_restore reported"* ]]'
check "artifact not recorded" '[[ $(row "artifact is null") == t ]]'
check "no plaintext dump left on the runner" '! docker exec "$RUNNER" sh -c "ls /work/badrestore/*.dump" >/dev/null 2>&1'

echo "6. passphrase too short: fails, nothing uploaded"
live_sql -c 'delete from backup_runs'
run_workflow shortpass "${common[@]}" TRIGGER=scheduled BACKUP_PASSPHRASE=short
check "workflow fails" '[[ $(rc shortpass) != 0 ]]'
check "row failed with the reason" '[[ $(row status) == failed && $(row restore_note) == *"BACKUP_PASSPHRASE is missing or shorter than 24"* ]]'
check "no encrypted file, no plaintext left" '! docker exec "$RUNNER" sh -c "ls /work/shortpass/*.dump /work/shortpass/out/*" >/dev/null 2>&1'

echo "7. restored row counts differ from live: restore test fails and names the table"
live_sql -c 'delete from backup_runs'
# an event trigger in the restore database adds one user as soon as pg_restore creates the table
PREPARE_RESTORE=$(cat <<'SQL'
create function add_user() returns event_trigger language plpgsql as $$
begin
  if exists (select from pg_event_trigger_ddl_commands() where object_identity = 'public.users') then
    insert into public.users (id) values (-1);
  end if;
end $$;
create event trigger add_user on ddl_command_end when tag in ('CREATE TABLE') execute function add_user();
SQL
) run_workflow counts "${common[@]}" TRIGGER=scheduled
check "workflow fails" '[[ $(rc counts) != 0 ]]'
check "row failed, restore_ok false" '[[ $(row "status || restore_ok") == failedfalse ]]'
check "reason names users and both counts" '[[ $(row restore_note) == "Failed: restore test: row counts differ: users restored 26, live 25" ]]'

echo "8. BACKUP_DATABASE_URL points at a database without backup_runs (e.g. an old Neon branch)"
# shellcheck disable=SC2034 # used inside the checks below
NO_TABLE="the database BACKUP_DATABASE_URL points to has no backup_runs table"
live_sql -c "create database old_app" >/dev/null
docker exec -i "$LIVE" psql -X -q -U app -d old_app -c "create table users (id serial primary key)" >/dev/null
old=(BACKUP_DATABASE_URL="${LIVE_URL%/*}/old_app" "${common[@]:1}")
run_workflow notable "${old[@]}" TRIGGER=scheduled
check "workflow fails" '[[ $(rc notable) != 0 ]]'
check "the log says plainly that the table is missing" 'grep -q "$NO_TABLE" "$LOGS/k4-notable.log"'
check "no raw psql error about the relation" '! grep -q "relation \"backup_runs\" does not exist" "$LOGS/k4-notable.log"'
check "nothing was dumped" 'no_dump notable'
run_workflow notable-public "${old[@]}" TRIGGER=scheduled FAKE_PRIVATE=false
check "with an earlier failure, the log keeps that reason too" 'grep -q "backup failed: the repository is not private" "$LOGS/k4-notable-public.log" && grep -q "$NO_TABLE" "$LOGS/k4-notable-public.log"'
check "no raw psql error about the relation" '! grep -q "relation \"backup_runs\" does not exist" "$LOGS/k4-notable-public.log"'

echo
if [[ $failures -eq 0 ]]; then echo "all passed"; else echo "$failures failed — logs in $LOGS/k4-*.log"; exit 1; fi
