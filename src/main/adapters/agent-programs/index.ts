/**
 * Der Port `AgentPrograms` (cli-aufrufe/07, ADR 0045): die eine automatische Suche je Anbieter und die Probe
 * `--version` aus dem Katalog. Claude sucht die Plattform (Login-Shell unter macOS und Linux, ADR 0007; `claude.exe`
 * vor `.cmd` unter Windows). Codex und `agy` liegen im PATH der Benutzerumgebung (unter macOS und Linux der der
 * Login-Shell) und in den Ordnern, in die ihre Installation sie legt (`search` der Tabelle in
 * `shared/cli-calls/providers.ts`); ein relativer Eintrag im PATH zählt nie, der Arbeitsordner kann zu einem fremden
 * Projekt gehören.
 *
 * Die Proben laufen, wie die Wege ihres Anbieters starten (cli-aufrufe/49): Claude über `printClaude` der Plattform mit
 * gefilterter Umgebung, Codex in Minimaps Profil statt in dem des Nutzers, `agy` mit der Grundumgebung der
 * Plattform (cli-aufrufe/52), unter macOS und Linux der der Login-Shell.
 */
import { execFile } from 'node:child_process'
import { constants } from 'node:fs'
import { access, mkdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { promisify } from 'node:util'
import { launchEnvironment } from '../../../shared/cli-calls/environment'
import { composeProbe, helpCallOf } from '../../../shared/cli-calls/probe'
import { CLI_PROVIDERS, type ProgramProvider, type ProgramSearchFacts } from '../../../shared/cli-calls/providers'
import type { PathOverrides } from '../../../shared/cli-calls/types'
import type { AgentPrograms } from '../../ports/agent-cli'
import type { HostPlatform, PlatformId } from '../../ports/host-platform'
import { programLaunch } from './batch-launch'

type ProgramPlatform = Pick<HostPlatform, 'id' | 'shellVariables' | 'locateClaude' | 'printClaude' | 'agentEnvironment'>

/** Ein Ordner der Tabelle auf diesem Rechner; `undefined`, wenn seine Variable fehlt. */
function folderOf(folder: string, home: string): string | undefined {
  const [, name, rest = ''] = /^%(\w+)%(.*)$/.exec(folder) ?? []
  if (name === undefined) return folder.startsWith('~') ? join(home, folder.slice(1)) : folder
  const base = process.env[name]
  return base ? join(base, rest) : undefined
}

const systemOf = (id: PlatformId) => (id === 'win32' ? 'win32' : 'posix')

async function isProgram(file: string, id: PlatformId): Promise<boolean> {
  try {
    await access(file, id === 'win32' ? constants.F_OK : constants.X_OK)
    return (await stat(file)).isFile()
  } catch {
    return false
  }
}

async function pathOf(platform: ProgramPlatform): Promise<string> {
  const fallback = process.env['PATH'] ?? ''
  const found = await platform.shellVariables(['PATH']).catch(() => ({ PATH: fallback }))
  return found.PATH ?? fallback
}

async function search(platform: ProgramPlatform, facts: ProgramSearchFacts, home: string) {
  const separator = platform.id === 'win32' ? ';' : ':'
  const fromPath = (await pathOf(platform)).split(separator).map((entry) => entry.trim())
  const system = systemOf(platform.id)
  const install = facts.folders[system].flatMap((folder) => folderOf(folder, home) ?? [])
  const ordered = facts.foldersFirst ? [...install, ...fromPath] : [...fromPath, ...install]
  const folders = [...new Set(ordered)].filter(isAbsolute)
  for (const folder of folders)
    for (const name of facts.files[system]) {
      const file = join(folder, name)
      if (await isProgram(file, platform.id)) return file
    }
  return undefined
}

type Probe = ReturnType<typeof composeProbe>

/**
 * Eine Batch-Datei von `agy` startet ohne `cmd.exe` über ihr Ziel (ADR 0007, Q30, `batch-launch.ts`); ohne lesbares
 * Ziel antwortet sie nicht und ist `program-incompatible`. Ein Anbieter ohne `.cmd` in der Tabelle (Codex) startet nur
 * direkt: Seine Wege kennen keine Batch-Datei, auch ein `codex.cmd` antwortet nicht.
 */
function launchOf(provider: ProgramProvider, file: string, id: PlatformId, args: readonly string[]) {
  const { search } = CLI_PROVIDERS[provider].program
  const batch = search === 'platform' || search.files.win32.some((name) => name.endsWith('.cmd'))
  return batch ? programLaunch(file, args, id) : { file, args: [...args] }
}

const PROBE_TIMEOUT_MS = 10_000
const OUTPUT_LIMIT = 131072

/** Eine Probe über die Plattform (Claude), mit genau dieser Datei; `undefined`, wenn sie nicht durchlief. */
async function runClaudeProbe(platform: ProgramPlatform, file: string, probe: Probe): Promise<string | undefined> {
  if ('reason' in probe || !platform.printClaude) return undefined
  let text = ''
  const result = await platform.printClaude(
    probe.args,
    {
      ...(Object.keys(probe.env).length && { env: probe.env }),
      program: file,
      stdin: probe.stdin,
      deadline: Date.now() + PROBE_TIMEOUT_MS,
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS)
    },
    (part) => {
      if (text.length <= OUTPUT_LIMIT) text += part.slice(0, OUTPUT_LIMIT + 1)
    }
  )
  return 'reason' in result || result.exitCode !== 0 || text.length > OUTPUT_LIMIT ? undefined : text
}

/** Eine Probe, die der Adapter selbst startet; `undefined`, wenn sie sich nicht zusammensetzen lässt oder nicht durchlief. */
async function runProbe(
  provider: ProgramProvider,
  file: string,
  probe: Probe,
  { id, agentEnvironment }: Pick<ProgramPlatform, 'id' | 'agentEnvironment'>,
  cwd: string | undefined
): Promise<string | undefined> {
  const launch = 'reason' in probe ? undefined : launchOf(provider, file, id, probe.args)
  if ('reason' in probe || !launch) return undefined
  try {
    if (cwd !== undefined) await mkdir(cwd, { recursive: true })
    const { stdout } = await promisify(execFile)(launch.file, launch.args, {
      env: launchEnvironment(probe, await agentEnvironment(false), id === 'win32'),
      ...(cwd !== undefined && { cwd }),
      windowsHide: true,
      timeout: PROBE_TIMEOUT_MS
    })
    return String(stdout)
  } catch {
    return undefined
  }
}

export function agentPrograms(
  platform: ProgramPlatform,
  home: () => string = homedir,
  /** Minimaps Profil von Codex: `CODEX_HOME` und Ordner seiner Proben, ohne Anmeldung. */
  codexProfile?: string
): AgentPrograms {
  function run(provider: ProgramProvider, file: string, call: string, overrides: PathOverrides = {}) {
    const profile = provider === 'codex' ? codexProfile : undefined
    const env = profile === undefined ? undefined : { CODEX_HOME: profile, ACCESS_TOKEN: '' }
    const probe = composeProbe(provider, call, overrides, env)
    return CLI_PROVIDERS[provider].program.search === 'platform'
      ? runClaudeProbe(platform, file, probe)
      : runProbe(provider, file, probe, platform, profile)
  }
  return {
    async find(provider, given) {
      const facts = CLI_PROVIDERS[provider].program.search
      if (facts === 'platform') return platform.locateClaude(given)
      const file = await search(platform, facts, home())
      return file ? { file } : undefined
    },
    version: (provider, file, overrides) => run(provider, file, 'version', overrides),
    help: (provider, file, path, overrides) => run(provider, file, helpCallOf(provider, path), overrides),
    async identity(file) {
      const info = await stat(file).catch(() => undefined)
      return info?.isFile() ? JSON.stringify([file, info.ino, info.size, info.mtimeMs, info.ctimeMs]) : undefined
    }
  }
}
