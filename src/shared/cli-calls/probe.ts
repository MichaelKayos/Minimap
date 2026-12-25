/**
 * Die Probe eines Anbieters (`claude.probe`, `codex.probe`, `antigravity.probe`), wie die Vorschau sie zeigt
 * (cli-aufrufe/46): ein Aufruf ihres Wegs (`calls`) mit den gespeicherten Abweichungen und dem Kontext der
 * Vorlagenvariablen. Jede Stelle, die eine Probe startet, setzt sie hier zusammen.
 */
import type { Refused } from '../file-problem'
import { cliCallPath } from './catalog'
import { composeCall } from './compose'
import { CLI_PROVIDERS, type ProgramProvider } from './providers'
import { withCallTemplate } from './template'
import type { CallPlan, CliCallReason, PathOverrides } from './types'

/** Der Aufruf der Probe, der die Hilfe eines Wegs fragt: sein eigener (`helpCall`) oder der seines Anbieters. */
export const helpCallOf = (provider: ProgramProvider, path: string): string =>
  cliCallPath(path)?.helpCall ?? CLI_PROVIDERS[provider].program.help

export function composeProbe(
  provider: ProgramProvider,
  call: string,
  overrides: PathOverrides = {},
  /** Die Protokollvariablen des Aufrufs, etwa das Profil der Proben von Codex. */
  env?: Readonly<Record<string, string>>
): CallPlan | Refused<CliCallReason> {
  const { probe } = CLI_PROVIDERS[provider].program
  const calls = cliCallPath(probe)?.calls ?? 'single'
  const values = calls === 'single' ? undefined : calls.find((item) => item.call === call)?.values
  if (!values) return { reason: 'path-unsupported' }
  const request = withCallTemplate({ values, ...(env && { env }) }, overrides, undefined)
  return composeCall(probe, overrides, request)
}
