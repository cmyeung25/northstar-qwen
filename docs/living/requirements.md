<!-- northstar-living-v1 -->
# 產品需求與驗收條件

自動維護。人手規格請放在 docs/reference/。

## northstar-core / members

- createMember validates {id (slug pattern ^\[a-z\]\[a-z0-9-\]{0,49}$), name (non-blank string), birthYear (integer 1900-2200), role (default 'other', one of self/spouse/child/dependent/other)} and returns the member object.
- ageAt(member, year) returns year minus birthYear; non-integer year throws.
- isSalaryActive(member, year, config) is true while member age is below retirementAge (default 65, configurable positive integer).
- isEducationActive(member, year, config) is true for ages from educationStartAge (default 3) up to educationEndAge-1 (default 18); invalid config (start  = end) throws.

## northstar-core / money

- createMoney({baseCurrency='HKD', rates={}}) exposes baseCurrency and toBase(amount, code), convert(amount, from, to), round(n).
- toBase converts via rates\[code\]; base currency passes through unchanged; unknown currency throws /Unknown currency/; non-finite amount or empty currency throws.
- convert routes through the base currency (amount \* rate\[from\] / rate\[to\]); same currency returns the amount unchanged; unknown currency throws.
- round(n) rounds half away from zero to exactly 2 decimal places: 2.675 -  2.68, -2.675 -  -2.68, 0.125 -  0.13.

## northstar-core / ledger

- createLedger().addEntry validates and stores cashflow entries with deterministic ids e1, e2, ...; optional and approximate default false, note defaults to empty string.
- kind must match category: salary and non_salary_income are income-only; food, transport, travel, education, loan_payment, regular_investment, housing, insurance, tax, other are expense-only (export INCOME_CATEGORIES and EXPENSE_CATEGORIES).
- amount must be finite and greater than 0; currency must be a non-empty string.
- mode one_off requires date {year, month 1-12}; mode recurring requires schedule {frequency:'monthly'} or {frequency:'annual', month 1-12}; other mode values throw.
- listEntries filters by memberId, category and kind; entries() returns all; removeEntry(id) returns true/false.

## northstar-core / schedule

- expandSchedule({members, ledger, money, from, to}) returns events sorted by year then month, each shaped {year, month, kind, category, memberId null, amount (in base currency), entryId, optional, approximate, oneOff}.
- Monthly salary events fire only while the member is salary-active (retirement gate); monthly education events only while the member is education-active (age gate); other monthly entries fire every month in range.
- Annual entries fire once per year in schedule.month; one_off entries fire in their date month when inside the range.
- Amounts are converted via money.toBase; salary or education for an unknown member throws; invalid range or month throws.

## northstar-core / projection

- projectCashflow({events, from, to, initialBalance=0, includeOptional=true}) returns periods \[{year, month, income, expense, net, balance}\] with balance carried across months, annual \[{year, income, expense, net, endingBalance}\] and negativePeriods \[{year, month, balance}\].
- includeOptional=false excludes events with optional:true. No rounding inside the engine.
- Invalid range throws.

## northstar-core / networth

- loanPayment(principal, annualRatePercent, years) implements standard amortization P\*r/(1-(1+r)^-n) with r = rate/12/100, n = years\*12; zero rate splits principal by month count; invalid input throws.
- loanBalanceAt(loan, monthsElapsed) returns the outstanding balance after that many monthly payments: 0 returns principal, full term returns approximately 0, out-of-range throws.
- netWorth({assets, liabilities, money}) converts every item via money.toBase and returns {assets, liabilities, net}; negative values throw.
- netWorthSeries({assets, loans, start, months, money}) returns monthly {year, month, assets, liabilities, net} with correct year rollover; a loan contributes only from its start month onward (monthsElapsed = whole months since loan.start).

## northstar-core / assessment

- savingsRate(projection) returns (totalIncome - totalExpense) / totalIncome over projection.periods, or null when total income is 0.
- categoryBreakdown(events) sums expense amounts by category; memberBreakdown(events) nets income minus expense per memberId with unassigned events under 'household'.
- upcomingOneoffs(events, {fromYear, fromMonth, horizonMonths}) returns one-off expense events inside \[from, from + horizonMonths) sorted by date.
- scenarioComparison({events, from, to}) uses projectCashflow and returns {withOptional: {endingBalance}, withoutOptional: {endingBalance}, delta} where delta = withOptional - withoutOptional.

## northstar-core / provider

- createProvider({baseUrl, model, apiKey?, transport}) exposes chat({messages, tools?}) which POSTs JSON {model, messages, tools?} to baseUrl + '/chat/completions' with content-type application/json and authorization Bearer apiKey when apiKey is set; tools omitted when empty.
- chat returns {content, toolCalls: \[{id, name, arguments (parsed object)}\]} from choices\[0\].message; malformed response or invalid tool argument JSON throws ProviderError.
- parseReactToolCall(text) returns {name, arguments} from the first ```tool fenced block, null when absent, and throws ProviderError when the block is malformed or missing name.

## northstar-core / toolregistry

- register({name, description, parameters, handler}) enforces unique valid names; list() returns \[{name, description, parameters}\] in registration order.
- dispatch({name, arguments}) validates known tool, object arguments and required parameter keys, calls the handler, and logs {seq, name, arguments, ok, result error} for every call including unknown-tool failures; handler errors are logged then rethrown.
- createToolRegistry({onCall}) invokes onCall(entry) after every dispatch.

## northstar-core / session

- createSessionStore({dir}) persists messages as JSONL files named  sessionId .jsonl; session ids must match ^\[a-z\]\[a-z0-9-\]{0,49}$ and roles must be system/user/assistant/tool, otherwise SessionError is thrown.
- append(sessionId, message) returns {seq, ...message} with per-session increasing seq (continues across store instances); load(sessionId) returns entries in order, empty array when missing, skips blank lines and throws SessionError on corrupt JSON.
- listSessions() returns sorted session ids.

## northstar-core / agentloop

- runAgent({provider, registry, systemPrompt, messages, store?, sessionId?, maxSteps=8}) calls provider.chat with the system prompt first and registry.list() as tools; empty systemPrompt throws.
- Tool calls are appended as an assistant message, then one {role:'tool', tool_call_id, content} per call carrying JSON of the dispatch result, or {error} JSON when dispatch throws; the loop ends with stopReason 'final' on a response without tool calls or 'max_steps' after maxSteps provider calls; steps counts provider calls.
- When store and sessionId are given, every message appended by the loop is persisted (incoming user messages are not).

## northstar-core / profile

- createProfile({baseCurrency='HKD', rates={}, config?}) wraps members, ledger and money (exposed as .money) and provides addMember (unique ids), setIncome (existing member only, currency defaults to base currency with currencyAssumed flag), addExpense (expense categories only; mode monthly/annual/one_off maps to ledger shapes), addLoan (validated through loanPayment), addAsset, setBaseCurrency, setRates, getProfile.
- audit() returns {complete, missing} flagging: no members; self/spouse members without salary income (with memberId); no expense entries; entries with currencyAssumed (field currency_confirmation); entries with category 'other' (field expense_category). Every missing item carries a non-empty Traditional Chinese question string.

## northstar-core / onboardtools

- registerOnboardTools({registry, profile}) registers exactly these tools in this order with descriptions and parameter schemas: add_member (required name, birth_year), set_income (required member_id, amount), add_expense (required category, amount, mode), add_loan (required start, principal, annualRatePercent, years), add_asset (required name, value), set_base_currency (required code), get_profile, audit_profile.
- add_member generates deterministic ids m1, m2, ...; handlers write through to the profile and return JSON-serializable results ({id, name}, {entry_id}, the audit object, or the profile object).

## northstar-core / platform

- createPlatform({baseCurrency?, rates?, config?, sessionDir}) wires profile, tool registry with onboard tools and session store, and exposes {profile, registry, store, systemPrompt, onboard, analyze}.
- systemPrompt is a thin Traditional Chinese financial-planner persona that instructs the LLM to use tools, never invent numbers and ask for missing data.
- onboard({provider, messages, sessionId}) runs runAgent with that system prompt, the onboard registry and the session store.
- analyze({from, to, includeOptional?}) expands the schedule, appends monthly loan payment expense events (category loan_payment, amount = loanPayment converted to base), and returns {periods, annual, negativePeriods, networthSeries, savingsRate, categoryBreakdown, memberBreakdown, scenarios} combining projection, netWorthSeries, assessment and scenarioComparison.

## northstar-core / cli

- async runCli({argv, provider, platform, log?}) supports --help (prints usage, never calls the provider) and --mode once --message  text  \[--session  safe-slug \]; unknown flags, unknown mode, missing message and invalid session ids throw.
- once mode persists the incoming user message when --session is given, runs platform.onboard, prints each assistant content through log, and returns {exitCode: 0, output, messages}.
- Running cli.mjs as a program wires a provider from NS_PROVIDER_BASE_URL (default https://qwen4.localhost:1355/v1) and NS_PROVIDER_MODEL (default qwen4) with createPlatform({sessionDir: '.agile/sessions'}); this top-level path must not run on import.
