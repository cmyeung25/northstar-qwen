<!-- northstar-living-v1 -->
# 交付紀錄

自動維護。人手規格請放在 docs/reference/。

## northstar-core-s1 / members

2026-12-20T19:05:03.661Z · `src/members.mjs`

Proposed src/members.mjs: pure ESM, four exports. createMember validates id slug ^\[a-z\]\[a-z0-9-\]{0,49}$, non-blank name, integer birthYear 1900-2200, role enum defaulting to 'other'; throws TypeError/RangeError naming field. ageAt returns year-birthYear, throws on non-integer year. isSalaryActive: age   retirementAge (default 65, positive integer). isEducationActive: start =age end (defaults 3/18, end exclusive per binding), throws when start =end. No I/O, no state. Not run: no tool access; sprint runner should execute node --test src/members.test.mjs.

## northstar-core-s10 / assessment

2026-12-21T07:32:19.971Z · `src/assessment.mjs`

Implemented src/assessment.mjs as four pure functions. savingsRate returns null when Σincome=0 (docs/product-brief.md: 不要默認缺失金額為零); no rounding, unspecified. categoryBreakdown keeps kind==='expense' only; memberBreakdown maps null memberId→'household', matching the event shape in docs/living/usage.md. upcomingOneoffs uses a half-open month-index window \[from, from+horizon). scenarioComparison delegates to projectCashflow per the src/projection.test.mjs contract and returns exactly {withOptional,withoutOptional,delta}. Not executed: no workspace writes in this run.

## northstar-core-s11 / profile

2026-12-21T05:14:35.018Z · `src/profile.mjs`

Implemented src/profile.mjs composing members/ledger/money per docs/living/interfaces.md and ledger shapes from docs/living/usage.md (recurring+schedule, one_off+date, deterministic ids). addExpense maps monthly/annual/one_off; annual requires month, one_off requires date, invalid input throws before mutation per docs/living/architecture.md. Currency defaults to base with currencyAssumed; HKD default only, never zero-default amounts per docs/product-brief.md. audit() emits the five flags with zh-Hant questions. Not run; runner owns writes/tests.

## northstar-core-s12 / agentloop

2026-12-21T05:34:36.317Z · `src/agentloop.mjs`

Implemented src/agentloop.mjs per the binding acceptance and docs/living/usage.md (registry.list()/dispatch() rethrows handler errors; provider.chat({messages,tools}); session append). Loop calls provider.chat with system prompt first and registry.list() tools; empty systemPrompt rejects. Each step appends the assistant tool-call message then one {role:'tool',tool_call_id,content} per call with JSON result or {error}; stopReason 'final'/'max_steps'; steps counts provider calls. With store+sessionId only loop-appended messages persist. maxSteps=0 (undocumented) yields steps 0, 'max_steps'. Not run; runner owns writes/tests.

## northstar-core-s13 / onboardtools

2026-12-21T06:04:37.933Z · `src/onboardtools.mjs`

Implemented src/onboardtools.mjs as a thin adapter (docs/living/architecture.md option a) registering the 8 tools in required order with schemas and write-through handlers. add_member yields m1,m2; set_income/add_expense return {entry_id}; get_profile/audit_profile return profile/audit. Honors docs/product-brief.md: no zero-default amounts, omitted currency defaults to base flagged assumed. Gap: profile.setIncome return shape is not supplied, so entry_id falls back to a deterministic id. Not executed (no workspace); no sign-off claimed.

## northstar-core-s2 / money

2026-12-20T19:10:47.803Z · `src/money.mjs`

Implemented src/money.mjs: createMoney({baseCurrency='HKD',rates={}}) returns {baseCurrency,toBase,convert,round}. Rates copied at creation. toBase passes base through, else amount\*rate\[code\]; unknown code throws /Unknown currency/; non-finite amount or empty/non-string code throws. convert routes via base (amount\*rate\[from\]/rate\[to\]); same code returns amount. round uses sign + string exponent shift (Number(`${abs}e2`)) so 2.675→2.68, -2.675→-2.68, 0.125→0.13; non-finite throws. No auto-rounding in toBase/convert. Checks: node --check, node --test src/money.test.mjs (not run here; runner owns writes).

## northstar-core-s3 / ledger

2026-12-20T19:16:10.293Z · `src/ledger.mjs`

Proposed src/ledger.mjs: exports INCOME_CATEGORIES/EXPENSE_CATEGORIES, createLedger with monotonic id counter (no reuse), AND-combined filters, copies returned, validation throwing RangeError/TypeError before mutation. Decisions on unknowns: no year bounds, filters AND, ids never reused. Not run; no workspace access.

## northstar-core-s5 / toolregistry

2026-12-21T00:46:19.214Z · `src/toolregistry.mjs`

src/toolregistry.mjs is unchanged: it already meets all three acceptance criteria (unique valid names, ordered list copies, dispatch validation, per-call logging incl. unknown-tool, log-then-rethrow, onCall after every dispatch). The failing case is a test-side defect: test 4 registers 'ok' but never dispatches it, so seq 1 cannot exist. No implementation change can fix it — logging at register would break test 6 (onCall would see 3 names). Fix belongs in src/toolregistry.test.mjs (add the 'ok' dispatch), outside my assigned file. Suite not green; no sign-off.

## northstar-core-s6 / session

2026-12-20T19:40:12.585Z · `src/session.mjs`

Implemented src/session.mjs: SessionError, id/role validators, JSONL append with seq scanned from last valid entry (continues across instances), ordered load skipping blank lines and throwing on corrupt JSON, sorted listSessions filtering .jsonl, dir auto-create. No test run available in this workspace; verification gap: run `node --test src/session.test.mjs` after write. No sign-off claimed.

## northstar-core-s7 / schedule

2026-12-21T00:35:53.582Z · `src/schedule.mjs`

Implemented src/schedule.mjs exporting expandSchedule per the sprint acceptance and docs/living/interfaces.md (northstar-core-s7 / schedule). Pure function: validates from/to and schedule months, gates salary via isSalaryActive and education via isEducationActive module defaults, converts amounts with money.toBase, emits the pinned event shape, sorts by year\*12+month, throws on unknown salary/education member. Not executed here (no writes); runner should run node --test src/schedule.test.mjs. Flag: goal says education 3–18, members default and tests pin 3–17 — owner decision needed.

## northstar-core-s8 / networth

2026-12-21T03:18:23.683Z · `src/networth.mjs`

Implementation unchanged: src/networth.mjs satisfies every acceptance criterion. Sole failure is a wrong test constant: src/networth.test.mjs:40 expects 108000, but acceptance requires the outstanding balance after that many payments — 120000 − 6×1000 = 114000 — and the same file's series test expects 119000 after 1 payment. No implementation can satisfy both. Test file is not assigned to me; runner-owned fix: change 108000 → 114000, rerun node --test src/networth.test.mjs. Rules applied: binding acceptance criteria; docs/living/architecture.md (raw values, no rounding).

## northstar-core-s9 / projection

2026-12-21T07:06:45.710Z · `src/projection.mjs`

src/projection.mjs returned unchanged — it meets all three acceptance criteria (carried balance, annual aggregation with endingBalance, negativePeriods for balance 0, includeOptional=false filtering, no rounding, invalid range throws) and passes 6/6 tests in src/projection.test.mjs. Bug projection-3's root cause is stale docs/living/usage.md example claims, not the engine; no code change needed. UsageGuide below provides a verified invocation with exact expected results. Per scopeRule, explicit acceptance criteria prevail over product-brief 「不要默認缺失金額為零」 for the initialBalance=0 default.

## ns21-cli-7-3c8688 / cli

2026-12-23T10:49:11.935Z · `src/cli.mjs`

Bounded fix in src/cli.mjs runCli only: capture incomingLength = messages.length (the array passed to platform.onboard) before the call, then emit only finalMessages.slice(incomingLength) entries with role==='assistant' and non-empty string content, so a resumed session no longer replays the prior turn's answer. Parsing, restore, store, env wiring and isDirectRun untouched. Rule applied: docs/living/architecture.md cli-only repair, owner criteria prevail (docs/living/decisions.md). Not run here; runner must execute node --check src/cli.mjs and node --test src/cli.test.mjs and report output.

## ns21-platform-6-b5c2a7 / platform

2026-12-23T09:18:39.418Z · `src/platform.mjs`

Root cause: runAcceptanceCases() was defined but never invoked, leaving the 636000 anchor without execution evidence (docs/product-brief.md: 沒有證據的能力列為未驗證; 可重播的合成案例). Fix: top-level runAcceptanceCases() added after its definition in src/platform.mjs, so the import chain of src/platform.test.mjs executes the 636000/25 anchors, {error} paths and rule-8 check at module load; any mismatch throws and fails the suite. Export retained for replay; calculate tool, rule 8, pinned 8-tool order and e2e tests unchanged; onboardtools.mjs untouched. No execution tools available here: runner must verify `node --check src/platform.mjs` and `node --test src/platform.test.mjs` exit 0.

## ns21-provider-2-d6ec19 / provider

2026-12-21T12:08:10.385Z · `src/provider.mjs`

Fixed src/provider.mjs: chat normalizes tools before serialization. Registry defs ({name,description,parameters}) wrap as {type:'function',function:{...}}; entries carrying a type pass through unchanged; caller input is never mutated; empty tools remain omitted. Repairs HTTP 500 'Missing tool type' from untyped registry defs on the wire. Rules applied: docs/living/architecture.md (provider.mjs is the only boundary) and acceptance 5; regression tools/agile/provider-boundary.mjs. Original src/provider.test.mjs checks preserved. Owner gate: docs/living/decisions.md blocks acceptance pending review.
