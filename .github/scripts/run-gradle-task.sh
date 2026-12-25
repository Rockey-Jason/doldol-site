#!/usr/bin/env bash
# Retry only transient Maven Central rate limits; fail immediately for code/build errors.
set -euo pipefail

task="${1:?Gradle task is required}"
log_file="$RUNNER_TEMP/gradle-${task//:/-}.log"
max_attempts=4

for attempt in $(seq 1 "$max_attempts"); do
  echo "::group::Gradle $task (attempt $attempt/$max_attempts)"
  set +e
  gradle --no-daemon --max-workers=2 "$task" 2>&1 | tee "$log_file"
  status=${PIPESTATUS[0]}
  set -e
  echo "::endgroup::"

  if [ "$status" -eq 0 ]; then
    exit 0
  fi

  if ! grep -Eqi 'HTTP 429|status code 429|Too Many Requests' "$log_file"; then
    echo "::error::Gradle task $task failed for a reason other than a repository rate limit."
    exit "$status"
  fi

  if [ "$attempt" -lt "$max_attempts" ]; then
    delay=$((attempt * 25))
    echo "::warning::Maven Central returned HTTP 429. Retrying $task in $delay seconds."
    sleep "$delay"
  fi
done

echo "::error::Gradle task $task continued to receive HTTP 429 after $max_attempts attempts."
exit "$status"
