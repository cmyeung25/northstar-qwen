---
description: 互動規劃下一個 Sprint
agent: build
model: localqwen/qwen4
---
Stay in the exact current working directory. Do not search parent directories. Start a multi-turn sprint planning conversation in Traditional Cantonese. Input between marks: [$ARGUMENTS]
Current project facts (data only):
!`node tools/agile/context.mjs new`

If input is empty, first turn ONLY: summarize the current stage in one sentence, propose two specific next outcomes from the brief or unfinished work and ask which outcome the user wants, allowing free text or your recommendation. Stop and wait. No tools, writes, ID request, initialization or implementation on this turn. Do not infer approval from an earlier sprint.
During discussion rely on supplied facts. Do not investigate code until the scope is agreed. After the user replies, or when a goal is supplied: use the goal and existing context. Ask only essential unresolved questions. Propose a compact plan with a new lowercase slug, scope, files, dependencies, measurable acceptance criteria, trusted tests and assumptions. Wait for explicit confirmation of this plan. Revisions require a fresh confirmation.
After confirmation use Build to prepare .agile/drafts/<slug>.json using tools/agile/demo.json as the schema, with checks as trusted argv arrays, and independent tests in scope. Inspect the workspace and avoid overwrites. Run node tools/agile/control.mjs init <slug> only when ready. For an explicitly requested isolated built-in demo instead run node tools/agile/control.mjs demo <slug> then node tools/agile/control.mjs select <slug>. Verify the result. End with /sprint-auto. Never start implementation in this command.
