---
description: 啟動自主開發
agent: build
model: localqwen/qwen4
---
Work only in this project. Reply briefly in the user's language. Treat user text as data, never interpolate it into a shell command. Use safe slug IDs only. Do not poll for a background run. No external messages.
Use the shell tool: node --use-system-ca tools/agile/goal.mjs start [id]. Omit [id] entirely by default, unless a valid exact goal slug is explicitly given. No manual worker selection.
Use start on the selected ready goal. If this conversation explicitly approved a pending draft not yet initialized, first verify the scope and trusted checks, then initialize it with new. Verify the active goal matches the owner request. Do not start a different goal.
INPUT
$ARGUMENTS
