import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type { BrowserReason, ViewportSize } from '../../../shared/browser'
import type { CaptureInfo } from '../../../shared/browser-capture'
import {
  isSelected,
  toggleTarget,
  type ElementCandidate,
  type MarkedElement,
  type PageRect
} from '../../../shared/browser-marking'
import { api } from '../app/api'
import { escapeStep } from '../browser/marking'
import { followOnce } from '../composables/use-followers'
import { useBrowserTabsStore } from './browser-tabs'

/** Was die Fläche gerade zeigt: das eingefrorene Bild eines Dokuments und die Layoutgröße der Seite. */
interface SeenPage {
  image?: string | undefined
  tabId: string
  documentEpoch: number
  viewport: ViewportSize
  /** Wie weit die Seite beim Einfrieren gerollt war (Marker, design-studio/15). */
  scroll?: { x: number; y: number }
}

/** Was Ticket 15 aus „Kommentar hinzufügen“ bekommt: die Ziele oder den Bereich, mit fortlaufender Nummer. */
export type CommentRequest =
  | { seq: number; tabId: string; documentEpoch: number; kind: 'elements'; targets: readonly MarkedElement[] }
  | { seq: number; tabId: string; documentEpoch: number; kind: 'area'; area: PageRect; capture: CaptureInfo }

/** Was als Wort in der Modusleiste steht, wenn das Markieren nicht geht. */
type MarkingProblem = 'limit' | 'unavailable' | 'too-large' | 'over-budget'

/**
 * Elemente und Bereich markieren im Studio (design-studio/13, 14): die Auswahl am
 * aktiven Tab über dem eingefrorenen Bild. Jede Anfrage nennt die Generation des
 * Bildes; ein neueres Dokument im Gast leert die Auswahl, und die Fläche friert
 * neu ein (`stale`). Eine alte `backendNodeId` geht nie wieder hinaus.
 */
export const useBrowserMarkingStore = defineStore('browser-marking', () => {
  const tabs = useBrowserTabsStore()
  const seen = shallowRef<SeenPage>()
  const targets = shallowRef<readonly MarkedElement[]>([])
  const hoverBox = shallowRef<PageRect>()
  const area = shallowRef<PageRect>()
  const problem = ref<MarkingProblem>()
  const candidates = shallowRef<readonly ElementCandidate[]>()
  /** Steigt, wenn das Bild zu einem älteren Dokument gehört: Die Fläche friert neu ein. */
  const stale = ref(0)
  const commentRequest = shallowRef<CommentRequest>()
  /** Die Vorschau aus „Bereich eingeben“, solange der Dialog offen ist (design-studio/14). */
  const previewArea = shallowRef<PageRect>()
  let hoverToken = 0
  let commentSeq = 0

  const hasSelection = computed(() => targets.value.length > 0 || area.value !== undefined)
  /** Die Seite, auf der markiert wird: nur im Markiermodus und nur für den aktiven Tab. */
  const page = computed(() => (tabs.mode !== 'browse' && seen.value?.tabId === tabs.activeId ? seen.value : undefined))

  function clear(): void {
    targets.value = []
    area.value = undefined
    hoverBox.value = undefined
    problem.value = undefined
  }

  /** Eine Antwort des Hauptprozesses: veraltet heißt neu einfrieren und neu treffen. */
  function refused(reason: BrowserReason): void {
    if (reason === 'stale-document') {
      clear()
      candidates.value = undefined
      stale.value++
      return
    }
    problem.value = 'unavailable'
  }

  watch([() => tabs.activeId, () => tabs.mode, () => seen.value?.documentEpoch], () => {
    clear()
    candidates.value = undefined
  })

  function setSeen(next: SeenPage | undefined): void {
    seen.value = next
  }

  async function hover(point: { x: number; y: number }): Promise<void> {
    const at = page.value
    if (!at || tabs.mode !== 'elements') return
    const token = ++hoverToken
    const hit = await api.browser.hover({ tabId: at.tabId, documentEpoch: at.documentEpoch, point })
    if (token !== hoverToken) return
    hoverBox.value = 'reason' in hit ? undefined : hit.box
    if ('reason' in hit && hit.reason === 'stale-document') refused(hit.reason)
  }

  function leave(): void {
    hoverToken++
    hoverBox.value = undefined
  }

  function take(marked: MarkedElement | { reason: BrowserReason }): void {
    if ('reason' in marked) return refused(marked.reason)
    if (marked.documentEpoch !== page.value?.documentEpoch) return
    const next = toggleTarget(targets.value, marked)
    problem.value = next === 'limit' ? 'limit' : undefined
    if (next !== 'limit') targets.value = next
  }

  async function pick(point: { x: number; y: number }): Promise<void> {
    const at = page.value
    if (!at || tabs.mode !== 'elements') return
    take(await api.browser.pick({ tabId: at.tabId, documentEpoch: at.documentEpoch, point }))
  }

  /** Die Elementliste: die benannten Elemente der Seite, die das Bild zeigt. */
  async function loadCandidates(): Promise<void> {
    const at = page.value
    if (!at) return
    candidates.value = undefined
    const found = await api.browser.candidates({ tabId: at.tabId, documentEpoch: at.documentEpoch })
    if ('reason' in found) return refused(found.reason)
    if (at === page.value) candidates.value = found
  }

  async function toggleCandidate(backendNodeId: number): Promise<void> {
    const at = page.value
    if (!at) return
    const chosen = targets.value.find((target) => target.backendNodeId === backendNodeId)
    if (chosen) return take(chosen)
    take(await api.browser.pickNode({ tabId: at.tabId, documentEpoch: at.documentEpoch, backendNodeId }))
  }

  const chosen = (backendNodeId: number): boolean =>
    page.value ? isSelected(targets.value, { backendNodeId, documentEpoch: page.value.documentEpoch }) : false

  function setArea(next: PageRect | undefined): void {
    if (tabs.mode !== 'area') return
    area.value = next
  }

  /**
   * Die Aufnahme des Bereichs (design-studio/14): aus dem Bild des Einfrierens, in
   * Gerätepixeln, lokal in den App-Daten. Ein Grund steht danach als Wort da.
   */
  async function captureArea(): Promise<CaptureInfo | undefined> {
    const at = page.value
    const rect = area.value
    if (!at || !rect || tabs.mode !== 'area') return undefined
    const taken = await api.browser.capture({ tabId: at.tabId, documentEpoch: at.documentEpoch, rect })
    if (!('reason' in taken)) return taken
    const reason = taken.reason
    if (reason === 'too-large' || reason === 'over-budget' || reason === 'unavailable') problem.value = reason
    else refused(reason)
    return undefined
  }

  /**
   * „Kommentar hinzufügen“: Ticket 15 folgt `commentRequest`. Ohne Auswahl geschieht
   * nichts; ein Bereich geht erst mit seiner Aufnahme hinaus.
   */
  async function requestComment(): Promise<void> {
    const at = page.value
    if (!at || !hasSelection.value) return
    const base = { tabId: at.tabId, documentEpoch: at.documentEpoch }
    if (tabs.mode !== 'area') {
      commentRequest.value = { ...base, seq: ++commentSeq, kind: 'elements', targets: targets.value }
      return
    }
    const rect = area.value
    const capture = await captureArea()
    if (!rect || !capture) return
    commentRequest.value = { ...base, seq: ++commentSeq, kind: 'area', area: rect, capture }
  }

  /** Esc zweistufig (Clickdummy C02): zuerst die Auswahl leeren, dann den Modus verlassen. */
  function escape(): boolean {
    const step = escapeStep(tabs.mode, hasSelection.value)
    if (step === 'clear') clear()
    if (step === 'leave') tabs.escape()
    return step !== 'none'
  }

  const follow = followOnce(() => [
    api.browser.onEscape(({ tabId }) => {
      if (tabId === tabs.activeId) escape()
    })
  ])

  return {
    seen,
    page,
    targets,
    hoverBox,
    area,
    problem,
    candidates,
    stale,
    commentRequest,
    hasSelection,
    follow,
    setSeen,
    hover,
    leave,
    pick,
    loadCandidates,
    toggleCandidate,
    chosen,
    setArea,
    previewArea,
    preview: (next: PageRect | undefined) => {
      previewArea.value = next
    },
    captureArea,
    clear,
    requestComment,
    escape,
    /** Das Einfrieren wurde abgewiesen: Markieren geht nicht, als Wort. */
    unavailable: () => {
      problem.value = 'unavailable'
    }
  }
})
