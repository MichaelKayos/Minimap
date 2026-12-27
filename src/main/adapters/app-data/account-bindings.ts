import * as v from 'valibot'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { AccountBindings } from '../../ports/session-origins'
import { instanceId } from '../../../shared/sessions/provider-target'
import { isRecord } from '../../../shared/util/as-object'

/** `session-accounts.json` (mehrere-konten/04): Kennung der Session → Instanz ihres Kontos; Ungültiges fällt weg. */
export function jsonAccountBindings(data: Pick<AppData, 'read' | 'update'>): AccountBindings {
  return {
    load() {
      const read = data.read(APP_FILES.sessionAccounts)
      if (!read.ok) return []
      return Object.entries(read.value ?? {}).flatMap(([id, account]) =>
        v.is(instanceId, account) ? [[id, account] as const] : []
      )
    },
    insert(id, account) {
      // Scheitert es, gilt die Bindung bis zum Neustart aus dem Speicher; danach findet sie erst wieder die Liste.
      data.update(APP_FILES.sessionAccounts, (current) => ({ ...(isRecord(current) && current), [id]: account }), {
        onCorrupt: 'preserve'
      })
    }
  }
}
