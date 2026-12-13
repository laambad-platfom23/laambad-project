#!/usr/bin/env bash
# K4 — the nightly database backup, one stage per step of .github/workflows/nightly-backup.yml
# (see docs/BACKUPS.md). Stages share their state through files in $BACKUP_WORK.
#
#   prepare        run id + artifact name; hides the connection string's parts and the requester in the log
#   check-private  refuses to go on unless the GitHub repository is private
#   start          writes the backup_runs row (status running)
#   dump           pg_dump of the live database; row counts of the checked tables before and after
#   encrypt        GPG AES-256 with BACKUP_PASSPHRASE; the encrypted file is decrypted again and compared
#   restore-test   restores the decrypted copy into an empty PostgreSQL and compares the row counts
#   finish         (always) writes the row's result: ok, or failed with the reason; removes plaintext copies
#
# Environment: BACKUP_WORK, BACKUP_DATABASE_URL, BACKUP_PASSPHRASE, RESTORE_DATABASE_URL, TRIGGER
# (scheduled|manual), REASON, REQUESTED_BY, GITHUB_REPOSITORY, GITHUB_RUN_URL, GITHUB_OUTPUT, JOB_STATUS.
# Nothing secret is printed: no connection string, passphrase or requester's e-mail.
set -Eeuo pipefail

STAGE="${1:?usage: nightly-backup.sh <stage>}"
WORK="${BACKUP_WORK:?BACKUP_WORK is not set}"
CHECKED_TABLES=(users courses enrollments payments lesson_progresses certificates)
MIN_PASSPHRASE=24
export PGCONNECT_TIMEOUT=30

mkdir -p "$WORK"
chmod 700 "$WORK"

# the first failure's reason is the one the row keeps
fail() {
  [[ -s $WORK/fail_reason ]] || printf '%s\n' "$1" > "$WORK/fail_reason"
  echo "::error::$1"
  exit 1
}
trap '[[ -s $WORK/fail_reason ]] || echo "the $STAGE step failed unexpectedly (line $LINENO); see the run log" > "$WORK/fail_reason"' ERR

need_url() { [[ -n ${BACKUP_DATABASE_URL:-} ]] || fail "the secret BACKUP_DATABASE_URL is not set"; }
live_psql() { psql "$BACKUP_DATABASE_URL" -X -q -At -v ON_ERROR_STOP=1 "$@"; }
restore_psql() { psql "$RESTORE_DATABASE_URL" -X -q -At -v ON_ERROR_STOP=1 "$@"; }
read_file() { [[ -f $WORK/$1 ]] && cat "$WORK/$1" || true; }

mask() {
  [[ ${GITHUB_ACTIONS:-} == true ]] || return 0
  local v
  for v in "$@"; do [[ -n $v ]] && echo "::add-mask::$v"; done
  return 0
}

# "tables N" then "<table> N" for each checked table, in one statement (one snapshot)
count_rows() {
  local sql="select 'tables', count(*) from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'" t
  for t in "${CHECKED_TABLES[@]}"; do sql+=" union all select '$t', count(*) from public.$t"; done
  "$@" -F ' ' -c "$sql"
}

# the row values the start and finish stages both write (finish may run when start never did)
row_vars() {
  local trigger=${TRIGGER:-scheduled} note=${REASON:-} by=${REQUESTED_BY:-}
  [[ $trigger == manual ]] || { trigger=scheduled; note=""; by=""; }
  [[ $trigger != manual || -n $by ]] || by=${GITHUB_ACTOR:-}
  ROW_ARGS=(-v "id=$(read_file run_id)" -v "trigger=$trigger" -v "note=$note" -v "requested_by=$by" -v "run_url=${GITHUB_RUN_URL:-}")
}

insert_row_sql=$(cat <<'SQL'
insert into backup_runs (id, status, trigger, note, requested_by, run_url)
values (:'id', 'running', :'trigger', nullif(left(:'note', 1000), ''), nullif(left(:'requested_by', 255), ''), nullif(left(:'run_url', 500), ''))
on conflict (id) do nothing;
SQL
)

case "$STAGE" in
prepare)
  [[ -s $WORK/run_id ]] || cat /proc/sys/kernel/random/uuid > "$WORK/run_id"
  [[ -s $WORK/artifact_name ]] || echo "laambad-db-$(date -u +%Y%m%d-%H%M)" > "$WORK/artifact_name"
  echo "artifact=$(read_file artifact_name)" >> "${GITHUB_OUTPUT:-/dev/null}"
  mkdir -p "$WORK/out"
  # the parts of the connection string, so that an error message that quotes one is hidden too
  url=${BACKUP_DATABASE_URL:-}
  rest=${url#*://}
  userinfo=""; hostpart=$rest
  if [[ $rest == *@* ]]; then userinfo=${rest%@*}; hostpart=${rest##*@}; fi
  user=${userinfo%%:*}; password=""
  [[ $userinfo == *:* ]] && password=${userinfo#*:}
  host=${hostpart%%[/?]*}; host=${host%%:*}
  mask "$url" "$user" "$password" "$host" "${BACKUP_PASSPHRASE:-}" "${REQUESTED_BY:-}"
  ;;

check-private)
  # an Actions artifact of a public repository can be downloaded by anyone with a GitHub account
  visibility=$(gh api "repos/${GITHUB_REPOSITORY:?}" --jq '.private' 2>/dev/null) \
    || fail "could not read whether the repository is private; no backup was taken"
  [[ $visibility == true ]] || fail "the repository is not private; no backup was taken (make it private first)"
  touch "$WORK/private_ok"
  ;;

start)
  need_url
  row_vars
  live_psql "${ROW_ARGS[@]}" <<< "$insert_row_sql" || fail "could not write the backup_runs row (database unreachable?)"
  ;;

dump)
  [[ -f $WORK/private_ok ]] || fail "the repository was not confirmed private; no dump was taken"
  need_url
  count_rows live_psql > "$WORK/live_before" || fail "could not count the rows of ${CHECKED_TABLES[*]} on the live database"
  if ! pg_dump --format=custom --no-password --file "$WORK/db.dump" "$BACKUP_DATABASE_URL" 2> "$WORK/pg_dump.err"; then
    tail -n 5 "$WORK/pg_dump.err" >&2
    fail "pg_dump failed; see the run log"
  fi
  count_rows live_psql > "$WORK/live_after" || fail "could not count the live rows after the dump"
  echo "dump: $(stat -c %s "$WORK/db.dump") bytes"
  ;;

encrypt)
  [[ -f $WORK/db.dump ]] || fail "no dump to encrypt"
  pass=${BACKUP_PASSPHRASE:-}
  (( ${#pass} >= MIN_PASSPHRASE )) \
    || fail "the secret BACKUP_PASSPHRASE is missing or shorter than $MIN_PASSPHRASE characters"
  export GNUPGHOME="$WORK/gnupg"
  mkdir -p "$GNUPGHOME"; chmod 700 "$GNUPGHOME"
  enc="$WORK/out/$(read_file artifact_name).dump.gpg"
  gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
    --symmetric --cipher-algo AES256 --s2k-mode 3 --s2k-digest-algo SHA512 --s2k-count 65011712 \
    --compress-algo none --output "$enc" "$WORK/db.dump" 3<<< "$BACKUP_PASSPHRASE" \
    || fail "gpg could not encrypt the dump"
  # the restore test uses this decrypted copy, so it also proves the encrypted file opens with the passphrase
  gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-fd 3 \
    --decrypt --output "$WORK/check.dump" "$enc" 3<<< "$BACKUP_PASSPHRASE" \
    || fail "the encrypted file could not be decrypted again"
  cmp -s "$WORK/db.dump" "$WORK/check.dump" || fail "the encrypted file does not decrypt to the same dump"
  rm -f "$WORK/db.dump"
  stat -c %s "$enc" > "$WORK/size_bytes"
  echo "encrypted: $(read_file size_bytes) bytes"
  ;;

restore-test)
  [[ -f $WORK/check.dump ]] || fail "no decrypted dump to restore"
  restore_failed() { echo false > "$WORK/restore_ok"; echo "$1" > "$WORK/restore_note"; fail "restore test: $1"; }
  if ! pg_restore --no-owner --no-acl --no-password --dbname "${RESTORE_DATABASE_URL:?}" "$WORK/check.dump" 2> "$WORK/restore.err"; then
    errors=$(grep -c 'error:' "$WORK/restore.err" || true)
    grep 'error:' "$WORK/restore.err" | head -n 20 | cut -c1-300 >&2 || true
    restore_failed "pg_restore reported $errors error(s): $(grep -m1 'error:' "$WORK/restore.err" | sed 's/^pg_restore: error: //' | cut -c1-200)"
  fi
  count_rows restore_psql > "$WORK/restored" || restore_failed "could not count the restored rows"
  counts=() problems=()
  while read -r name restored; do
    before=$(awk -v n="$name" '$1 == n { print $2 }' "$WORK/live_before")
    after=$(awk -v n="$name" '$1 == n { print $2 }' "$WORK/live_after")
    lo=$(( before < after ? before : after )); hi=$(( before > after ? before : after ))
    # live rows may change while the dump runs: the restored count must lie between the counts before and after
    if (( restored < lo || restored > hi )); then
      problems+=("$name restored $restored, live $([[ $lo == "$hi" ]] && echo "$lo" || echo "$lo–$hi")")
    fi
    [[ $name == tables ]] && echo "$restored" > "$WORK/tables" || counts+=("$name $restored")
  done < "$WORK/restored"
  (( $(awk '$1 == "users" { print $2 }' "$WORK/restored") > 0 )) || problems+=("no users restored")
  (( ${#problems[@]} == 0 )) || restore_failed "row counts differ: $(printf "%s; " "${problems[@]}" | sed "s/; $//")"
  echo true > "$WORK/restore_ok"
  (IFS=','; echo "${counts[*]} — $(read_file tables) tables" | sed 's/,/, /g') > "$WORK/restore_note"
  rm -f "$WORK/check.dump"
  echo "restore test: $(read_file restore_note)"
  ;;

finish)
  trap - ERR
  rm -rf "$WORK/db.dump" "$WORK/check.dump" "$WORK/gnupg"
  reason=$(read_file fail_reason)
  if [[ ${JOB_STATUS:-} == success && -z $reason ]]; then
    status=ok; note=$(read_file restore_note); artifact=$(read_file artifact_name)
  else
    status=failed; artifact=""
    [[ -n $reason ]] || reason=$([[ ${JOB_STATUS:-} == cancelled ]] && echo "the run was cancelled" || echo "a step failed; see the run log")
    note="Failed: $reason"
  fi
  need_url
  row_vars
  [[ -s $WORK/run_id ]] || { cat /proc/sys/kernel/random/uuid > "$WORK/run_id"; row_vars; }
  live_psql "${ROW_ARGS[@]}" -v "status=$status" -v "size=$(read_file size_bytes)" -v "tables=$(read_file tables)" \
    -v "restore_ok=$(read_file restore_ok)" -v "restore_note=$note" -v "artifact=$artifact" <<SQL
$insert_row_sql
update backup_runs
   set finished_at = now(), status = :'status',
       size_bytes = nullif(:'size', '')::bigint, tables = nullif(:'tables', '')::int,
       restore_ok = nullif(:'restore_ok', '')::boolean, restore_note = nullif(left(:'restore_note', 2000), ''),
       artifact = nullif(:'artifact', '')
 where id = :'id';
SQL
  echo "backup $status${reason:+: $reason}"
  [[ $status == ok ]]
  ;;

*)
  echo "unknown stage: $STAGE" >&2
  exit 2
  ;;
esac
