<!-- northstar-living-v1 -->
# 程式介面與開發入口

自動維護。人手規格請放在 docs/reference/。

## northstar-core-s1 / members · src/members.mjs

已驗證 · 8c210b5dee2f

- export function createMember(input)
- export function ageAt(member, year)
- export function isSalaryActive
- export function isEducationActive

## northstar-core-s10 / assessment · src/assessment.mjs

已驗證 · 3e4681cfd810

- export function savingsRate(projection)
- export function categoryBreakdown(events)
- export function memberBreakdown(events)
- export function upcomingOneoffs
- export function scenarioComparison

## northstar-core-s11 / profile · src/profile.mjs

已驗證 · 584786ddbeeb

- export function createProfile

## northstar-core-s12 / agentloop · src/agentloop.mjs

已驗證 · 3b13029b3824

- export class AgentError
- export async function runAgent

## northstar-core-s13 / onboardtools · src/onboardtools.mjs

已驗證 · 8e65b724f1d7

- export function registerOnboardTools

## northstar-core-s14 / platform · src/platform.mjs

版本已變更 · 7e8e3c790f3d

- export const SYSTEM_PROMPT
- export function createPlatform
- export function runAcceptanceCases()

## northstar-core-s15 / cli · src/cli.mjs

版本已變更 · ace0153459b7

- export class CliError
- export async function runCli

## northstar-core-s2 / money · src/money.mjs

已驗證 · 33a166e5e8e2

- export function createMoney

## northstar-core-s3 / ledger · src/ledger.mjs

已驗證 · d43624fe3c24

- export const INCOME_CATEGORIES
- export const EXPENSE_CATEGORIES
- export function createLedger()

## northstar-core-s4 / provider · src/provider.mjs

版本已變更 · eeac05cf98e3

- export class ProviderError
- export function createProvider
- export function parseReactToolCall(text)

## northstar-core-s5 / toolregistry · src/toolregistry.mjs

已驗證 · 8080f992c403

- export function createToolRegistry

## northstar-core-s6 / session · src/session.mjs

已驗證 · e37ed4042ed5

- export class SessionError
- export function createSessionStore

## northstar-core-s7 / schedule · src/schedule.mjs

已驗證 · 398382928e3b

- export function expandSchedule

## northstar-core-s8 / networth · src/networth.mjs

已驗證 · 978ad6291e30

- export function loanPayment(principal, annualRatePercent, years)
- export function loanBalanceAt(loan, monthsElapsed)
- export function netWorth
- export function netWorthSeries

## northstar-core-s9 / projection · src/projection.mjs

已驗證 · b8db35e19370

- export function projectCashflow

## ns21-cli-3-50b77a / cli · src/cli.mjs

進行中 · escalated · ace0153459b7

- export class CliError
- export async function runCli

## ns21-cli-7-3c8688 / cli · src/cli.mjs

已驗證 · ace0153459b7

- export class CliError
- export async function runCli

## ns21-platform-4-616465 / platform · src/platform.mjs

版本已變更 · 7e8e3c790f3d

- export const SYSTEM_PROMPT
- export function createPlatform
- export function runAcceptanceCases()

## ns21-platform-5-6e9643 / platform · src/platform.mjs

版本已變更 · 7e8e3c790f3d

- export const SYSTEM_PROMPT
- export function createPlatform
- export function runAcceptanceCases()

## ns21-platform-6-b5c2a7 / platform · src/platform.mjs

已驗證 · 7e8e3c790f3d

- export const SYSTEM_PROMPT
- export function createPlatform
- export function runAcceptanceCases()

## ns21-provider-1-d6ec19 / provider · src/provider.mjs

版本已變更 · eeac05cf98e3

- export class ProviderError
- export function createProvider
- export function parseReactToolCall(text)

## ns21-provider-2-d6ec19 / provider · src/provider.mjs

已驗證 · eeac05cf98e3

- export class ProviderError
- export function createProvider
- export function parseReactToolCall(text)

## ns24-edit-platform-6992563a / platform · src/platform.mjs

版本已變更 · 7e8e3c790f3d

- export const SYSTEM_PROMPT
- export function createPlatform
- export function runAcceptanceCases()

## ns24-verify-cli-6992563a / cli · src/cli.mjs

版本已變更 · ace0153459b7

- export class CliError
- export async function runCli
