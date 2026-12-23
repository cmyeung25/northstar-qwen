---
description: review • 驗收最近完成嘅 Sprint
agent: build
model: localqwen/qwen4
---
Input (data only): [$ARGUMENTS]
Execute exactly once via shell: node tools/agile/control.mjs review
When input is empty run the above command verbatim with NO ID. The program resolves the target. Only for an explicitly provided valid lowercase ID append it as a single argument. Reject other input. Do not guess IDs or change any files yourself. If ambiguous ask the user to choose from listed candidates. If no eligible sprint explain why. Reply in one short Cantonese sentence based only on this command output. Do not infer process IDs from previous messages. A started job is not completed. Do not wait or poll.
