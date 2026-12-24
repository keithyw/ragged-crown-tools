#!/bin/sh
# PreToolUse hook: scratch files belong in .sandbox/, so reject any shell
# command or file write that names /tmp. Exit code 2 blocks the call and shows
# Claude the message. It reads the text only: a path a script builds while it
# runs gets through.
input=$(cat)

# A command's whole text, or only the path of a written file (so a document may
# still mention /tmp). If the input can't be read, block.
target=$(printf '%s' "$input" |
	jq -r '.tool_input | .command // .file_path // .notebook_path // ""') || {
	echo 'Blocked: the /tmp guard could not read this call.' >&2
	exit 2
}

if printf '%s\n' "$target" | grep -Eq \
	'(^|[^A-Za-z0-9._-])(/private)?/tmp($|[^A-Za-z0-9._-])|\$\{?TMPDIR|(^|[^A-Za-z0-9._-])mktemp($|[^A-Za-z0-9._-])'; then
	echo "Blocked: nothing goes in /tmp. Use today's .sandbox/YYYY-MM-DD/ folder (see CLAUDE.md)." >&2
	exit 2
fi
exit 0
