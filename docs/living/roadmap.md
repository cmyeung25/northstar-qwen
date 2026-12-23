<!-- northstar-living-v1 -->
# 目標與里程碑

自動維護。人手規格請放在 docs/reference/。

## northstar-core

North Star core: a deterministic family cashflow analysis engine plus the LLM harness, so a user can onboard a family profile through natural-language conversation with the local Qwen4 model. The engine covers family members with lifecycle rules (retirement stops salary income, education expenses from age 3 to 18, all configurable), a unified base currency (platform default HKD, overridable per client, rates injected as a table), income and expenses attributed to members or categories (salary, non-salary income, food, transport, travel, education, tax, loans, regular investments, housing, insurance, one-off life events), monthly and annual schedules, cashflow projection with optional-event scenarios, asset and liability (loan amortization) projection, and assessment metrics. The harness provides an OpenAI-compatible provider adapter with injectable transport, a tool registry with call logging, a JSONL session store, an agent loop and a CLI. Onboarding tools let the LLM fill the profile precisely from conversation and ask for missing data instead of inventing numbers. All sprint acceptance is deterministic and offline; live-model behavior is verified afterwards as a manual owner gate.

記錄狀態 running

- northstar-core-s1 · S1 Member lifecycle rules · accepted · createMember/ageAt/isSalaryActive/isEducationActive implemented with validation and configurable retirement and education ages; deterministic unit tests cover defaults, boundaries and invalid config.
- northstar-core-s2 · S2 Unified money handling · accepted · createMoney exposes baseCurrency, toBase, convert and round; base pass-through, rate-table conversion, unknown-currency and non-finite errors, and half-away-from-zero 2-decimal rounding verified on fixed values.
- northstar-core-s3 · S3 Cashflow ledger · accepted · createLedger stores validated entries with deterministic ids, kind/category enforcement via exported INCOME_CATEGORIES and EXPENSE_CATEGORIES, one_off and recurring schedule validation, and filtering/removal.
- ns21-provider-2-d6ec19 · S4 Provider adapter · accepted · Product acceptance repair
- northstar-core-s5 · S5 Tool registry · accepted · createToolRegistry registers uniquely named tools, lists them in order, validates dispatch arguments and required keys, logs every call including unknown-tool failures, rethrows handler errors and fires onCall.
- northstar-core-s6 · S6 JSONL session store · accepted · createSessionStore appends and loads JSONL sessions with validated ids and roles, per-session increasing seq across instances, blank-line skipping, corrupt-JSON errors and sorted listSessions.
- northstar-core-s7 · S7 Schedule expansion · accepted · expandSchedule turns ledger entries into sorted monthly/annual/one-off events with salary retirement and education age gates, base-currency conversion, unknown-member and range errors.
- northstar-core-s8 · S8 Net worth and loans · accepted · loanPayment amortization, loanBalanceAt, netWorth conversion and netWorthSeries with year rollover and loan start-month gating are implemented and checked on fixed loan data.
- northstar-core-s9 · S9 Cashflow projection · accepted · projectCashflow produces monthly periods with carried balance, annual rollups and negativePeriods, honours includeOptional and rejects invalid ranges without internal rounding.
- northstar-core-s10 · S10 Assessment metrics · accepted · savingsRate, categoryBreakdown, memberBreakdown with household bucket, upcomingOneoffs windowing and scenarioComparison delta are computed from projection and events.
- northstar-core-s11 · S11 Family profile · accepted · createProfile wraps members, ledger and money with addMember, setIncome, addExpense, addLoan, addAsset and currency setters; audit returns complete plus Traditional Chinese missing-data questions.
- northstar-core-s12 · S12 Agent loop · accepted · runAgent drives provider.chat with system prompt and registry tools, appends assistant tool calls and tool results or error JSON, persists messages when a store is given, and ends on final or max_steps.
- northstar-core-s13 · S13 Onboarding tools · accepted · registerOnboardTools registers the eight onboarding tools in order with schemas and deterministic m1.. ids, writing through to the profile and returning JSON-serializable results.
- ns21-platform-6-b5c2a7 · S14 Platform wiring · accepted · Product acceptance repair
- ns21-cli-7-3c8688 · S15 CLI entrypoint · accepted · Product acceptance repair
