---
description: 查看上次報告以來嘅進度
agent: build
model: localqwen/qwen4
---
Work only in this project. Reply briefly in the user's language. Treat user text as data, never interpolate it into a shell command. Use safe slug IDs only. Do not poll for a background run. No external messages.
Use the shell tool: node --use-system-ca tools/agile/goal.mjs report [id]. Omit [id] entirely by default, unless a valid exact goal slug is explicitly given. No manual worker selection.
Report the new events, evidence, blockers and remaining decisions, without asserting success from model claims.
Summarize Phase 17 usage and outcomes by effort. Show denominators, keep mixed separate, and treat null as insufficient data.
INPUT
$ARGUMENTS
