/**
 * Adapter „Lokale Tür“, Seite der App (agenten-zugriff/16, Nachtrag zu ADR 0024): lauscht über `../pipe-lines.ts`
 * und schreibt die Adresse in die Datei der Tür unter den Nutzerdaten.
 *
 * - **Windows:** eine benannte Pipe `\\.\pipe\minimap-agent-api-<uuid>`, je Start ein neuer zufälliger Name. Node
 *   setzt keine eigene Zugriffsliste (Vorgabe von Windows: Lesen für Everyone und ANONYMOUS LOGON); im Zusammenbau
 *   setzt `access` (`pipe-access.ts`) sie gleich nach dem Lauschen auf das eigene Konto, ohne Zugriff über das Netz.
 *   libuv legt die erste Instanz mit `FILE_FLAG_FIRST_PIPE_INSTANCE` an.
 * - **macOS, Linux:** ein Socket 0600 in einem neuen Ordner 0700 unter dem Temp-Ordner (kurzer Pfad, Grenze etwa
 *   104 Zeichen), wie die Pipe des Studios.
 *
 * Wer etwas darf, sagen die Tokens in der Anfrage, nicht die Tür (`src/main/agent-api/door.ts`).
 */
import { readFileSync, rmSync } from 'node:fs'
import { chmod, mkdir, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { AGENT_DOOR_MAX_LINE } from '../../../shared/agent-api/door-frames'
import type { AgentDoorClosedReason } from '../../../shared/agent-api/door-state'
import type { AgentDoorHost, AgentDoorListener } from '../../ports/agent-api-door'
import type { PlatformId } from '../../ports/host-platform'
import { listenForLines, reserveLineAddress } from '../pipe-lines'
import { ownerOnlyPipeAccess, type PipeAccess } from './pipe-access'

interface AgentDoorHostOptions {
  /** Die Datei der Tür (`userData/agent-api/door.json`). */
  file: string
  system: PlatformId
  /**
   * Schützt die Pipe nach dem Lauschen, bevor eine Anfrage gilt und die Datei entsteht; scheitert es, öffnet die Tür
   * nicht. Der Zusammenbau gibt unter Windows `ownerOnlyPipeAccess` (16.4); Tests ohne bleiben bei der Vorgabe.
   */
  access?: PipeAccess
}

/** Windows weist `rename` ab (EPERM, EBUSY), solange ein anderer die Datei gerade liest; dann kurz erneut. */
async function renameWithRetry(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await rename(from, to)
      return
    } catch (error) {
      if (attempt >= 5) throw error
      await new Promise((resolve) => setTimeout(resolve, 20 * attempt))
    }
  }
}

/** Schreibt die Datei der Tür neu, über eine Zwischendatei; Ordner 0700, Datei 0600. */
async function writeDoorFile(file: string, address: string): Promise<boolean> {
  try {
    await mkdir(dirname(file), { recursive: true, mode: 0o700 })
    const partial = `${file}.part`
    await writeFile(partial, JSON.stringify({ address }), { mode: 0o600 })
    await chmod(partial, 0o600)
    await renameWithRetry(partial, file)
    return true
  } catch {
    return false
  }
}

/**
 * Löscht die Datei nur, wenn sie noch diese Tür nennt (ein späterer Start hat sie vielleicht neu geschrieben).
 * Synchron: Beim Beenden endet der Prozess gleich danach.
 */
function removeDoorFile(file: string, address: string): void {
  try {
    if (readFileSync(file, 'utf8') === JSON.stringify({ address })) rmSync(file, { force: true })
  } catch {
    // Keine Datei, oder sie ist schon weg.
  }
}

/** Die Tür der App: unter Windows mit der Zugriffsliste nur für das eigene Konto (16.4), sonst Socket 0600. */
export function agentDoorOptions(file: string, system: PlatformId): AgentDoorHostOptions {
  return { file, system, ...(system === 'win32' && { access: ownerOnlyPipeAccess() }) }
}

export function agentDoorHost({ file, system, access }: AgentDoorHostOptions): AgentDoorHost {
  const names = { system, pipeName: 'minimap-agent-api', folderPrefix: 'minimap-door', socketName: 'door.sock' }
  // Die Adresse steht fest, bevor die Tür lauscht (P2-8); `open` lauscht genau dort.
  const at = reserveLineAddress(names)
  return {
    address: at.address,
    async open(answer): Promise<AgentDoorListener | { reason: AgentDoorClosedReason }> {
      // `listenForLines` sagt nur „nicht offen“; ob es an der Zugriffsliste lag, merkt sich die Hülle um `access`.
      let unsecured = false
      const secure =
        access &&
        (async (address: string) => {
          const safe = await access(address).catch(() => false)
          unsecured = !safe
          return safe
        })
      const listening = await listenForLines({
        ...names,
        at,
        ...(secure && { secure }),
        maxLine: AGENT_DOOR_MAX_LINE,
        accept: () => ({ receive: answer })
      })
      if (!listening) return { reason: unsecured ? 'access-list-failed' : 'listen-failed' }
      const { address, close } = listening
      if (!(await writeDoorFile(file, address))) {
        close()
        return { reason: 'file-failed' }
      }
      return {
        address,
        dispose() {
          close()
          removeDoorFile(file, address)
        }
      }
    }
  }
}
