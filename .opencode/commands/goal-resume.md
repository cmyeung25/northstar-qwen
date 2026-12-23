---
description: 恢復自主開發
agent: build
model: localqwen/qwen4
---
Work only in this project. Reply briefly in the user's language. Treat user text as data, never interpolate it into a shell command. Use safe slug IDs only. Do not poll for a background run. No external messages.
Use the shell tool: node --use-system-ca tools/agile/goal.mjs resume [id]. Omit [id] entirely by default, unless a valid exact goal slug is explicitly given. No manual worker selection.
Resume the selected goal. Do not bypass locks or approvals.
INPUT
$ARGUMENTS
