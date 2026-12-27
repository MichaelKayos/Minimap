/**
 * Die Umgebung eines Starts (cli-aufrufe/04, ADR 0045): was ein Weg von seiner Quelle erbt, steht im Eintrag `env` mit
 * dem Namen `*`. Eine Liste von Namen gilt ohne Rücksicht auf die Schreibung (Windows), die Schreibung der Quelle
 * bleibt; `present` erbt alles. Auf keinem Weg erbt der Prozess die Kennungen einer fremden Session
 * (`withoutForeignSession`, security/12). Darüber legen sich die Zusatz- und Protokollvariablen des Aufrufs
 * (`CallPlan.env`). Bei Codex und Antigravity baut `launchEnvironment` die Umgebung, für Starts und Proben; bei Claude
 * löst die Plattform Programm und Umgebung zusammen auf und wendet die Allowlist selbst an (`printEnvironment`, ADR 0007).
 *
 * Unter Windows zählt die Schreibung eines Namens nicht. Bekäme ein Prozess `Path` und `PATH`, nähme Node die nach dem
 * Alphabet erste, gleich welche Schicht sie setzte. Darum legt jede Stelle, an der die Umgebung eines Aufrufs fertig
 * wird, die Schichten mit `layeredVariables` übereinander.
 */
import { cliCallPath } from './catalog'
import { withoutForeignSession } from './foreign-session'
import type { CallPlan } from './types'

type Source = Readonly<Record<string, string | undefined>>

/**
 * Schichten von Variablen in einer Umgebung; die spätere gewinnt. `windows`: ohne Rücksicht auf die Schreibung, der
 * Name bleibt wie in der ersten Schicht, die ihn nennt (so macht es auch Windows). Eine überschriebene Variable rückt
 * ans Ende: Eine Schicht mit mehreren Schreibungen, wie `CallPlan.env`, behält damit ihre Folge.
 */
export function layeredVariables(windows: boolean, ...layers: readonly Source[]): Record<string, string> {
  const merged = new Map<string, [name: string, value: string]>()
  for (const [name, value] of layers.flatMap((layer) => Object.entries(layer))) {
    if (value === undefined) continue
    const key = windows ? name.toUpperCase() : name
    const known = merged.get(key)?.[0] ?? name
    merged.delete(key)
    merged.set(key, [known, value])
  }
  return Object.fromEntries(merged.values())
}

/** Was ein Weg erbt: der Wert seines Eintrags `*` (`present`: alles, eine Liste: nur diese Namen), sonst nichts. */
export const inheritance = (pathId: string) =>
  cliCallPath(pathId)?.entries.find((entry) => entry.kind === 'env' && entry.name === '*')?.default

function inheritedVariables(pathId: string, source: Source): Source {
  const inherit = inheritance(pathId)
  const own = withoutForeignSession(source)
  if (inherit === 'present') return own
  if (typeof inherit !== 'object') return {}
  const names = new Set([inherit.value].flat().map((name) => name.toUpperCase()))
  return Object.fromEntries(Object.entries(own).filter(([name]) => names.has(name.toUpperCase())))
}

/** Die Umgebung des Prozesses: das Geerbte aus `source`, darüber die Variablen des Aufrufs. */
export const launchEnvironment = (
  plan: Pick<CallPlan, 'path' | 'env'>,
  source: Source,
  windows: boolean
): Record<string, string> => layeredVariables(windows, inheritedVariables(plan.path, source), plan.env)
