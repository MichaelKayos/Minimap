/**
 * Die Aufrufe von Codex aus dem Katalog (cli-aufrufe/04, ADR 0045): App Server, Proben, Terminal und Kontingent
 * setzen Argumente und Umgebung nur noch über `composeCall` zusammen. Dazu die Probe `--help` (Q9): je Weg die Hilfe
 * seines Unterbefehls (`codex app-server --help` für Chat und Kontingent, `codex --help` für das Terminal, Q14), je
 * Programm und Stand der Datei im Speicher. Gefragt wird nur, wenn ein Weg Zusatzargumente hat; ohne lesbare Hilfe
 * gilt „nicht prüfbar“, kein `flag-unknown`. `-c`-Schlüssel prüft keine Hilfe.
 */
import { execFile } from 'node:child_process'
import { stat } from 'node:fs/promises'
import { promisify } from 'node:util'
import { codexProbeValues } from '../../../shared/cli-calls/codex'
import { composeCall } from '../../../shared/cli-calls/compose'
import { launchEnvironment } from '../../../shared/cli-calls/environment'
import { overridesNeedTemplate, withGitTemplate, type ReadBranches } from '../../../shared/cli-calls/template'
import type { CallPlan, CallRequest, CliCallReason, PathOverrides } from '../../../shared/cli-calls/types'
import type { Refused } from '../../../shared/file-problem'

type CodexPath = 'codex.chat' | 'codex.probe' | 'codex.terminal' | 'codex.quota'
type Composed = CallPlan | Refused<CliCallReason>

/** Das System des Starts, wie es `systems` im Katalog nennt. */
export const codexSystem = (platform: string) => platform + '-' + process.arch

/** Der Aufruf einer Probe mit den gespeicherten Abweichungen von `codex.probe` (Vorschau = Start); ohne Eingabe. */
export const codexProbe = (
  values: CallRequest['values'],
  env?: Record<string, string>,
  overrides: PathOverrides = {}
): Composed => composeCall('codex.probe', overrides, { values, ...(env && { env }) })

const helpCache = new Map<string, string>()

/** Die Hilfe des Unterbefehls eines Wegs; `undefined`, wenn sie sich nicht lesen lässt. */
async function codexHelp(file: string, path: CodexPath, overrides?: PathOverrides): Promise<string | undefined> {
  const probe = codexProbe(
    codexProbeValues(path === 'codex.terminal' ? 'terminal-help' : 'chat-help'),
    undefined,
    overrides
  )
  if ('reason' in probe) return undefined
  try {
    const info = await stat(file)
    const key = JSON.stringify([file, info.ino, info.size, info.mtimeMs, info.ctimeMs, probe.args])
    const known = helpCache.get(key)
    if (known !== undefined) return known
    const { stdout } = await promisify(execFile)(file, [...probe.args], {
      env: launchEnvironment(probe, process.env),
      windowsHide: true,
      timeout: 5000
    })
    const help = String(stdout)
    // Ohne ein einziges Flag ist die Ausgabe keine Hilfe; sonst wäre jedes Zusatzargument unbekannt.
    if (!/(^|\s)--?[A-Za-z]/.test(help)) return undefined
    helpCache.set(key, help)
    return help
  } catch {
    return undefined
  }
}

/** Wo ein Aufruf startet, für Vorlagenvariablen in seinen Zusätzen (cli-aufrufe/35, Q26). */
interface CodexPlace {
  cwd?: string | undefined
  branches?: ReadBranches | undefined
  /** Die gespeicherten Abweichungen von `codex.probe` für die Probe `--help`. */
  probe?: PathOverrides | undefined
}

/**
 * Setzt den Aufruf eines Wegs zusammen. Ohne Zusatzargumente und Variablen sofort, damit ein Start so synchron bleibt
 * wie bisher; mit Zusatzargumenten erst nach der Hilfe des installierten Programms, mit Variablen nach ihrem Kontext.
 */
export function codexCall(
  path: CodexPath,
  file: string,
  given: CallRequest,
  platform: string,
  place: CodexPlace = {}
): Composed | Promise<Composed> {
  const compose = ({ overrides = {}, ...perCall }: CallRequest, help?: string) =>
    composeCall(path, overrides, { ...perCall, system: codexSystem(platform), ...(help !== undefined && { help }) })
  const extra = !!given.overrides?.extra?.length
  if (!extra && !overridesNeedTemplate(given.overrides ?? {})) return compose(given)
  return Promise.all([
    withGitTemplate(path, given, place.cwd, place.branches),
    extra ? codexHelp(file, path, place.probe) : undefined
  ]).then(([request, help]) => compose(request, help))
}
