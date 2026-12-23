/**
 * Die Umgebung eines Starts (cli-aufrufe/04, ADR 0045): was ein Weg von seiner Quelle erbt, steht im Eintrag `env` mit
 * dem Namen `*`. Eine Liste von Namen gilt ohne Rücksicht auf die Schreibung (Windows), die Schreibung der Quelle
 * bleibt; `present` erbt alles. Darüber legen sich die Zusatz- und Protokollvariablen des Aufrufs (`CallPlan.env`).
 * Claude wendet seine Allowlist bisher auf der Plattform an (`printEnvironment`); Codex über diese Funktion.
 */
import { cliCallPath } from './catalog'
import type { CallPlan } from './types'

type Source = Readonly<Record<string, string | undefined>>

/** Was ein Weg erbt: der Wert seines Eintrags `*` (`present`: alles, eine Liste: nur diese Namen), sonst nichts. */
export const inheritance = (pathId: string) =>
  cliCallPath(pathId)?.entries.find((entry) => entry.kind === 'env' && entry.name === '*')?.default

function inheritedVariables(pathId: string, source: Source): Record<string, string> {
  const inherit = inheritance(pathId)
  const defined = Object.entries(source).filter((pair): pair is [string, string] => pair[1] !== undefined)
  if (inherit === 'present') return Object.fromEntries(defined)
  if (typeof inherit !== 'object') return {}
  const names = new Set([inherit.value].flat().map((name) => name.toUpperCase()))
  return Object.fromEntries(defined.filter(([name]) => names.has(name.toUpperCase())))
}

/** Die Umgebung des Prozesses: das Geerbte aus `source`, darüber die Variablen des Aufrufs. */
export function launchEnvironment(plan: Pick<CallPlan, 'path' | 'env'>, source: Source): Record<string, string> {
  return { ...inheritedVariables(plan.path, source), ...plan.env }
}
