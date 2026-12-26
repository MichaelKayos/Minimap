/** Was das Handy zum Draft-PR einer Idee fragt und beauftragt (remote-control/22); die Arbeit macht `idea-publisher.ts`. */
import type { RemotePublished } from '../../shared/remote/publish'
import { nativeStatus } from '../../shared/sessions/native-session'
import type { RemoteIdeas } from '../ports/remote-control'
import type { IdeaPublisher } from './idea-publisher'
import type { NativeItem } from './sources'

/** So viele Aufträge behält der Rechner mit ihrem Ergebnis: Wer die Antwort verlor, fragt mit derselben Kennung nach. */
const REMEMBERED = 100

/** `find`: die Idee, solange ihr Projekt offen ist und die Freigabe läuft. */
export function remoteIdeas(publisher: IdeaPublisher, find: (id: string) => NativeItem | undefined): RemoteIdeas {
  const requests = new Map<string, Promise<RemotePublished>>()

  async function publish(
    { id, repository, isPublic }: Parameters<RemoteIdeas['publish']>[0],
    authorized: () => boolean
  ): Promise<RemotePublished> {
    const item = find(id)
    if (!item || !authorized()) return { reason: 'gone' }
    // Der Agent schreibt gerade am Entwurf; wartet er auf eine Antwort, steht der Stand fest.
    if (nativeStatus(item.snapshot) === 'running') return { reason: 'busy' }
    const done = await publisher.publish(item, { repository, isPublic }, () => authorized() && find(id) === item)
    return 'value' in done ? { number: done.value } : done
  }
  return {
    async place(id) {
      const item = find(id)
      if (!item) return { reason: 'gone' }
      const place = await publisher.place(item)
      return 'value' in place ? place.value : place
    },
    publish(input, authorized) {
      const known = requests.get(input.request)
      if (known) return known
      const done = publish(input, authorized)
      requests.set(input.request, done)
      const [oldest] = requests.keys()
      if (requests.size > REMEMBERED && oldest !== undefined) requests.delete(oldest)
      return done
    }
  }
}
