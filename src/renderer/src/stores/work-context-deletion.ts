import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { DeletionScope, StoreInfo } from '../../../shared/work-contexts/deletion'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'
import { isEmpty } from '../work-contexts/draft'
import { NOTICE_TTL, useNoticesStore } from './notices'
import { useViewStore } from './view'
import { useWorkContextDraftsStore } from './work-context-drafts'
import { useWorkContextExchangeStore } from './work-context-exchange'
import { useWorkContextExchangeReconcileStore } from './work-context-exchange-reconcile'
import { useWorkContextLifecycleStore } from './work-context-lifecycle'
import { useWorkContextSessionsStore } from './work-context-sessions'
import { useWorkContextsStore } from './work-contexts'

/**
 * Endgültiges Löschen (M15, Ticket 72; D38, D45). Erst der Umfang, dann genau dessen Bestätigung;
 * ein Abbruch verwirft nur die Anzeige. Nach der Löschung räumt jedes Fenster den Stand aus Liste,
 * Archiv, Editor und Kurzansicht; nur das bestätigende nennt den Namen kurz in seiner Meldung, die
 * nichts speichert. Archivieren bleibt im Lebenszyklus (57).
 */
export const useWorkContextDeletionStore = defineStore('work-context-deletion', () => {
  const contexts = useWorkContextsStore()
  /** Der gezeigte Umfang, solange die Bestätigung offen ist. */
  const scope = ref<{ id: string; value: DeletionScope } | null>(null)
  /** Der Umfang hat sich seit der Anzeige geändert und wurde neu gelesen. */
  const changed = ref(false)
  /** Stände, deren Löschung dieses Fenster gerade bestätigt. */
  const confirming = new Set<string>()
  const safe = async <T>(reply: Promise<T>): Promise<T | { reason: 'storage' }> =>
    (await reply.catch(() => undefined)) ?? { reason: 'storage' }
  /** Platzbedarf und erneut Angewendetes nach einer Rücksicherung (S-60, S-61); ohne Antwort keiner. */
  const info = shallowRef<StoreInfo>()

  async function loadInfo() {
    const reply = await safe(api.workContextDeletion.store())
    info.value = 'value' in reply ? reply.value : undefined
  }

  async function ask(id: string) {
    changed.value = false
    const read = contexts.settle(await safe(api.workContextDeletion.scope({ id })))
    scope.value = read ? { id, value: read } : null
    return read
  }
  function cancel() {
    scope.value = null
    changed.value = false
  }

  /** Nimmt den Stand aus allem, was dieses Fenster zeigt; der Editor kehrt zur Übersicht. */
  function purge(id: string) {
    const lifecycle = useWorkContextLifecycleStore()
    contexts.contexts = contexts.contexts.filter((item) => item.id !== id)
    lifecycle.archived = lifecycle.archived.filter((item) => item.id !== id)
    contexts.knowArchived(contexts.archivedIds.filter((item) => item !== id))
    if (id in lifecycle.links) {
      const { [id]: _gone, ...rest } = lifecycle.links
      lifecycle.links = rest
    }
    if (contexts.current?.id === id) contexts.current = null
    const drafts = useWorkContextDraftsStore()
    const open = drafts.drafts[id]
    // Ein offener Entwurf geht mit dem Stand (ADR 0028), aber nie still (S-62); ohne Namen, nur mit Kennung.
    // Das bestätigende Fenster nannte die Entwürfe schon im Umfang.
    if (open && !isEmpty(open) && !confirming.has(id))
      useNoticesStore().show({
        kind: 'window',
        tone: 'error',
        text: m().workContextDeletion.draftLost,
        ttl: NOTICE_TTL.stays
      })
    drafts.forget(id)
    // Die Vorschau des Grundkontexts am Chat enthält Inhalt: Sie geht mit.
    useWorkContextSessionsStore().previews.delete(id)
    // Export- und Abgleich-Vorschau zeigen Inhalt des Stands (72.2).
    useWorkContextExchangeStore().forget(id)
    useWorkContextExchangeReconcileStore().forget(id)
    if (scope.value?.id === id) cancel()
    const view = useViewStore()
    if (view.view.kind === 'workContext' && view.view.id === id) void view.navigate([{ type: 'workContext' }])
  }

  /** Löscht genau den gezeigten Umfang; `title` erscheint nur in der kurzen Meldung dieses Fensters. */
  async function confirm(title: string) {
    const shown = scope.value
    if (!shown) return false
    // Das Ereignis der Löschung kann vor der Antwort eintreffen.
    confirming.add(shown.id)
    const reply = await safe(api.workContextDeletion.remove({ id: shown.id, scope: shown.value })).finally(() =>
      confirming.delete(shown.id)
    )
    if ('reason' in reply && reply.reason === 'stale') {
      await ask(shown.id)
      changed.value = true
      return false
    }
    if (!contexts.settle(reply)) return false
    purge(shown.id)
    useNoticesStore().show({
      kind: 'window',
      tone: 'success',
      text: m().workContextDeletion.done(title),
      ttl: NOTICE_TTL.success
    })
    return true
  }

  const follow = followOnce(() => [
    api.workContextDeletion.onDeleted(({ id }) => {
      purge(id)
      if (info.value) void loadInfo()
    })
  ])

  return { scope, changed, info, ask, cancel, confirm, purge, loadInfo, follow }
})
