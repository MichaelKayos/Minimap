import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { PaneId } from '../../../shared/pane'
import type { ShellOpened } from '../../../shared/terminal'
import { paneOfShell } from '../shell/layout'
import { shellOf } from '../shell/main-view'
import { useViewStore, type DropTarget } from './view'

/**
 * Eine Shell dieses Fensters (terminal/42, Begriff **Shell** in GLOSSARY.md).
 * Keine Session: Sie steht nicht in `sessions`, zählt in keinem Status-Zähler,
 * Filter, keiner Benachrichtigung und keinen Kosten.
 */
export interface ShellEntry {
  /** Die Nummer, die dieses Fenster vergab (`shell.open`). */
  id: string
  /** `ended`: Die Shell endete von selbst oder startete nicht; was dann folgt, regelt terminal/43. */
  state: 'open' | 'ended'
  /** Bis die erste Ausgabe kommt: „Terminal wird verbunden“ (Entscheidung 16). */
  connected: boolean
  /** Die Shell, etwa `pwsh` oder `zsh`, sobald der Hauptprozess sie nennt. */
  shell?: string
  /** Der Startordner, sobald der Hauptprozess ihn nennt. */
  folder?: string
}

/**
 * Die Shells des Fensters in der Reihenfolge ihrer Erstellung. Sie leben so lange
 * wie das Fenster (Fenster-Bereich): Beim Neuladen beginnt die Liste leer, der
 * Hauptprozess beendet die alten (bis terminal/48). Wohin eine neue kommt,
 * entscheidet die Anordnung (`view.open`, terminal/35).
 */
export const useShellsStore = defineStore('shells', () => {
  const view = useViewStore()
  const shells = ref<ShellEntry[]>([])
  /** Wie viele Nummern dieses Fenster schon vergab: Keine kommt zweimal. */
  let count = 0

  /** Die Nummern der Shells des Fensters, für Zurück und Vor (`resolveWith`). */
  const ids = computed(() => new Set(shells.value.map(({ id }) => id)))
  /** Die Shells in der Anordnung, gezeigt oder behalten: Ihre Kacheln tragen „in der Anordnung“. */
  const inArrangement = computed(() => new Set(view.arrangementPanes.flatMap(({ content }) => shellOf(content) ?? [])))

  function byId(id: string): ShellEntry | undefined {
    return shells.value.find((shell) => shell.id === id)
  }

  function change(id: string, update: Partial<Omit<ShellEntry, 'id'>>): void {
    shells.value = shells.value.map((shell) => (shell.id === id ? { ...shell, ...update } : shell))
  }

  function create(): string {
    const id = String(++count)
    shells.value = [...shells.value, { id, state: 'open', connected: false }]
    return id
  }

  /**
   * „Neues Terminal“: eine neue Shell in einem neuen Feld neben dem aktiven; ein
   * leeres aktives Feld füllt sie, ohne Anordnung steht sie im Vollbild
   * (Entscheidung 22). Ihr Terminal holt sich die Tastatur selbst.
   */
  function openNew(): void {
    view.open({ kind: 'shell', shell: create() })
  }

  /**
   * „Neues Terminal“ im Fenster „Daneben“ (terminal/50): eine neue Shell im neuen
   * Feld an der Seite `target` eines Feldes oder am äußeren Rand; es wird aktiv.
   * Ohne offene Anordnung oder ohne dieses Feld entsteht keine Shell.
   */
  function openAt(target: DropTarget): void {
    if (!view.layout || (target.pane !== 'root' && !view.panes.some(({ id }) => id === target.pane))) return
    view.splitAt(target, { kind: 'shell', shell: create() })
  }

  /** „Neues Terminal“ im leeren Feld: Die Shell füllt genau dieses Feld. */
  function openInto(pane: PaneId): void {
    view.dispatch({ type: 'replace', pane, content: { kind: 'shell', shell: create() } })
    view.activate(pane)
  }

  /** Ein Klick auf die Kachel: Ihr Feld wird aktiv, sonst bekommt sie ein neues (Entscheidung 22). */
  function show(id: string): void {
    view.open({ kind: 'shell', shell: id })
  }

  /** Was der Hauptprozess beim Öffnen antwortet: Shell und Startordner, oder warum keine startet. */
  function opened(id: string, result: ShellOpened): void {
    if (result.ok) change(id, { shell: result.shell, folder: result.folder })
    else ended(id)
  }

  /** Die erste Ausgabe ist da: Die Shell ist verbunden. */
  function connected(id: string): void {
    if (byId(id)?.connected === false) change(id, { connected: true })
  }

  function ended(id: string): void {
    change(id, { state: 'ended', connected: true })
  }

  /** Das Feld der gezeigten Anordnung mit der Shell. */
  function paneOf(id: string): PaneId | undefined {
    return view.layout && paneOfShell(view.layout, id)?.id
  }

  /** Ob die Shell die Tastatur bekommt: wenn sie im aktiven Feld steht. */
  function hasKeys(id: string): boolean {
    const pane = paneOf(id)
    return pane !== undefined && pane === view.activePane
  }

  return {
    shells,
    ids,
    inArrangement,
    byId,
    openNew,
    openAt,
    openInto,
    show,
    opened,
    connected,
    ended,
    paneOf,
    hasKeys
  }
})
