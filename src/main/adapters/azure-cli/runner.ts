/**
 * Was der lesende und der schreibende Adapter teilen (azure-devops/10): das Programm, die Umgebung, die Zahl der Aufrufe
 * zugleich und die privaten Dateien für Bodys. Beide nutzen denselben Läufer, sonst räumte einer die Datei weg, die der
 * andere gerade braucht.
 */
import { homedir } from 'node:os'
import type { PlatformId } from '../../ports/host-platform'
import { createBodyFiles } from './body-file'
import { azEnvironment, azProgram, type AzProgram } from './program'
import { runAz, type AzRun } from './run'
import { createSlots } from './slots'

/** Je Aufruf. */
const TIMEOUT_MS = 90_000
const READS_AT_ONCE = 2

export interface AzureCliOptions {
  /** Ein eigener Ordner unter den App-Daten für die Bodys der Aufrufe; sein Inhalt gehört nur diesem Läufer. */
  bodyFolder: string
  env?: Readonly<Record<string, string | undefined>>
  home?: string
  /** Im Test der Ersatz für `az`. */
  program?: () => AzProgram | undefined
  timeoutMs?: number
}

export interface AzRunner {
  /** Ein Aufruf mit JSON als Ausgabe, sobald ein Platz frei ist. */
  run(args: readonly string[], signal: AbortSignal): Promise<AzRun>
  /**
   * Wie `run`, für schreibende Aufrufe: einer zugleich auf einem eigenen Platz. Er wartet nicht hinter einem Abgleich,
   * denn das Konto ist kurz vorher geprüft und soll beim Schreiben noch gelten.
   */
  write(args: readonly string[], signal: AbortSignal): Promise<AzRun>
  withBody: ReturnType<typeof createBodyFiles>
}

export function createAzRunner(system: PlatformId, options: AzureCliOptions): AzRunner {
  const { env = process.env, home = homedir(), timeoutMs = TIMEOUT_MS } = options
  const program = options.program ?? (() => azProgram(system, env, home))
  const inLane =
    (slot: ReturnType<typeof createSlots>): AzRunner['run'] =>
    async (args, signal) => {
      const az = program()
      if (!az) return { reason: 'program-missing' }
      const run = await slot(signal, () =>
        runAz(az, [...args, '--output', 'json'], { system, cwd: home, env: azEnvironment(env), signal, timeoutMs })
      )
      return run ?? { reason: 'cancelled' }
    }
  return {
    run: inLane(createSlots(READS_AT_ONCE)),
    write: inLane(createSlots(1)),
    withBody: createBodyFiles(options.bodyFolder)
  }
}

export function parsedJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Azure DevOps als Empfänger des Tokens, für `az rest`; dieselbe Kennung nutzt die Erweiterung. */
export const AZURE_DEVOPS_RESOURCE = '499b84ac-1321-427f-aa17-267ca6975798'
export const API_VERSION = '7.1'
