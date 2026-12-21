#!/bin/zsh
# Pushes edits to the pages' text by itself. A launchd job runs it every 2 minutes (see README, "Push by itself").
# It acts when src/pages has changes and nothing there was saved in the last 5 minutes. It builds first:
# a page that breaks the build or the layout check stays unpushed and a notification says so.
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")/.." || exit 1
LOG="$HOME/Library/Logs/aleph-site-autopush.log"
[ -n "$(git status --porcelain -- src/pages)" ] || exit 0
[ -e .git/MERGE_HEAD ] && exit 0
newest=$(find src/pages -type f -exec stat -f %m {} + | sort -n | tail -1)
[ $(( $(date +%s) - newest )) -ge 300 ] || exit 0
STATE="$HOME/Library/Logs/aleph-site-autopush.failed"
[ "$(cat "$STATE" 2>/dev/null)" = "$newest" ] && exit 0
{
  echo "--- $(date)"
  if pnpm check >/tmp/aleph-site-check.log 2>&1; then
    git add -- src/pages \
      && git commit -q -m "content: pages edited (pushed by the watcher)" \
      && git pull --no-rebase --no-edit -q \
      && git push -q && echo pushed
  else
    tail -5 /tmp/aleph-site-check.log
    osascript -e 'display notification "A page edit breaks the build, so it was not pushed. See ~/Library/Logs/aleph-site-autopush.log" with title "Aleph site"'
    # The same edit is not tried again: the next save does.
    echo "$newest" >"$STATE"
  fi
} >>"$LOG" 2>&1
