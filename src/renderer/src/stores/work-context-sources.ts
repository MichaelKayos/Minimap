import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import {
  selected,
  sourceDigest,
  type SourceChoice,
  type SourcePreview,
  type SourcesView
} from '../../../shared/work-contexts/sources'
import type { WorkContextAccess } from '../../../shared/work-contexts/model'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { orStorage as safe, type ContextProblem as Problem } from '../work-contexts/store-parts'

const empty: SourcesView = { sources: [], uses: [], candidates: [] }

/**
 * Wissensquellen der gewählten Session (M15, Ticket 63). Verknüpfen, Versionswahl, Widerruf und das
 * Bestätigen einer Auswahl ändern nur den Bestand; übermittelt wird erst mit dem nächsten gesendeten
 * Auftrag. Die Prüfsumme der Vorschau bindet die Bestätigung an genau das Gesehene.
 */
export const useWorkContextSourcesStore = defineStore('work-context-sources', () => {
  const session = ref<string>()
  const view = shallowRef<SourcesView>(empty)
  const preview = shallowRef<SourcePreview>()
  const problem = shallowRef<Problem | null>(null)
  const busy = ref(false)

  async function load(): Promise<void> {
    const current = session.value
    if (!current) {
      view.value = empty
      return
    }
    const reply = await safe(api.workContextSources.list({ session: current }))
    if (session.value !== current) return
    view.value = 'value' in reply ? reply.value : empty
    problem.value = 'value' in reply ? null : reply
  }
  /** Wechselt die Zielsession; eine offene Vorschau gehört zur bisherigen und entfällt. */
  async function choose(next: string | undefined): Promise<void> {
    session.value = next
    preview.value = undefined
    problem.value = null
    await load()
  }
  async function settle(reply: Promise<WorkContextAccess<true>>): Promise<boolean> {
    busy.value = true
    try {
      const done = await safe(reply)
      problem.value = 'value' in done ? null : done
      await load()
      return 'value' in done
    } finally {
      busy.value = false
    }
  }
  const at = (contextId: string) => ({ session: session.value ?? '', contextId })
  const link = (contextId: string) => settle(api.workContextSources.link(at(contextId)))
  const unlink = (contextId: string) => settle(api.workContextSources.unlink(at(contextId)))
  const revoke = (contextId: string) => settle(api.workContextSources.revoke(at(contextId)))
  const setChoice = (contextId: string, choice: SourceChoice) =>
    settle(api.workContextSources.choose({ ...at(contextId), choice }))

  /** Öffnet die Vorschau der maßgeblichen Fassung; vorausgewählt ist nichts. */
  async function openPreview(contextId: string): Promise<void> {
    const reply = await safe(api.workContextSources.preview(at(contextId)))
    preview.value = 'value' in reply ? reply.value : undefined
    problem.value = 'value' in reply ? null : reply
  }
  /** Bestätigt die gewählten Abschnitte der gezeigten Vorschau. */
  async function confirm(sections: string[]): Promise<boolean> {
    const shown = preview.value
    if (!shown || !sections.length) return false
    const digest = sourceDigest(shown.revision, selected(shown.sections, sections))
    const selection = { revision: shown.revision, sections, digest }
    const done = await settle(api.workContextSources.prepare({ ...at(shown.contextId), selection }))
    if (done) preview.value = undefined
    return done
  }

  /** Andere Fenster, neue Fassungen, Rechte und Zustände ändern, was hier steht. */
  const follow = followOnce(() => [
    api.workContextSources.onChanged(({ session: changed }) => void (changed === session.value && load())),
    api.workContexts.onChanged(() => void load()),
    api.workContexts.onAccessChanged(() => void load()),
    api.workContexts.onLifecycleChanged(() => void load()),
    api.workContexts.onMilestonesChanged(() => void load()),
    // Eine gelöschte Quelle: die offene Vorschau mit ihrem Inhalt schließen und neu lesen (Ticket 72).
    api.workContextDeletion.onDeleted(({ id }) => {
      if (preview.value?.contextId === id) preview.value = undefined
      void load()
    })
  ])

  return {
    session,
    view,
    preview,
    problem,
    busy,
    load,
    choose,
    link,
    unlink,
    revoke,
    setChoice,
    openPreview,
    confirm,
    follow
  }
})
