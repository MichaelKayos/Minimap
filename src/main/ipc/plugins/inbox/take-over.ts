/**
 * Eine Session mit Terminal der App für eine beantwortete Rückfrage anhalten (agent-inbox/13): Das Fenster hängt sich
 * an jede Hintergrund-Session von selbst an, die Leihe bekäme der Koordinator dann nie. Derselbe Weg wie „Beenden“:
 * erst den Stand melden, trennen, dann `stop`; solange hängt sich kein Fenster neu an, und nie schreiben zwei Prozesse. Tippt der
 * Nutzer gerade darin, bleibt das Terminal.
 */
import type { SessionId } from '../../../../shared/brands'
import { messages } from '../../../../shared/i18n/current'
import type { Sessions } from '../../../sessions'
import type { Terminals } from '../../../terminal'

interface Parts {
  terminals: Pick<Terminals, 'stopSession' | 'closeTerminal' | 'isTyping'>
  sessions(): Pick<Sessions, 'forgetLocation' | 'schedulePush' | 'pushNow'>
  mayStop?: (id: SessionId) => boolean
}

export function takeOverFromTerminal({ terminals, sessions, mayStop }: Parts) {
  /** `true` nur, wenn `stop` lief und die Session angehalten hat; ein fremdes Beenden zählt nicht. */
  return async (id: SessionId, stop: () => Promise<unknown>): Promise<boolean> => {
    let stopped = false
    const busy = () => ({ kind: 'busy' as const, message: messages().failures.rename.changing })
    await terminals.stopSession(id, async () => {
      await sessions().pushNow()
      // Unmittelbar vor dem Trennen, ohne Warten dazwischen: So geht kein eben begonnener Entwurf verloren.
      if (terminals.isTyping(id) || mayStop?.(id) === false) return { ok: false, failure: busy() }
      const failure = await terminals.closeTerminal(id)
      if (failure) return { ok: false, failure }
      stopped = (await stop()) === true
      sessions().forgetLocation(id)
      sessions().schedulePush()
      if (stopped) return { ok: true, stopped }
      return { ok: false, failure: busy() }
    })
    return stopped
  }
}
