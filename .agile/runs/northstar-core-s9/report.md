# northstar-core-s9
North Star core: a deterministic family cashflow analysis engine plus the LLM harness, so a user can onboard a family profile through natural-language conversation with the local Qwen4 model. The engine covers family members with lifecycle rules (retirement stops salary income, education expenses from age 3 to 18, all configurable), a unified base currency (platform default HKD, overridable per client, rates injected as a table), income and expenses attributed to members or categories (salary, non-salary income, food, transport, travel, education, tax, loans, regular investments, housing, insurance, one-off life events), monthly and annual schedules, cashflow projection with optional-event scenarios, asset and liability (loan amortization) projection, and assessment metrics. The harness provides an OpenAI-compatible provider adapter with injectable transport, a tool registry with call logging, a JSONL session store, an agent loop and a CLI. Onboarding tools let the LLM fill the profile precisely from conversation and ask for missing data instead of inventing numbers. All sprint acceptance is deterministic and offline; live-model behavior is verified afterwards as a manual owner gate.
Current sprint only: projection
Binding requirements: projectCashflow({events, from, to, initialBalance=0, includeOptional=true}) returns periods [{year, month, income, expense, net, balance}] with balance carried across months, annual [{year, income, expense, net, endingBalance}] and negativePeriods [{year, month, balance}]. includeOptional=false excludes events with optional:true. No rounding inside the engine. Invalid range throws.
Task | Next phase | Blocked by | Repairs | Bugs | Drift
---|---|---|---|---|---
projection | done | - | 2 | 3 | 

Next: none
Docs e4dfc8605a4f
