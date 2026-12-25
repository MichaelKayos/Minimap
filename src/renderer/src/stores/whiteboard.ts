/**
 * Das Whiteboard des Fensters (app-whiteboards/02, 05): ob es an ist, ob über der App oder als leere Fläche, das
 * Werkzeug und je Seite (`whiteboard/page.ts`) ihre Zeichnung mit deren Datei. Es lebt so lange wie das Fenster. Die
 * Titelzeile hält den Store im Einstieg: vom Whiteboard nur Typen.
 */
import { defineStore } from 'pinia'
import { computed, ref, shallowReactive, shallowRef } from 'vue'
import type { Board } from '../../../shared/whiteboard/board'
import type { WhiteboardFile, WhiteboardReason } from '../../../shared/whiteboard/saved'
import type { Page } from '../whiteboard/page'
import type { PageState } from '../whiteboard/page-file'
import type { Tool } from '../whiteboard/tools'

/**
 * Die Zeichnung einer Seite. Wer auf eine Antwort wartet, hält das Objekt statt des Schlüssels: Bekommt die Seite einen
 * neuen Schlüssel, zieht es mit; ist die Zeichnung fort, läuft die Antwort ins Leere.
 */
export interface Drawing extends PageState {
  /** Warum das letzte Speichern nicht ging. */
  problem?: WhiteboardReason | undefined
  /** Warum die Datei der Seite nicht zu lesen war. */
  loadProblem?: WhiteboardReason | undefined
}

/** Der Platz der leeren Fläche neben den Seiten. */
export const BLANK_PAGE = 'blank'

export const useWhiteboardStore = defineStore('whiteboard', () => {
  const shown = ref(false)
  /** Eine eigene, deckende Fläche statt der Zeichnung über der App (app-whiteboards/05). */
  const blank = ref(false)
  const tool = ref<Tool>('laser')
  /** Mit dem Laserpointer bleibt die App bedienbar, außer unter der leeren Fläche. */
  const blocking = computed(() => shown.value && (blank.value || tool.value !== 'laser'))
  const drawings = shallowReactive(new Map<string, Drawing>())
  /** Zeichnungen, die in der einer anderen Seite aufgingen. */
  const merged = new WeakMap<Drawing, Drawing>()
  /** Die besuchten Seiten, um ihre Zeichnung unter einem neuen Schlüssel wiederzufinden. */
  const visited = new Map<string, Page>()
  /** Die zuletzt geschriebene Datei; so erfährt eine Bibliothek von einem neuen Board, ohne dass der Kern sie kennt. */
  const written = shallowRef<WhiteboardFile>()
  /** Wo der Fokus beim Einschalten stand. */
  let opener: Element | null = null

  function show(onBlank: boolean): void {
    if (!shown.value) opener = document.activeElement
    blank.value = onBlank
    tool.value = onBlank ? 'pen' : 'laser'
    shown.value = true
  }

  const showOverApp = (): void => show(false)
  const toggle = (): void => (shown.value ? close() : showOverApp())

  /** Öffnet die leere Fläche; was vorher auf ihr stand, ist fort. */
  function openBlank(): Drawing {
    forget(BLANK_PAGE)
    show(true)
    return drawingAt(BLANK_PAGE)
  }

  function close(): void {
    shown.value = false
    blank.value = false
  }

  function returnFocus(): void {
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
  }

  const drawingOf = (page: string): Drawing | undefined => drawings.get(page)
  const everyDrawing = (): Drawing[] => [...drawings.values()]
  const boardOf = (page: string): Board | undefined => drawings.get(page)?.board

  /** Die Zeichnung der Seite; hat sie noch keine, eine leere. */
  function drawingAt(page: string): Drawing {
    const known = drawings.get(page)
    if (known) return known
    const fresh = shallowReactive<Drawing>({})
    drawings.set(page, fresh)
    return fresh
  }

  const draw = (page: string, board: Board): void => void (drawingAt(page).board = board)

  /** Die Zeichnung, in der `drawing` heute steht. */
  function today(drawing: Drawing): Drawing {
    const next = merged.get(drawing)
    return next ? today(next) : drawing
  }

  const forget = (page: string): void => void drawings.delete(page)

  /** Die Zeichnung zieht zu einer anderen Seite. Was diese schon hat, bleibt. */
  function move(from: string, to: string): void {
    const moving = drawings.get(from)
    if (!moving || from === to) return
    forget(from)
    const there = drawings.get(to)
    if (!there) return void drawings.set(to, moving)
    there.board ??= moving.board
    there.saved ??= moving.saved
    there.problem ??= moving.problem
    merged.set(moving, there)
  }

  /** Eine Seite steht vorn. Hat ihre Session inzwischen eine neue ID, zieht die Zeichnung mit (`keyOf`: heute). */
  function visit(key: string, page: Page, keyOf: (page: Page) => string): void {
    const former = [...visited].find(([old, seen]) => old !== key && boardOf(old) && keyOf(seen) === key)?.[0]
    visited.set(key, page)
    if (former !== undefined && !boardOf(key)) move(former, key)
    drawingAt(key)
  }

  return {
    shown,
    blank,
    tool,
    written,
    blocking,
    toggle,
    showOverApp,
    openBlank,
    close,
    returnFocus,
    drawingOf,
    drawingAt,
    everyDrawing,
    boardOf,
    draw,
    today,
    forget,
    move,
    visit
  }
})
