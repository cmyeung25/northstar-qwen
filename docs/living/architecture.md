<!-- northstar-living-v1 -->
# 架構與設計記錄

自動維護。人手規格請放在 docs/reference/。

## northstar-core-s1 / members

設計提案 · Path: tests → src/members.mjs (null) → four pure exports; no storage, no readers/writers beyond callers. Options: (A) one module, inline defaults/validation; (B) separate config module. Choose A: smallest, reversible, fully testable offline; downside is duplicated validation if later sprints share config — extract then. Steps: createMember → ageAt → isSalaryActive → isEducationActive → node --test src/members.test.mjs. Failure: repeated calls are stateless; invalid config throws per call, no cached state. Invariant test: age 17 true, 18 false; retirementAge 0 throws.

涉及 `src/members.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s10 / assessment

設計提案 · Selected: four pure functions in src/assessment.mjs; scenarioComparison delegates to projectCashflow—contract confirmed by supplied src/projection.test.mjs, resolving the plan's s10 blocker. Reimplementing projection rejected: duplicates balance logic, less reversible. Trade-off: inherits projection's invalid-range throw. Failure: zero income returns null, never silent zero (product-brief: 不要默認缺失金額為零). Steps: savingsRate guard → category/member breakdowns → upcomingOneoffs half-open window → scenarioComparison; verify node --test src/assessment.test.mjs. Docs affected: add assessment entry to docs/living/interfaces.md.

涉及 `src/assessment.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s11 / profile

設計提案 · Trace: profile.mjs (new) composes members/ledger/money per src/\*.test.mjs; docs/living/interfaces.md lists their exports. Options: (a) profile wraps ledger+money (chosen: smallest, reversible, no state duplication); (b) profile re-implements entries (rejected: duplicates ledger validation). Steps: 1 factory wiring .money; 2 addMember/setIncome (currencyAssumed); 3 addExpense mode→ledger shape; 4 addLoan via loanPayment; 5 audit() five flags, zh-Hant questions; 6 node --test src/profile.test.mjs. Failure mode: invalid input throws before mutation (docs/living/architecture.md). HKD default only; never zero-default amounts (docs/product-brief.md). Trade-off: ledger shapes seen only via tests. Missing: docs/INDEX.md, module sources. Update docs/living/interfaces.md with createProfile/audit.

涉及 `src/profile.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s12 / agentloop

設計提案 · Propose src/agentloop.mjs: validate systemPrompt (empty throws); loop ≤maxSteps calling provider.chat({messages:\[system,...history\], tools:registry.list()}), steps++ per call. No toolCalls→push assistant, 'final'; else push assistant then per call {role:'tool',tool_call_id,content:JSON of result or {error:e.message}}, then 'max_steps'. Persist only appended messages when store+sessionId (test expects stored assistant/tool/assistant). Trade-off: inline catch keeps loop going (test 'tool error is fed back'); snapshot-store alternative rejected—append contract exists (src/session.test.mjs). Docs: add agentloop to docs/living/interfaces.md; update architecture.md. Missing: docs/INDEX.md, capabilities.md not supplied; maxSteps=0 undefined in docs.

涉及 `src/agentloop.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s13 / onboardtools

設計提案 · Trace: registry.dispatch validates required args and logs (src/toolregistry.test.mjs); profile.addMember/setIncome/addExpense/addLoan/addAsset/setBaseCurrency/audit own state (src/profile.test.mjs). Options: (a) thin adapter mapping snake_case→profile calls, id counter m1… (chosen: smallest, reversible, no duplicated validation); (b) re-implementing storage (rejected: duplicates profile invariants). Steps: 1 register 8 tools in order with schemas; 2 id generator; 3 handlers write-through returning {id,name}/{entry_id}/audit/profile; 4 run node --test src/onboardtools.test.mjs. Trade-off: profile signatures inferred from tests only; drift would break adapter. Missing: docs/INDEX.md. Update docs/living/interfaces.md, capabilities.md.

涉及 `src/onboardtools.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s14 / platform

設計提案 · Chosen: thin composition root in src/platform.mjs delegating to profile, registry+onboardtools, session, agentloop, schedule, projection, networth, assessment (contracts per docs/living/interfaces.md); alternative platform-owned state rejected—duplicates contracts, less reversible. Steps: wire createPlatform; zh-Hant systemPrompt (tools only, never invent numbers—product-brief.md); onboard→runAgent; analyze appends monthly loan_payment events (loanPayment→money.toBase) then merges projection/netWorthSeries/assessment/scenarios. Trade-off: loan currency unspecified—assume base, reversible. Failure: corrupt JSONL throws SessionError (session.test.mjs); append-only survives interruption. Docs: update interfaces.md, architecture.md; docs/INDEX.md, capabilities.md not supplied.

涉及 `src/platform.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s15 / cli

設計提案 · Contract (src/cli.test.mjs): runCli({argv,provider,platform,log?})→{exitCode:0,output,messages}; --help never calls provider; once persists user msg, runs platform.onboard (src/platform.test.mjs), logs assistant contents; unknown flag/mode, missing message, bad session reject. Options: node:util parseArgs vs manual parser; manual chosen - smallest, reversible, exact throw/slug semantics; downside hand-rolled edge cases, switch if owner mandates specific error types. Entry guarded by import.meta.url; import side-effect-free. Steps: parse/validate→persist user msg (path unverified)→onboard→log→return; then program wiring. Risk: partial session if onboard fails post-persist. Docs: interfaces.md, architecture.md; INDEX.md missing. Rule: binding acceptance (owner criteria). usageGuide: test:once mode runs agent, prints output and persists session

涉及 `src/cli.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s2 / money

設計提案 · Contract: createMoney -  {baseCurrency,toBase,convert,round}; no auto-rounding (tests assert raw 780, 780/8.4). Options for round: Math.round(n\*100)/100 (fails 2.675/0.125) vs decimal-safe exponent-shift string scaling. Choose the latter: no deps, reversible, keeps math independent of display. Steps: (1) round via sign + scaled string; (2) validate finite amount, non-empty code; (3) toBase passthrough/lookup, throw /Unknown currency/; (4) convert = amount\*rate\[from\]/rate\[to\]. Checks: node --check, node --test. Unspecified: rate direction, zero rate — owner gate.

涉及 `src/money.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s3 / ledger

設計提案 · Trace: no src/ledger.mjs; only ledger.test.mjs defines the contract. Proposal: in-memory array + monotonic counter (ids never reused after removeEntry — smallest reversible design; alternative id-from-length would collide, rejected). Filters AND-combined; entries() returns copies. addEntry validates kind↔category, finite amount 0, non-empty string currency, mode/date/schedule, then stores normalized entry with defaults optional/approximate false, note ''. No persistence, so no interrupted-save risk; failure mode is invalid input → throw before mutation. Steps: 1) constants+validation, 2) addEntry/defaults, 3) listEntries/removeEntry, 4) node --test. Downside: no durability; add store later if needed.

涉及 `src/ledger.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s4 / provider

設計提案 · Contract: provider.mjs is the only boundary; tests fix transport(url,init) fetch-like, lowercase headers, omitted tools, normalized {content,toolCalls}. Options: (A) one module exporting createProvider, parseReactToolCall, ProviderError; (B) split transport/parser. Choose A: smallest, reversible, fully testable via existing suite; downside is coupling, revisit if streaming/retry appears. Steps: 1 ProviderError(message,cause); 2 request build+normalize, ProviderError on empty choices or bad argument JSON; 3 fence regex, first block only. Failure: bad JSON throws with cause, no partial state; chat is stateless, so repeats are safe.

涉及 `src/provider.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s5 / toolregistry

設計提案 · Trace: tests→createToolRegistry; no impl file, no callers, no persistence. Options: (A) in-memory Map+array, log entries array, onCall callback; (B) pluggable store/event bus. Choose A: smallest, reversible, fully testable offline; downside: no durability—switch to B if sessions must survive restart. Steps: 1) register validates non-empty unique name, function handler; list() returns ordered copies. 2) dispatch: unknown/non-object/missing-required → log ok:false then throw; handler throw logged, rethrown. 3) onCall(entry) after each log. Test: repeated dispatch increments seq; handler throw leaves one failure entry. Owner decisions: name charset, seq start, copy depth, onCall throw.

涉及 `src/toolregistry.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s6 / session

設計提案 · Evidence: only src/session.test.mjs exists; src/session.mjs absent, so all contracts are proposals. Options: (A) derive seq by scanning file per append; (B) cached counter. Choose A—stateless, no stale-cache invariant, reversible; downside O(n) appends, switch to B if profiling demands. Steps: validators+SessionError; factory/path; append; load; listSessions; e2e. Failure: crash mid-write leaves partial line; load throws SessionError, append still continues from last valid seq. Test: truncate final line, assert load throws and next append seq increments.

涉及 `src/session.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s7 / schedule

設計提案 · Trace: expandSchedule reads ledger.entries(), members via ageAt/isSalaryActive/isEducationActive, money.toBase; pure, no persistence, no other writers. Smallest reversible design: single pure function, defaults from members module, no config params. Alternative (config injection) adds surface now unused. Steps: (1) validate range/month 1..12; (2) resolve memberIds, throw unknown for salary/education; (3) expand monthly/annual/one_off, convert amounts; (4) sort by year\*12+month. Conflict: goal says education to 18, tests pin 3..17 — follow tests, flag owner. Downside: ages not overridable.

涉及 `src/schedule.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s8 / networth

設計提案 · Trace: src/networth.test.mjs defines contract; money.mjs verified (architecture.md: no auto-rounding). Design: pure functions in src/networth.mjs. loanPayment: amortization + zero-rate branch + validation. loanBalanceAt: closed-form balance, throws out-of-range. netWorth: sum via toBase, negatives throw. netWorthSeries: month rollover, loan gated by monthsElapsed≥0. Trade-off: raw values (no rounding) per architecture decision; display layer rounds. Alternative (round in engine) rejected: breaks test anchors and reversibility. Steps: loanPayment→loanBalanceAt→netWorth→netWorthSeries, each independently testable. Affected: docs/living/interfaces.md (add networth exports).

涉及 `src/networth.mjs`。以最新原始碼及已確認決策為準。

## northstar-core-s9 / projection

設計提案 · Trace: schedule.test.mjs event shape → projection.mjs (absent; interfaces.md lists no projection section) → periods/annual/negativePeriods. Options: (A) pure bucket-by-month module consuming expanded events; (B) projection calls expandSchedule. Choose A: smallest, reversible, independently testable; downside: caller must expand first. No storage → no interrupted-save risk; invalid range throws before compute (ledger pattern, architecture.md). Steps: validate range; bucket+filter optional; carry balance; annual totals; negativePeriods; node --test. Surface conflict: product-brief 「不要默認缺失金額為零」 vs initialBalance=0 default — owner criteria prevail. Affected docs: interfaces.md, capabilities.md, architecture.md. No docs/INDEX.md supplied.

涉及 `src/projection.mjs`。以最新原始碼及已確認決策為準。

## ns21-cli-3-50b77a / cli

設計提案 · Root cause: src/cli.mjs runCli builds messages only from parsed.message, never store.load, so turn 2 starts empty (acceptance 4). Options: alter onboard contract vs cli-only restore; choose cli-only—smallest, reversible; platform.test.mjs shows onboard({messages,sessionId}) accepts prior messages and store.load returns persisted roles. Steps: validate slug→store.load(sessionId)→pass history before new user msg→rebuild same-session profile→regression: turn-2 get_profile returns m1/e1. Trade-off: depends on platform honoring history; revisit if onboard ignores it. Docs: architecture.md, interfaces.md, capabilities.md; decisions.md blocks acceptance. Rule: owner criteria prevail. usageGuide: test:once mode runs agent, prints output and persists session

涉及 `src/cli.mjs`。以最新原始碼及已確認決策為準。

## ns21-platform-4-616465 / platform

設計提案 · Trace: SYSTEM_PROMPT (src/platform.mjs) is the sole in-contract lever; agentloop feeds {error} JSON on tool failure (agentloop.test.mjs); profile.audit flags missing data (profile.test.mjs). Option A: append 3 mandatory rules + INCOME/EXPENSE_CATEGORIES from ledger.mjs. Option B: config-driven prompt. Choose A: smallest, reversible, no interface change. Trade-off: prompt-only cannot guarantee live compliance; owner gate required (decisions.md). Steps: edit SYSTEM_PROMPT array, add systemPrompt regression assertion, run node --check + src/platform.test.mjs. Docs: architecture.md, interfaces.md, decisions.md. usageGuide: test:end to end: natural language onboarding fills profile and asks for missing data

涉及 `src/platform.mjs`。以最新原始碼及已確認決策為準。

## ns21-platform-6-b5c2a7 / platform

設計提案 · SCOPE_CHANGE: criterion 5 needs the replayable case in src/platform.test.mjs, per docs/living/architecture.md owner decision: assert calculate('840000-204000')===636000, '1000/40'===25, '1/0' and 'abc'→{error}, plus rule-8 assertion; keep the two e2e tests and onboardtools' pinned 8-tool order unchanged; update docs/living/interfaces.md. src/platform.mjs already meets criteria 1–4 (calculate + rule 8). Fallback if expansion denied: export runAcceptanceCases() from platform.mjs for runner execution. usageGuide: test:end to end: natural language onboarding fills profile and asks for missing data

涉及 `src/platform.mjs`。以最新原始碼及已確認決策為準。

## ns21-provider-1-d6ec19 / provider

設計提案 · Contract traced: src/provider.mjs chat passes tools through unchanged; src/provider.test.mjs fixes body {model,messages,tools} with tools:\[{type:'function'}\] already typed. Option A (provider wraps tools) breaks that test and the binding body shape. Option B (keep pass-through; registry/agentloop emits OpenAI function definitions) is smallest, reversible, contract-preserving. QA 500 is untrusted; no owner criterion mandates serialization. Steps: confirm registry tool shape upstream; keep existing tests green; live-model check as manual owner gate per docs/product-brief.md. Docs affected: docs/living/architecture.md (boundary decision), docs/living/interfaces.md (unchanged exports).

涉及 `src/provider.mjs`。以最新原始碼及已確認決策為準。

## ns21-provider-2-d6ec19 / provider

設計提案 · Root cause: registry.list() defs lack the {type:'function'} wrapper; src/provider.mjs chat passes tools through unchanged (acceptance 5). Chosen fix: normalize inside chat before stringify—wrap untyped registry defs, pass typed entries through; smallest reversible change per docs/living/architecture.md option A; downside: provider now owns registry shape. Steps: reproduce via tools/agile/provider-boundary.mjs, add both-contract tests, rerun src/provider.test.mjs. Docs affected: docs/living/decisions.md (acceptance blocked), docs/living/interfaces.md. usageGuide: test:chat builds OpenAI-compatible request and normalizes response

涉及 `src/provider.mjs`。以最新原始碼及已確認決策為準。

## ns24-edit-platform-6992563a / platform

設計提案 · Trace: cli.mjs passes history+sessionId to platform.onboard; agentloop.mjs persists assistant/tool messages; session.mjs loads them; platform.mjs keeps one fresh profile, so a new createPlatform loses m1/e1 (cli.mjs bug cli-3 assigns reload to platform). Options: replay stored toolCalls vs persist snapshot. Choose replay in onboard (platform.mjs only): load store, rebuild profile+registry, replay prior assistant toolCalls, expose via getters, then runAgent. Smallest, reversible, no new format; downside O(history) replay. Steps: replay helper, getter swap, two-runCli regression. Docs: interfaces.md, architecture.md; decisions.md blocks acceptance; INDEX.md missing. usageGuide: test:end to end: natural language onboarding fills profile and asks for missing data

涉及 `src/platform.mjs`。以最新原始碼及已確認決策為準。
