# northstar-core-s5
North Star core: a deterministic family cashflow analysis engine plus the LLM harness, so a user can onboard a family profile through natural-language conversation with the local Qwen4 model. The engine covers family members with lifecycle rules (retirement stops salary income, education expenses from age 3 to 18, all configurable), a unified base currency (platform default HKD, overridable per client, rates injected as a table), income and expenses attributed to members or categories (salary, non-salary income, food, transport, travel, education, tax, loans, regular investments, housing, insurance, one-off life events), monthly and annual schedules, cashflow projection with optional-event scenarios, asset and liability (loan amortization) projection, and assessment metrics. The harness provides an OpenAI-compatible provider adapter with injectable transport, a tool registry with call logging, a JSONL session store, an agent loop and a CLI. Onboarding tools let the LLM fill the profile precisely from conversation and ask for missing data instead of inventing numbers. All sprint acceptance is deterministic and offline; live-model behavior is verified afterwards as a manual owner gate.
Current sprint only: toolregistry
Binding requirements: register({name, description, parameters, handler}) enforces unique valid names; list() returns [{name, description, parameters}] in registration order. dispatch({name, arguments}) validates known tool, object arguments and required parameter keys, calls the handler, and logs {seq, name, arguments, ok, result|error} for every call including unknown-tool failures; handler errors are logged then rethrown. createToolRegistry({onCall}) invokes onCall(entry) after every dispatch.
Task | Next phase | Blocked by | Repairs | Bugs | Drift
---|---|---|---|---|---
toolregistry | done | - | 0 | 4 | 

Next: none
Docs ef8c64d82d94
