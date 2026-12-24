#!/bin/sh
# SessionStart hook: if anything in a .sandbox/ folder is older than 7 days,
# tell Claude to ask the owner what can go. Deletes nothing.
# A dated folder (.sandbox/YYYY-MM-DD/) is aged by its name; anything else by
# each file's modification time.
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

# macOS date first, then GNU.
cutoff=$(date -v-7d +%F 2>/dev/null || date -d '7 days ago' +%F) || exit 0
dated='*/.sandbox/[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'

folders=$(find . -path '*/node_modules' -prune -o -type d -path "$dated" \
	-print 2>/dev/null | awk -F/ -v cutoff="$cutoff" '$NF < cutoff' | sort)
files=$(find . -path '*/node_modules' -prune -o -path "$dated/*" -prune \
	-o -path '*/.sandbox/*' -type f -mtime +7 -print 2>/dev/null | sort)
old=$(printf '%s\n%s\n' "$folders" "$files" | sed '/^$/d')
[ -z "$old" ] && exit 0

count=$(printf '%s\n' "$old" | wc -l | tr -d ' ')
msg="Scratch-file cleanup due: $count dated folder(s) or loose file(s) in .sandbox/ are older than 7 days:
$old

Before anything else this session, show the owner this list (grouped by folder is fine) and ask which can be deleted. Delete only the ones they approve, one rm per file or folder they name (rm asks for permission). Never delete without approval, and leave the rest alone."

jq -n --arg ctx "$msg" \
	'{hookSpecificOutput: {hookEventName: "SessionStart", additionalContext: $ctx}}'
