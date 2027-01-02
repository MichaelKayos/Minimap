/** Schickt der Inbox einen Auftrag. Bleibt offen, ob er ankam, trägt derselbe beim nächsten Mal dieselbe Kennung. */
import type { RemoteInboxRow } from '../../../../shared/remote/inbox'
import { ref } from 'vue'
import type { InboxMove } from '../../../../shared/inbox-view'
import { pendingOrder } from '../api/outcome'
import { actInInbox } from '../api/inbox'
import { useConnection } from './use-connection'

export function useInboxOrder() {
  const { send } = useConnection()
  /** Einer ist unterwegs. */
  const acting = ref(false)
  const pending = pendingOrder()

  /** `project` nur für eine neue Unterhaltung. */
  async function act(move: InboxMove, project?: string): ReturnType<typeof actInInbox> {
    const request = pending.id([project, move])
    acting.value = true
    const done = await actInInbox(send, { request, ...(project && { project }), move })
    acting.value = false
    if (done.reason !== 'uncertain') pending.clear()
    return done
  }
  return { act, acting }
}

/** Eine bestehende Hauptunterhaltung fortsetzen, sonst mit der ersten Nachricht anlegen. */
export function sendMain(
  rows: RemoteInboxRow[] | undefined,
  act: ReturnType<typeof useInboxOrder>['act'],
  project: string,
  to: string,
  body: string
) {
  const main = rows?.find((row) => row.projectId === project && row.primary && row.lead === to)
  return main
    ? act({ kind: 'send', chat: main.id, to, body })
    : act({ kind: 'begin', primary: true, to, body }, project)
}
