/**
 * Was die Login-Shell unter macOS über `claude` weiß (ADR 0007): wo das
 * Programm liegt und welche Variablen exportiert sind. Einmal gelesen, danach
 * startet die App `claude` direkt.
 */
import { posix } from 'node:path'
import { withoutForeignSession } from '../../../shared/cli-calls/foreign-session'

export type ClaudeRuntime =
  /** Ein Programm: direkt starten. */
  | { kind: 'direct'; file: string; env: Record<string, string> }
  /** Ein Alias, eine Funktion o. Ä.: weiter über die Login-Shell. */
  | { kind: 'shell'; reason: string; env: Record<string, string> }
  | { kind: 'missing'; env: Record<string, string> }

/**
 * Art (`whence -w`), Pfad des Programms (`whence -p`) und alle exportierten
 * Variablen, getrennt durch Nullzeichen. `env -0` kennt macOS nicht.
 */
export const RESOLVE_SCRIPT = [
  'whence -w claude',
  "printf '\\0'",
  'whence -p claude',
  "printf '\\0'",
  'for minimap_name in ${(k)parameters[(R)*export*]}; do printf \'%s=%s\\0\' "$minimap_name" "${(P)minimap_name}"; done'
].join('\n')

/**
 * Dasselbe für bash (Linux): `type -t` sagt `file` statt `command` und nichts
 * statt `none`, darum die Übersetzung in die Wörter von `whence -w`. Exportierte
 * Variablen gibt `env -0` aus (GNU coreutils), `_` filtert `parseClaudeRuntime`.
 */
export const BASH_RESOLVE_SCRIPT = [
  'minimap_kind=$(type -t claude)',
  'case $minimap_kind in file) minimap_kind=command ;; "") minimap_kind=none ;; esac',
  'printf \'claude: %s\' "$minimap_kind"',
  "printf '\\0'",
  'type -P claude',
  "printf '\\0'",
  'env -0'
].join('\n')

/** Gehören der Shell selbst und nicht zu `claude`. */
const SHELL_OWN = new Set(['PWD', 'OLDPWD', 'SHLVL', '_'])

/**
 * Ob die Shell ausdrücklich sagt, dass sie `claude` nicht kennt. `parseClaudeRuntime` nimmt das auch ohne Antwort an;
 * hier zählt nur eine vollständige: die Art `none`, kein Pfad und danach die Variablen mit dem PATH.
 */
export function saysClaudeMissing(output: string): boolean {
  const [kindLine = '', pathLine = '', ...entries] = output.split('\0')
  return /(?:^|\s)claude: none\s*$/.test(kindLine) && !pathLine.trim() && entries.some((entry) => /^PATH=./.test(entry))
}

/** Die Umgebung ohne Kennungen einer fremden Session: Auch eine Startdatei der Shell kann sie setzen (security/12). */
export function parseClaudeRuntime(output: string): ClaudeRuntime {
  const [kindLine = '', pathLine = '', ...entries] = output.split('\0')
  const exported: Record<string, string> = {}
  for (const entry of entries) {
    const equals = entry.indexOf('=')
    if (equals <= 0) continue
    const name = entry.slice(0, equals)
    if (!SHELL_OWN.has(name) && !name.startsWith('minimap_')) exported[name] = entry.slice(equals + 1)
  }
  const env = withoutForeignSession(exported)
  const kind = /:\s*(\w+)\s*$/.exec(kindLine.trim())?.[1] ?? 'none'
  const file = pathLine.trim()
  if (kind === 'none') return { kind: 'missing', env }
  if (kind === 'command' && posix.isAbsolute(file)) return { kind: 'direct', file, env }
  return { kind: 'shell', reason: kind, env }
}
