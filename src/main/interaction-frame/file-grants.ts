/**
 * Freigaben für Dateikopien einer Custom-Seite (agent-driven-interactions/10, Q17, Q32, sicherheit.md
 * „Ablehnen, einmalig erlauben oder bis Widerruf für die Interaktion“): Vorgabe ist keine Freigabe. Eine
 * Entscheidung gilt nur für dieselbe Fassung, dieselbe Session und dieselbe Datei (kanonischer Pfad mit
 * Identität und Inhalt, `InteractionFileCopies.locate`); weicht eins ab, fragt der Rahmen neu. Eine einmalige Freigabe
 * wird verbraucht, bevor kopiert wird, so kann sie nie zwei Gästen dienen. Freigaben stehen nur im Speicher:
 * Nach einem Neustart (Wiederherstellung) gibt es keine alte Freigabe. Widerruf gilt ab dem nächsten Öffnen;
 * was schon kopiert ist, holt er nicht zurück.
 */
import { pageOf } from '../../shared/interactions/custom-page'
import {
  sameBinding,
  type FileAccessItem,
  type FileDecision,
  type FileRequest,
  type GrantBinding
} from '../../shared/interactions/file-access'
import type { Interaction } from '../../shared/interactions/interaction'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { InteractionFileCopies } from '../ports/interaction-packages'

interface Granted {
  decision: FileDecision
  binding: GrantBinding
}

/** Was der Nutzer tut: entscheiden oder eine Entscheidung zurücknehmen. */
type FileChoice = FileDecision | 'revoke'

const workdirOf = (interaction: Interaction): string => interaction.owner.workdir ?? interaction.owner.environmentId
const filesOf = (interaction: Interaction): readonly FileRequest[] => pageOf(interaction)?.files ?? []

export function createFileGrants(copies: Pick<InteractionFileCopies, 'locate' | 'copy'>) {
  const grants = new Map<string, Map<string, Granted>>()

  const bindingOf = (interaction: Interaction, target: string): GrantBinding => ({
    version: interaction.version,
    sessionId: interaction.owner.sessionId,
    target
  })

  /** Die gültige Entscheidung; eine, die nicht mehr passt, fällt weg. */
  function validGrant(interaction: Interaction, fileId: string, target: string | undefined): Granted | undefined {
    const granted = grants.get(interaction.id)?.get(fileId)
    if (!granted) return undefined
    if (target !== undefined && sameBinding(granted.binding, bindingOf(interaction, target))) return granted
    grants.get(interaction.id)?.delete(fileId)
    return undefined
  }

  /** Die Dateien der Seite mit Entscheidung und Zustand ihres Ziels. */
  async function items(interaction: Interaction): Promise<FileAccessItem[]> {
    const workdir = workdirOf(interaction)
    return Promise.all(
      filesOf(interaction).map(async ({ id, kind, path, purpose }) => {
        const located = await copies.locate(workdir, path)
        const target = typeof located === 'string' ? located : undefined
        const decision = validGrant(interaction, id, target)?.decision ?? 'ask'
        const state = typeof located === 'string' ? 'ok' : located.reason
        return { id, ...(kind && { kind }), path, purpose, decision, target: state }
      })
    )
  }

  /**
   * Entscheidet für eine Datei der gezeigten Fassung; `revoke` nimmt die Entscheidung zurück. Eine Datei, die
   * die Seite nicht nennt, ist `invalid_input`; eine andere Fassung oder eine Datei, die gerade nicht kopierbar
   * ist, `conflict`.
   */
  async function decide(
    interaction: Interaction,
    version: number,
    fileId: string,
    choice: FileChoice
  ): Promise<FileAccessItem[] | Refusal<'invalid_input' | 'conflict'>> {
    const request = filesOf(interaction).find((file) => file.id === fileId)
    if (!request) return refuse('invalid_input', '/fileId')
    if (interaction.version !== version) return refuse('conflict', '/version')
    const own = grants.get(interaction.id) ?? new Map<string, Granted>()
    if (choice === 'revoke') {
      own.delete(fileId)
      return items(interaction)
    }
    const target = await copies.locate(workdirOf(interaction), request.path)
    if (typeof target !== 'string') return refuse('conflict', '/fileId')
    own.set(fileId, { decision: choice, binding: bindingOf(interaction, target) })
    grants.set(interaction.id, own)
    return items(interaction)
  }

  /**
   * Kopiert die freigegebenen Dateien für einen neuen Gast: der Ordner der Kopien und die kopierten Dateien; ohne
   * Kopie `undefined`. Eine einmalige Freigabe ist danach verbraucht, auch wenn das Kopieren scheiterte.
   */
  async function provide(
    interaction: Interaction,
    instance: string
  ): Promise<{ root: string; files: FileRequest[] } | undefined> {
    const workdir = workdirOf(interaction)
    let root: string | undefined
    const files: FileRequest[] = []
    for (const request of filesOf(interaction)) {
      const located = await copies.locate(workdir, request.path)
      const target = typeof located === 'string' ? located : undefined
      // Prüfen und Verbrauchen ohne `await` dazwischen: Ein Einmalrecht dient nie zwei Gästen.
      const granted = validGrant(interaction, request.id, target)
      if (!granted || !target || granted.decision === 'deny') continue
      if (granted.decision === 'once') grants.get(interaction.id)?.delete(request.id)
      const copied = await copies.copy({ instance, fileId: request.id, workdir, path: request.path, target })
      if ('reason' in copied) continue
      root = copied.root
      files.push(request)
    }
    return root ? { root, files } : undefined
  }

  return { items, decide, provide }
}

export type FileGrants = ReturnType<typeof createFileGrants>
