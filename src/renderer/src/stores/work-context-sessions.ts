import { defineStore } from 'pinia'
import { shallowReactive, shallowRef } from 'vue'
import type { NativeDraft } from '../../../shared/contract/native'
import type { Grant } from '../../../shared/work-contexts/access'
import { baseContext, baseDigest, baseText, emptyBase } from '../../../shared/work-contexts/base-context'
import {
  relationOf,
  type ContextUse,
  type Relation,
  type SessionLink,
  type ContextSuggestion,
  type SuggestionReason
} from '../../../shared/work-contexts/session-links'
import type { DeletedRef } from '../../../shared/work-contexts/deletion'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'

/** Was die Vorschau eines Stands zeigt und bestätigen lässt; nur aktive Stände mit Inhalt. */
export interface Preview {
  id: string
  title: string
  revision: number
  digest: string
  text: string
  grants: Grant[]
}

/** Was am Eingabefeld einer Session steht. */
type Composer =
  | { kind: 'none' }
  | { kind: 'choice'; ids: string[]; reason: SuggestionReason }
  | { kind: 'link'; link: SessionLink; relation: Relation; preview: Preview | undefined }
  /** Das Schreibziel wurde endgültig gelöscht (Ticket 72): „Quelle gelöscht“, ohne Namen. */
  | { kind: 'removed' }

/** Widerrufen, wenn die Session eine Freigabe hatte und keine mehr gilt (D54: Widerruf geht vor). */
function revokedFor(session: string, grants: readonly Grant[]): boolean {
  const own = grants.filter((grant) => grant.session === session)
  return own.some((grant) => grant.revoked !== undefined) && !own.some((grant) => grant.revoked === undefined)
}

/**
 * Sessions und Grundkontext (M15, Ticket 58; D22, D47, D48, D54). Die Beziehungen und Verwendungen
 * hält der Bestand im Hauptprozess; hier stehen nur ihre Kopie, die Vorschau je Stand und die offene
 * Wahl bei Gleichstand, die nichts sendet. Ein Auftrag nimmt die bestätigte Fassung genau dann mit,
 * wenn der Anhang unverändert ist; der Hauptprozess prüft sie beim Versand erneut.
 */
export const useWorkContextSessionsStore = defineStore('work-context-sessions', () => {
  const links = shallowRef<SessionLink[]>([])
  const uses = shallowRef<ContextUse[]>([])
  const deleted = shallowRef<DeletedRef[]>([])
  const previews = shallowReactive(new Map<string, Preview | null>())
  const choices = shallowReactive(new Map<string, { ids: string[]; reason: SuggestionReason }>())
  /** Sessions, deren Auftrag mit Kontext gerade unterwegs ist: kein zweiter mit demselben Anhang. */
  const sending = shallowReactive(new Set<string>())
  const safe = async <T>(reply: Promise<T>): Promise<T | { reason: 'storage' }> =>
    (await reply.catch(() => undefined)) ?? { reason: 'storage' }

  /** Liest Stand, Struktur und Rechte als Nutzer und baut daraus die Vorschau; nichts wird gesendet. */
  async function preview(id: string): Promise<Preview | null> {
    const [read, structure, access] = await Promise.all([
      safe(api.workContexts.read({ id })),
      safe(api.workContexts.structure({ id })),
      safe(api.workContexts.access({ id }))
    ])
    let next: Preview | null = null
    if ('value' in read && 'value' in structure && 'value' in access && (read.value.state ?? 'active') === 'active') {
      const base = baseContext(read.value.entries, structure.value, access.value.sections)
      if (!emptyBase(base)) {
        const words = m().workContextStructure
        const text = baseText(read.value.title, read.value.revision, base, {
          kinds: words.kinds,
          priorityName: words.tasks.priorityName,
          progress: words.tasks.progress
        })
        const { title, revision } = read.value
        next = { id, title, revision, digest: baseDigest(base), text, grants: access.value.grants }
      }
    }
    previews.set(id, next)
    return next
  }

  async function load() {
    const reply = await safe(api.workContexts.sessions())
    links.value = 'value' in reply ? reply.value.links : []
    uses.value = 'value' in reply ? reply.value.uses : []
    deleted.value = 'value' in reply ? (reply.value.deleted ?? []) : []
    const targets = new Set(links.value.filter((link) => link.role === 'target').map((link) => link.contextId))
    await Promise.all([...targets].map((id) => preview(id)))
  }

  const targetOf = (session: string) => links.value.find((link) => link.session === session && link.role === 'target')
  function relation(link: SessionLink): Relation {
    const shown = previews.get(link.contextId) ?? undefined
    const attachable = shown && { revision: shown.revision, digest: shown.digest }
    return relationOf(link, uses.value, { attachable, revoked: revokedFor(link.session, shown?.grants ?? []) })
  }
  function composer(session: string): Composer {
    const choice = choices.get(session)
    if (choice) return { kind: 'choice', ...choice }
    const link = targetOf(session)
    if (!link)
      return deleted.value.some((ref) => ref.session === session && ref.kind === 'target')
        ? { kind: 'removed' }
        : { kind: 'none' }
    return { kind: 'link', link, relation: relation(link), preview: previews.get(link.contextId) ?? undefined }
  }
  /** Der bestätigbare Anhang; ohne ihn geht der Auftrag ohne Kontext. */
  function attachedFor(session: string): NativeDraft['workContext'] {
    const shown = composer(session)
    if (shown.kind !== 'link' || shown.relation.kind !== 'attached' || !shown.link.attached) return undefined
    return { id: shown.link.contextId, ...shown.link.attached }
  }
  /** Offene Wahl, geänderter oder widerrufener Anhang: kein ungeprüfter Versand. */
  function blocks(session: string): boolean {
    const shown = composer(session)
    // Ein gelöschtes Schreibziel verlangt eine Entscheidung wie im Clickdummy: ohne Kontext weiter.
    if (shown.kind === 'choice' || shown.kind === 'removed') return true
    return shown.kind === 'link' && !!shown.link.attached && shown.relation.kind !== 'attached'
  }

  async function settle(reply: Promise<{ value: true } | { reason: string }>) {
    const done = await safe(reply)
    await load()
    return 'value' in done
  }
  /** Macht den Stand zum Schreibziel, mit Anhang, wenn sein Grundkontext etwas enthält. */
  async function attach(session: string, id: string, origin: boolean) {
    choices.delete(session)
    const shown = await preview(id)
    const attached = shown ? { revision: shown.revision, digest: shown.digest } : undefined
    return settle(api.workContexts.attachSession({ contextId: id, session, origin, ...(attached && { attached }) }))
  }
  /** Ein Vorschlag aktiviert nichts: Er bereitet höchstens einen entfernbaren Anhang vor. */
  async function begin(session: string, suggestion: ContextSuggestion) {
    if (suggestion.kind === 'single') return attach(session, suggestion.id, true)
    if (suggestion.kind === 'tie') choices.set(session, { ids: suggestion.ids, reason: suggestion.reason })
    return true
  }
  /** Hier gestartet ist nur, was eine Session als erste Verknüpfung bekommt (S-30). */
  const fresh = (session: string) => !links.value.some((link) => link.session === session)
  const choose = (session: string, id: string) => attach(session, id, fresh(session))
  /** Ein anderes Schreibziel wählen: Der Startort bleibt, wo er war; der bisherige Stand gilt als früher zugeordnet. */
  const retarget = (session: string, id: string) => attach(session, id, false)
  /** „Ohne Kontext“ oder Anhang entfernen: Startort bleibt, nichts wird belegt. */
  async function detach(session: string) {
    choices.delete(session)
    if (!targetOf(session) && composer(session).kind !== 'removed') return true
    return settle(api.workContexts.detachSession({ session }))
  }
  /** Nach einer Änderung die heutige Fassung neu anhängen; gesendet wird erst mit dem nächsten Auftrag. */
  async function recheck(session: string) {
    const link = targetOf(session)
    return link ? attach(session, link.contextId, link.origin) : false
  }

  /** Der Versand eines Auftrags; mit Anhang nur einmal, danach zeigt die Liste die Verwendung. */
  async function send<R extends { value: unknown } | { reason: string }>(
    input: NativeDraft,
    start: (input: NativeDraft) => Promise<R>
  ) {
    const workContext = sending.has(input.sessionId) ? undefined : attachedFor(input.sessionId)
    if (!workContext) return start(input)
    sending.add(input.sessionId)
    try {
      return await start({ ...input, workContext })
    } finally {
      await load()
      sending.delete(input.sessionId)
    }
  }

  const refresh = (id: string) => (previews.has(id) ? void preview(id) : undefined)
  const follow = followOnce(() => {
    void load()
    return [
      api.workContexts.onSessionsChanged(() => void load()),
      api.workContexts.onChanged(({ id }) => refresh(id)),
      api.workContexts.onAccessChanged(({ id }) => refresh(id)),
      api.workContexts.onStructureChanged(({ id }) => refresh(id)),
      api.workContexts.onLifecycleChanged(({ id }) => refresh(id))
    ]
  })

  return {
    links,
    uses,
    deleted,
    previews,
    load,
    preview,
    relation,
    composer,
    attachedFor,
    blocks,
    begin,
    retarget,
    choose,
    detach,
    recheck,
    send,
    follow
  }
})
