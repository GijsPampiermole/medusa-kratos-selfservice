#!/usr/bin/env bash
# Posts a build to Discord as one forum thread per run (called from the build workflows):
#   discord-notify.sh start   first step of the build job: opens the thread with a 🟡 "building" message and writes
#                             message_id / thread_id to $GITHUB_OUTPUT
#   discord-notify.sh finish  in a small job after the build (`needs:`, `if: always()`): turns that first message into
#                             ✅ / ❌ / ⚪ with the duration and image, and on a failure the failed step and the end of its log
#                             (which GitHub only serves once the build job is over)
# The webhook comes from the repository secret DISCORD_WEBHOOK_URL. It should belong to a FORUM channel (Jobs): only there can a
# webhook open threads. With a text channel's webhook it still works, as plain messages. No secret: it does nothing.
# The Jobs forum requires a tag on every post: the workflow passes this repository's tag id as DISCORD_TAG_ID (API, App or
# Micro-services).
# It never fails the build: the workflow steps that call it have continue-on-error.
# Env: DISCORD_WEBHOOK_URL, COMMIT_TITLE, STAGING (true: the title starts with "STAGING: "; default: the branch is staging), NOTE (optional extra line), IMAGE_REPO (optional; shown as <repo>:<12-char commit>),
#      finish only: RESULT (needs.<job>.result), BUILD_JOB (that job's name), MESSAGE_ID, THREAD_ID, GH_TOKEN (actions: read)
set -euo pipefail

[ -n "${DISCORD_WEBHOOK_URL:-}" ] || { echo "DISCORD_WEBHOOK_URL is not set, skipping"; exit 0; }

repo="${GITHUB_REPOSITORY#*/}"
short="${GITHUB_SHA::7}"
run_url="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
title="${COMMIT_TITLE:-}"; title="${title%%$'\n'*}"; title="${title:0:150}"
prefix=""
[ "${STAGING:-$([ "$GITHUB_REF_NAME" = staging ] && echo true)}" != true ] || prefix="STAGING: "
headline="$prefix$repo · $GITHUB_WORKFLOW"
nl=$'\n'
summary="\`$GITHUB_REF_NAME\` @ \`$short\`${title:+ · $title}"
[ -z "${NOTE:-}" ] || summary+="$nl$NOTE"
summary+="${nl}by $GITHUB_ACTOR"
IMAGE="${IMAGE_REPO:+$IMAGE_REPO:${GITHUB_SHA::12}}"

discord() { # method path-and-query < json
  curl -fsS --max-time 15 -X "$1" -H 'Content-Type: application/json' -d @- "$DISCORD_WEBHOOK_URL$2"
}

# The status icon (discord-icons/<status>.png next to this script) goes along as the message's attachment: the forum's post list
# shows it as the thread's picture. An edit that sends attachments: [the new one] drops the old icon.
icons="$(cd "$(dirname "$0")" && pwd)/discord-icons"
icon_for() { case "$1" in running|success|failure|cancelled) echo "$1" ;; skipped) echo cancelled ;; *) echo failure ;; esac; }
discord_icon() { # method path-and-query status < json (without attachments)
  local name payload
  name="$(icon_for "$3").png"
  if [ ! -f "$icons/$name" ]; then discord "$1" "$2"; return; fi
  payload="$(mktemp)"
  jq --arg f "$name" '. + {attachments: [{id: 0, filename: $f}]}' > "$payload"
  curl -fsS --max-time 15 -X "$1" -F "payload_json=<$payload;type=application/json" -F "files[0]=@$icons/$name;type=image/png" \
    "$DISCORD_WEBHOOK_URL$2"
  rm -f "$payload"
}

# status -> "icon word color"
look() {
  case "$1" in
    running) echo "🟡 building 16705372" ;;
    success) echo "✅ succeeded 5763719" ;;
    cancelled) echo "⚪ cancelled 9807270" ;;
    skipped) echo "⚪ skipped 9807270" ;;
    *) echo "❌ failed 15548997" ;;
  esac
}

# status [extra-fields-json] -> embed json
embed() {
  read -r icon word color <<<"$(look "$1")"
  jq -n --arg t "$icon $headline: $word" --arg u "$run_url" --argjson c "$color" --arg d "$summary" --argjson f "${2:-[]}" \
    '{title: $t, url: $u, color: $c, description: $d, fields: $f}'
}

open_thread() { # status [fields] -> prints "message_id thread_id"
  local e resp status="$1" name="$prefix$repo · $GITHUB_REF_NAME · $short${title:+ · $title}"
  e="$(embed "$@")"
  if resp="$(jq -n --arg n "${name:0:100}" --argjson e "$e" --arg tag "${DISCORD_TAG_ID:-}" \
      '{username: "Builds", thread_name: $n, embeds: [$e]} + (if $tag == "" then {} else {applied_tags: [$tag]} end)' \
      | discord_icon POST '?wait=true' "$status")"; then
    jq -r '"\(.id) \(.channel_id)"' <<<"$resp"
  else
    echo "could not open a forum thread (not a forum channel?), posting a plain message" >&2
    resp="$(jq -n --argjson e "$e" '{username: "Builds", embeds: [$e]}' | discord_icon POST '?wait=true' "$status")"
    jq -r '"\(.id) "' <<<"$resp"
  fi
}

fmt_duration() { local s=$1; if [ "$s" -ge 60 ]; then echo "$((s / 60))m $((s % 60))s"; else echo "${s}s"; fi; }

case "${1:-}" in
  start)
    read -r mid tid <<<"$(open_thread running)"
    { echo "message_id=$mid"; echo "thread_id=${tid:-}"; } >> "${GITHUB_OUTPUT:-/dev/null}"
    ;;

  finish)
    status="${RESULT:-failure}"
    api="$GITHUB_API_URL/repos/$GITHUB_REPOSITORY/actions"
    gh_get() { curl -fsSL --max-time 30 -H "Authorization: Bearer $GH_TOKEN" -H 'Accept: application/vnd.github+json' "$1"; }

    job="$(gh_get "$api/runs/$GITHUB_RUN_ID/attempts/${GITHUB_RUN_ATTEMPT:-1}/jobs?per_page=100" \
      | jq --arg n "$BUILD_JOB" '[.jobs[] | select(.name == $n)] | last // {}')" || job='{}'

    fields='[]'
    add_field() { fields="$(jq --arg n "$1" --arg v "$2" --argjson i "${3:-true}" '. + [{name: $n, value: $v, inline: $i}]' <<<"$fields")"; }

    started="$(jq -r '.started_at // empty' <<<"$job")"
    completed="$(jq -r '.completed_at // empty' <<<"$job")"
    if [ -n "$started" ]; then
      end="$(date -u +%s)"; [ -z "$completed" ] || end="$(date -u -d "$completed" +%s)"
      add_field Duration "$(fmt_duration $((end - $(date -u -d "$started" +%s))))"
    fi
    [ -z "${IMAGE:-}" ] || [ "$status" != success ] || add_field Image "\`$IMAGE\`"

    log=""
    if [ "$status" = failure ]; then
      failed_step="$(jq -r '[.steps[]? | select(.conclusion == "failure")][0].name // empty' <<<"$job")"
      [ -z "$failed_step" ] || add_field "Failed step" "$failed_step" false
      job_id="$(jq -r '.id // empty' <<<"$job")"
      if [ -n "$job_id" ] && raw="$(gh_get "$api/jobs/$job_id/logs")"; then
        # the lines leading up to the last ##[error], without timestamps and group markers; an embed field holds 1024 characters
        log="$(sed -E 's/^[0-9]{4}-[0-9-]+T[0-9:.]+Z ?//; s/\x1b\[[0-9;]*m//g' <<<"$raw" \
          | awk '/##\[error\]/ {last = NR} {line[NR] = $0} END {if (!last) last = NR; for (i = (last > 25 ? last - 25 : 1); i <= last; i++) print line[i]}' \
          | grep -v -E '^##\[(group|endgroup)\]' | sed 's/##\[error\]/ERROR: /' | tail -c 950 | sed 's/```/ʼʼʼ/g')"
      fi
      [ -z "$log" ] || add_field Error "\`\`\`$nl$log$nl\`\`\`" false
    fi

    # the thread's first message becomes the result: status, icon, duration, image, and on a failure the step and the error
    e="$(embed "$status" "$fields")"
    if [ -n "${MESSAGE_ID:-}" ]; then
      jq -n --argjson e "$e" '{embeds: [$e]}' | discord_icon PATCH "/messages/$MESSAGE_ID${THREAD_ID:+?thread_id=$THREAD_ID}" "$status" >/dev/null
    else
      read -r MESSAGE_ID THREAD_ID <<<"$(open_thread "$status" "$fields")"
    fi

    ;;

  *) echo "usage: $0 start|finish" >&2; exit 2 ;;
esac
