import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { canonicalRoute } from '../../../shared/browser-marking'
import type { StudioWriteReason } from '../../../shared/studio/model'
import type { NoteDraftFields } from '../../../shared/studio/note-schema'
import type { TargetCandidate, TargetMatch } from '../../../shared/studio/reanchor'
import { collect } from '../../../shared/util/collect'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { reportError } from '../errors/report-error'
import { markerBoxes } from '../studio/target-markers'
import { matchesByNote, pageAnchors, reassigned } from '../studio/anchoring'
import { noteTarget } from '../studio/notes'
import { useBrowserMarkingStore } from './browser-marking'
import { useBrowserTabsStore } from './browser-tabs'
import { useStudioNotesStore } from './studio-notes'

/** So lange sammelt die Suche Anlässe (neues Dokument, Rückmeldungen, Einfrieren), bevor sie läuft. */
const SEARCH_COLLECT_MS = 150

/** Die Antwort einer Suche: zu welchem Dokument sie gehört und je Rückmeldung die Ziele. */
interface Found {
  tabId: string
  documentEpoch: number
  byNote: ReadonlyMap<string, TargetMatch[]>
}

/** Warum eine Neuzuordnung nicht gespeichert ist: die Gründe des Schreibens oder die Seite antwortet nicht. */
type AssignProblem = StudioWriteReason | 'unavailable'

/**
 * Ziele der Rückmeldungen wiederfinden (design-studio/19, S3, S13): nach jedem
 * neuen Dokument im aktiven Tab (Reload, Navigation, auch in der Seite), nach
 * jeder Änderung der Rückmeldungen und bei jedem Einfrieren (so auch nach HMR)
 * sucht der Hauptprozess die Ziele der Seite. Das Ergebnis gilt nur für sein
 * Dokument; ein älteres zeigt nichts mehr. Bestätigen oder Zuordnen eines
 * Kandidaten speichert die Ziele als neue Revision.
 */
export const useStudioAnchoringStore = defineStore('studio-anchoring', () => {
  const tabs = useBrowserTabsStore()
  const notes = useStudioNotesStore()
  const found = shallowRef<Found>()
  const problem = ref<AssignProblem>()
  const assigning = ref(false)
  let token = 0

  /** Die Ziele je Rückmeldung, solange das Ergebnis zum Dokument des aktiven Tabs gehört. */
  const byNote = computed<ReadonlyMap<string, TargetMatch[]>>(() => {
    const now = found.value
    const guest = tabs.active?.guest
    return now && guest && now.tabId === guest.tabId && now.documentEpoch === guest.documentEpoch
      ? now.byNote
      : new Map()
  })
  const markers = computed(() => markerBoxes(byNote.value))
  const matchesOf = (id: string): TargetMatch[] | undefined => byNote.value.get(id)

  async function search(): Promise<void> {
    const tab = tabs.active?.chat ? undefined : tabs.active
    const guest = tab?.guest
    const run = ++token
    if (!tab?.prototypeId || !guest?.documentEpoch || !guest.url || guest.crashed) return
    const { anchors, owners } = pageAnchors(notes.notes, {
      prototypeId: tab.prototypeId,
      route: canonicalRoute(guest.url)
    })
    const document = { tabId: guest.tabId, documentEpoch: guest.documentEpoch }
    if (!anchors.length) {
      found.value = { ...document, byNote: new Map() }
      return
    }
    const result = await api.browser.reanchor({ ...document, anchors }).catch((error: unknown) => {
      reportError('Ziele wiederfinden', error)
      return undefined
    })
    if (run !== token || !result || 'reason' in result) return
    found.value = { ...document, byNote: matchesByNote(owners, result) }
  }

  /**
   * Einen Kandidaten übernehmen (Vorschlag) oder zuordnen (mehrdeutig): sein
   * Anker kommt frisch vom Dokument, die Ziele werden gegen den gelesenen
   * Stand gespeichert, als neue Revision. Ein schon gesendeter Auftrag hält
   * seine Kopie und bleibt, wie er war. Ein offener Entwurf derselben
   * Rückmeldung rechnet danach mit dem neuen Stand.
   */
  async function assign(id: string, index: number, candidate: TargetCandidate): Promise<void> {
    const note = notes.find(id)
    const at = found.value
    if (!note?.targets || !at || assigning.value || !byNote.value.has(id)) return
    assigning.value = true
    problem.value = undefined
    try {
      const marked = await api.browser.pickNode({ ...documentOf(at), backendNodeId: candidate.backendNodeId })
      if ('reason' in marked) {
        problem.value = 'unavailable'
        return
      }
      // Übernommen oder zugeordnet ist bestätigt: Ohne Schlüssel gilt das Ziel danach als gefunden (S3).
      const confirmed = marked.anchor.testId === undefined && { confirmed: true as const }
      const targets = reassigned(note.targets, index, { ...noteTarget(marked), ...confirmed })
      const pageKeys = marked.anchor.keys.length ? marked.anchor.keys : undefined
      const result = await api.studioNotes.change({ id, version: note.version, targets, pageKeys })
      if (!('ok' in result)) {
        problem.value = 'current' in result ? 'changed' : result.reason
        return
      }
      followDraft(id, { targets, pageKeys, baseVersion: result.version, baseRevision: result.revision })
    } catch (error) {
      reportError('Ziel zuordnen', error)
      problem.value = 'failed'
    } finally {
      assigning.value = false
    }
  }

  const documentOf = ({ tabId, documentEpoch }: Found) => ({ tabId, documentEpoch })

  function followDraft(id: string, next: Partial<NoteDraftFields>): void {
    const draft = tabs.draft
    if (!draft?.note?.editing || draft.note.id !== id) return
    tabs.setDraft(draft.text, { ...draft.note, ...next })
  }

  const follow = followOnce(() => {
    const marking = useBrowserMarkingStore()
    const soon = collect(SEARCH_COLLECT_MS, () => void search(), { restart: true })
    const stop = watch(
      [
        () => tabs.activeId,
        () => tabs.active?.guest?.documentEpoch,
        () => tabs.active?.guest?.url,
        () => notes.snapshot,
        () => marking.seen
      ],
      () => soon.touch(),
      { immediate: true }
    )
    return [stop, () => soon.cancel()]
  })

  return { found, byNote, markers, problem, assigning, matchesOf, search, assign, follow }
})
