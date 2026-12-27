/**
 * Wo `az` liegt und in welcher Umgebung es startet (azure-devops/02). Nur feste Installationsorte: Weder das Projekt
 * noch `PATH` sind Suchpfad. Unter Windows startet Python direkt, denn `az.cmd` bräuchte eine Shell.
 */
import { statSync } from 'node:fs'
import { posix, win32 } from 'node:path'
import type { PlatformId } from '../../ports/host-platform'

type Environment = Readonly<Record<string, string | undefined>>

/** Das Programm und die Argumente vor dem eigentlichen Befehl. */
export interface AzProgram {
  file: string
  before: readonly string[]
}

const isFile = (path: string): boolean => {
  try {
    return statSync(path, { throwIfNoEntry: false })?.isFile() ?? false
  } catch {
    return false
  }
}

function places(system: PlatformId, env: Environment, home: string): string[] {
  if (system !== 'win32')
    return ['/opt/homebrew/bin/az', '/usr/local/bin/az', '/usr/bin/az', posix.join(home, 'bin', 'az')]
  return [env['ProgramFiles'], env['ProgramW6432'], env['ProgramFiles(x86)']]
    .filter((folder) => folder !== undefined && /^[a-z]:\\/i.test(folder))
    .map((folder) => win32.join(folder ?? '', 'Microsoft SDKs', 'Azure', 'CLI2', 'python.exe'))
}

export function azProgram(
  system: PlatformId,
  env: Environment,
  home: string,
  exists: (path: string) => boolean = isFile
): AzProgram | undefined {
  const file = places(system, env, home).find(exists)
  if (!file) return undefined
  // `-X utf8`: Umlaute in Ein- und Ausgabe. `-I`: ohne den Arbeitsordner und ohne `PYTHON…` aus der Umgebung.
  return { file, before: system === 'win32' ? ['-X', 'utf8', '-IBm', 'azure.cli'] : [] }
}

/** Nur diese Variablen gehen an `az`, wenn sie gesetzt sind. Keine steht je in Protokoll oder Fehlertext. */
export const AZ_ENVIRONMENT = [
  'SystemRoot',
  'WINDIR',
  'HOME',
  'USERPROFILE',
  'APPDATA',
  'LOCALAPPDATA',
  'TEMP',
  'TMP',
  'TMPDIR',
  'PATH',
  'AZURE_CONFIG_DIR',
  'AZURE_EXTENSION_DIR',
  'AZURE_DEVOPS_EXT_CONFIG_DIR',
  'DBUS_SESSION_BUS_ADDRESS',
  'XDG_RUNTIME_DIR',
  'HTTPS_PROXY',
  'NO_PROXY',
  'REQUESTS_CA_BUNDLE',
  'AZURE_DEVOPS_EXT_PAT'
] as const

/** Minimap installiert nichts nach, schickt keine Telemetrie und bekommt nur Fehler auf `stderr`. */
const FIXED = {
  AZURE_EXTENSION_USE_DYNAMIC_INSTALL: 'no',
  AZURE_CORE_COLLECT_TELEMETRY: 'no',
  AZURE_CORE_ONLY_SHOW_ERRORS: 'yes',
  AZURE_CORE_NO_COLOR: 'yes',
  AZURE_CORE_SURVEY_MESSAGE: 'no'
}

export function azEnvironment(env: Environment): Record<string, string> {
  const passed = AZ_ENVIRONMENT.flatMap((name) => {
    const value = env[name]
    return value === undefined ? [] : [[name, value] as const]
  })
  return { ...Object.fromEntries(passed), ...FIXED }
}
