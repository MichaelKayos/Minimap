/**
 * Ob das Modell eines Chats Bilder liest (remote-control/51). Das Handy liest einen Chat oft, und manche Anbieter starten
 * für die Auskunft einen Prozess: Darum gilt die letzte Antwort weiter, während im Hintergrund eine neue entsteht.
 */
import type { SessionId } from '../../shared/brands'
import type { NativeAgentProvider } from '../ports/native-agent-provider'
import type { RemoteSources } from './sources'

/** So lange gilt, was ein Anbieter über seine Modelle sagte, und so lange wird nach einem Fehlschlag nicht gefragt. */
const FRESH_MS = 5 * 60_000
const FAILED_MS = 60_000
/** So lange wartet das Lesen eines Chats auf die erste Antwort. */
const FIRST_MS = 300

/** Ohne Antwort ist es noch offen. */
export type ReadsImages = (
  provider: NativeAgentProvider | undefined,
  model: string,
  session: SessionId
) => Promise<boolean | undefined>

interface Known {
  models?: ReadonlySet<string>
  /** Die laufende Abfrage. */
  work?: Promise<void> | undefined
  until: number
}

/** Das offene Gespräch weiß es schon; nur ohne eines wird der Anbieter selbst gefragt. */
async function ask(provider: NativeAgentProvider, session: SessionId): Promise<ReadonlySet<string> | undefined> {
  const own = await provider.capabilities(session)
  const reply = 'reason' in own ? await provider.capabilities() : own
  if ('reason' in reply) return undefined
  const { features, models } = reply.value
  return new Set(features.attachments === 'confirmed' ? models.filter(({ images }) => images).map(({ id }) => id) : [])
}

export function imageModels({ now }: Pick<RemoteSources['clock'], 'now'>): ReadsImages {
  const providers = new Map<string, Known>()
  function renew(known: Known, provider: NativeAgentProvider, session: SessionId): void {
    if (known.work || now() < known.until) return
    known.work = ask(provider, session)
      .catch(() => undefined)
      .then((models) => {
        if (models) known.models = models
        known.until = now() + (models ? FRESH_MS : FAILED_MS)
        known.work = undefined
      })
  }
  return async (provider, model, session) => {
    if (!provider) return false
    const known = providers.get(provider.id) ?? { until: 0 }
    providers.set(provider.id, known)
    renew(known, provider, session)
    if (!known.models && known.work) await Promise.race([known.work, waiting()])
    return known.models?.has(model)
  }
}

const waiting = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, FIRST_MS))
