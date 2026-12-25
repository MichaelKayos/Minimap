/**
 * Aus welcher Umgebung der Mensch dem mitgelieferten Agenten schrieb (agents-actors-and-personas/71, E250): Ein Worktree
 * teilt sich die Chats mit seinem Hauptordner, der Agent handelt aber in der Umgebung des Fensters, in dem die Nachricht
 * entstand. Der Koordinator hält sie fest, bevor die Nachricht im Chat steht. Den Ordner nennt das Fenster im
 * Hauptprozess, nicht die Oberfläche.
 *
 * Eigenes Journal im Profil (`inbox-environment`), nicht die Datei der Nachricht: Die lesen andere Programme und Rechner,
 * ein Pfad dieses Rechners gehört nicht hinein. Und nicht der Abgleich (`checkpoint.ts`): Eine ältere Fassung hielte ihn
 * mit einem neuen Feld für beschädigt.
 */
import * as v from 'valibot'
import { inboxIdSchema } from '../../shared/agent-inbox/model'
import { INBOX_OWNER } from '../../shared/agent-inbox/questions'
import { SHIPPED_AGENT_ADDRESS } from '../../shared/agent-profiles/shipped-agent'
import { absolutePathSchema, type AbsolutePath } from '../../shared/brands'
import { parsedJson } from '../../shared/workflow/repo-config'
import type { JournalRefusal, OpenInboxJournal } from '../ports/inbox-journal'
import type { PublicationRequest } from './publication'

const entrySchema = v.object({ version: v.literal(1), messageId: inboxIdSchema, environment: absolutePathSchema })

/** Nur der mitgelieferte Agent handelt in der Umgebung des Fensters; für andere Empfänger entsteht keine Zeile. */
export const needsEnvironment = ({ actor, to }: Pick<PublicationRequest, 'actor' | 'to'>): boolean =>
  actor === INBOX_OWNER && to.includes(SHIPPED_AGENT_ADDRESS)

export function messageEnvironments(open: OpenInboxJournal) {
  return {
    async remember(root: AbsolutePath, messageId: string, environment: AbsolutePath): Promise<boolean> {
      const journal = await open(root)
      if ('reason' in journal) return false
      try {
        return 'ok' in (await journal.append(JSON.stringify({ version: 1, messageId, environment })))
      } finally {
        await journal.close()
      }
    },
    /** Je Nachricht ihre Umgebung. Eine Nachricht aus einer älteren Fassung oder von außen hat keine. */
    async read(root: AbsolutePath): Promise<{ value: ReadonlyMap<string, AbsolutePath> } | JournalRefusal> {
      const journal = await open(root)
      if ('reason' in journal) return journal
      const found = new Map<string, AbsolutePath>()
      for (const line of journal.lines) {
        const entry = v.safeParse(entrySchema, parsedJson(line))
        if (entry.success) found.set(entry.output.messageId, entry.output.environment)
      }
      await journal.close()
      return { value: found }
    }
  }
}
