import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { LifecycleAction } from '../../../shared/work-contexts/lifecycle'
import type { LinkView, NewLink } from '../../../shared/work-contexts/links'
import type { WorkContextSummary } from '../../../shared/work-contexts/model'
import type { RelinkChoices, RelinkTarget } from '../../../shared/work-contexts/relink'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { useWorkContextsStore } from './work-contexts'

/**
 * Lebenszyklus, Archiv, Verknüpfungen und Zuordnung des Ordners (M15, Ticket 57). Die reguläre
 * Liste und der geöffnete Stand liegen in `useWorkContextsStore`; das Archiv steht hier getrennt
 * und lädt erst, wenn es gezeigt wird. Gründe eines Fehlschlags stehen wie beim Editor in
 * `useWorkContextsStore().problem`.
 */
export const useWorkContextLifecycleStore = defineStore('work-context-lifecycle', () => {
  const contexts = useWorkContextsStore()
  const archived = ref<WorkContextSummary[]>([])
  /** Das Archiv ist geladen; erst dann folgt es Änderungen aus anderen Fenstern. */
  const archiveLoaded = ref(false)
  const links = shallowRef<Record<string, LinkView[]>>({})
  const choices = ref<RelinkChoices | null>(null)
  /** Eine abgelehnte oder fehlende Antwort gilt als nicht gesichert. */
  const safe = async <T>(reply: Promise<T>): Promise<T | { reason: 'storage' }> =>
    (await reply.catch(() => undefined)) ?? { reason: 'storage' }

  async function loadArchive() {
    const listed = contexts.settle(await safe(api.workContexts.archive()))
    if (listed) {
      archived.value = listed
      archiveLoaded.value = true
      contexts.knowArchived(listed.map(({ id }) => id))
    }
    return listed
  }
  /** Ohne geladenes Archiv nur die Kennungen: Zurück und Vor erreichen archivierte Stände (P1-10). */
  async function noteArchive() {
    const reply = await safe(api.workContexts.archive())
    if ('value' in reply) contexts.knowArchived(reply.value.map(({ id }) => id))
  }

  /** Nach einem Wechsel stehen Liste und Archiv richtig: Archivierte nur im Archiv. */
  async function setState(id: string, action: LifecycleAction) {
    const changed = contexts.settle(await safe(api.workContexts.setState({ id, action })))
    if (!changed) return false
    contexts.show(changed)
    if (changed.state === 'archived') {
      contexts.contexts = contexts.contexts.filter((item) => item.id !== id)
      if (archiveLoaded.value) await loadArchive()
    } else archived.value = archived.value.filter((item) => item.id !== id)
    return true
  }

  async function loadLinks(id: string) {
    // Lesen ohne Grund im Editor: Ohne Verknüpfungen bleibt der Stand voll nutzbar.
    const reply = await safe(api.workContexts.links({ id }))
    if ('value' in reply) links.value = { ...links.value, [id]: reply.value }
    return 'value' in reply ? reply.value : undefined
  }
  /** Jede Änderung liest die Verknüpfungen und die Liste neu: Die Zahl steht in jeder Zeile. */
  async function afterLinks(id: string, ok: boolean) {
    if (ok) await Promise.all([loadLinks(id), contexts.load()])
    return ok
  }
  const link = async (id: string, input: NewLink) =>
    afterLinks(id, !!contexts.settle(await safe(api.workContexts.link({ id, link: input }))))
  const unlink = async (id: string, linkId: string) =>
    afterLinks(id, !!contexts.settle(await safe(api.workContexts.unlink({ id, linkId }))))
  const adopt = async (id: string, linkId: string) =>
    afterLinks(id, !!contexts.settle(await safe(api.workContexts.confirmLink({ id, linkId }))))

  async function loadChoices() {
    choices.value = contexts.settle(await safe(api.workContexts.relinkChoices())) ?? null
    return choices.value
  }
  /** Bindet den Ordner ausdrücklich; danach gilt die Liste des gewählten Projekts. */
  async function relink(target: RelinkTarget) {
    const done = !!contexts.settle(await safe(api.workContexts.relink({ target })))
    if (done) {
      choices.value = null
      await contexts.load()
    }
    return done
  }

  const follow = followOnce(() => [
    api.workContexts.onLifecycleChanged(({ id }) => {
      void contexts.load()
      void (archiveLoaded.value ? loadArchive() : noteArchive())
      if (contexts.current?.id === id) void contexts.open(id)
      if (links.value[id]) void loadLinks(id)
    }),
    api.workContexts.onRelinked(() => {
      void contexts.load()
      void (archiveLoaded.value ? loadArchive() : noteArchive())
    })
  ])

  return {
    archived,
    archiveLoaded,
    links,
    choices,
    loadArchive,
    setState,
    loadLinks,
    link,
    unlink,
    adopt,
    loadChoices,
    relink,
    follow
  }
})
