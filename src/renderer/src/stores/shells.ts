import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { PaneId } from '../../../shared/pane'
import type { PtyExit, ShellKept, ShellOpened } from '../../../shared/terminal'
import type { ShellProgram } from '../../../shared/terminal/shell-program'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { followCommands } from '../menus/window-commands'
import { reportError } from '../errors/report-error'
import { paneOfShell } from '../frame/layout'
import { shellOf } from '../frame/main-view'
import { useViewStore, type DropTarget } from './view'
import { m } from '../composables/use-i18n'
import {
  cleanTitle,
  numberTitles,
  shellTitleText,
  startFolderLabel,
  startInOf,
  titleKey,
  type TitleNumber
} from '../terminal/shell-title'
import { folderName, shellEndOf, type ShellEnd } from '../terminal/shell-facts'
import { useEditingStore } from './editing'
import { useEnvironmentStore } from './environment'

/**
 * Eine Shell dieses Fensters (terminal/42, Begriff **Shell** in GLOSSARY.md).
 * Keine Session: Sie steht nicht in `sessions`, zählt in keinem Status-Zähler,
 * Filter, keiner Benachrichtigung und keinen Kosten.
 */
export interface ShellEntry {
  /** Die Nummer, die dieses Fenster vergab (`shell.open`). */
  id: string
  /** `ended`: Die Shell endete nicht mit Code 0 oder startete nicht; die Kachel bleibt (terminal/43). */
  state: 'open' | 'ended'
  /** Wie sie endete, für den Zustand als Wort (Entscheidung 8); fehlt nach dem Neuladen, bis ihr Ende wieder kommt. */
  end?: ShellEnd
  /** Bis die erste Ausgabe kommt: „Terminal wird verbunden“ (Entscheidung 16). */
  connected: boolean
  /** Die Shell, etwa `pwsh` oder `zsh`, sobald der Hauptprozess sie nennt. */
  shell?: string
  /** Der Startordner, sobald der Hauptprozess ihn nennt. */
  folder?: string
  /** „Terminal hier öffnen“: der gewünschte Ordner relativ zur Umgebung (terminal/46); ohne die Wurzel. */
  startIn?: string
  /** Der Titel aus der Titel-Sequenz, bereinigt (terminal/47); ohne: „Terminal · Ordner“. */
  title?: string | undefined
}

/**
 * Die Shells des Fensters in der Reihenfolge ihrer Erstellung. Sie leben so lange
 * wie das Fenster (Fenster-Bereich) und überstehen sein Neuladen: Die neue Seite
 * holt sie zuerst vom Hauptprozess (`restore`), ihre Terminals öffnen sie wieder
 * und bekommen den Puffer (terminal/48). Wohin eine neue kommt, entscheidet die
 * Anordnung (`view.open`, terminal/35).
 */
export const useShellsStore = defineStore('shells', () => {
  const view = useViewStore()
  const shells = ref<ShellEntry[]>([])
  /** Wie viele Nummern dieses Fenster schon vergab, auch vor dem Neuladen: Keine kommt zweimal. */
  let count = 0
  /** Die Shells, die das Neuladen überstanden; bis sie da sind, vergibt das Fenster keine Nummer. */
  let restoring: Promise<ReadonlySet<string>> | undefined
  let restored = false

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

  function create(startIn?: string): string {
    const id = String(++count)
    shells.value = [...shells.value, { id, state: 'open', connected: false, ...(startIn ? { startIn } : {}) }]
    return id
  }

  /**
   * Holt einmal je Seite die Shells, die das Neuladen des Fensters überstanden
   * (terminal/48), mit Zustand, Shell und Ordner; ihre Terminals öffnen sie
   * wieder. Neue Nummern zählen danach weiter. Das Ergebnis sind ihre Nummern,
   * für die gemerkte Anordnung. Scheitert es, beginnt das Fenster ohne.
   */
  function restore(): Promise<ReadonlySet<string>> {
    restoring ??= api.shell
      .kept()
      .catch((error: unknown) => {
        reportError('Shells nach dem Neuladen holen', error)
        return []
      })
      // Ohne Antwort gilt: keine.
      .then((answer: readonly ShellKept[] | undefined) => {
        const kept = answer ?? []
        const known = new Set(shells.value.map(({ id }) => id))
        const back = kept.filter(({ shellId }) => !known.has(shellId))
        shells.value = [
          ...back.map(({ shellId, shell, folder, ended }): ShellEntry => {
            // Der Ordner aus „Terminal hier öffnen“ (terminal/46) für Titel und Ordner der Kachel (terminal/47).
            const startIn = startInOf(folder, environment.environment?.path)
            return {
              id: shellId,
              state: ended ? 'ended' : 'open',
              connected: false,
              shell,
              folder,
              ...(startIn ? { startIn } : {})
            }
          }),
          ...shells.value
        ]
        count = Math.max(count, ...kept.map(({ shellId }) => Number(shellId)).filter(Number.isSafeInteger))
        restored = true
        return new Set(kept.map(({ shellId }) => shellId))
      })
    return restoring
  }

  /** Holt das Fenster gerade die Shells vom Neuladen, erst danach: Sonst bekäme eine neue die Nummer einer alten. */
  function afterRestore(act: () => void): void {
    if (!restoring || restored) return act()
    void restoring.then(act)
  }

  /**
   * „Neues Terminal“: eine neue Shell in einem neuen Feld neben dem aktiven; ein
   * leeres aktives Feld füllt sie, ohne Anordnung steht sie im Vollbild
   * (Entscheidung 22). Ihr Terminal holt sich die Tastatur selbst. `startIn`:
   * ein Ordner relativ zur Umgebung („Terminal hier öffnen“, terminal/46).
   */
  function openNew(startIn?: string): void {
    afterRestore(() => void view.open({ kind: 'shell', shell: create(startIn) }))
  }

  /** Hört auf das Menü der App und den Explorer, solange das Fenster offen ist (terminal/46). */
  const follow = followOnce(() => [
    followCommands({ 'new-terminal': () => openNew() }),
    api.explorer.onTerminalChosen((folder) => openNew(folder))
  ])

  /**
   * „Neues Terminal“ im Fenster „Daneben“ (terminal/56): eine neue Shell im neuen
   * Feld an der Seite `target` eines Feldes oder am äußeren Rand; es wird aktiv.
   * Ohne offene Anordnung oder ohne dieses Feld entsteht keine Shell.
   */
  function openAt(target: DropTarget): void {
    afterRestore(() => {
      if (!view.layout || (target.pane !== 'root' && !view.panes.some(({ id }) => id === target.pane))) return
      view.splitAt(target, { kind: 'shell', shell: create() })
    })
  }

  /** „Neues Terminal“ im leeren Feld: Die Shell füllt genau dieses Feld. */
  function openInto(pane: PaneId): void {
    afterRestore(() => {
      void view.navigate({ type: 'replace', pane, content: { kind: 'shell', shell: create() } })
      view.activate(pane)
    })
  }

  /** Ein Klick auf die Kachel: Ihr Feld wird aktiv, sonst bekommt sie ein neues (Entscheidung 22). */
  function show(id: string): void {
    void view.open({ kind: 'shell', shell: id })
  }

  /** Was der Hauptprozess beim Öffnen antwortet: Shell und Startordner, oder warum keine startet. */
  function opened(id: string, result: ShellOpened): void {
    if (result.ok) change(id, { shell: result.shell, folder: result.folder })
    else ended(id, { kind: 'start-failed' })
  }

  /** Die erste Ausgabe ist da: Die Shell ist verbunden. */
  function connected(id: string): void {
    if (byId(id)?.connected === false) change(id, { connected: true })
  }

  /** Die Shell ist beendet, mit dem Grund, wenn er bekannt ist (terminal/43). */
  function ended(id: string, end?: ShellEnd): void {
    change(id, { state: 'ended', connected: true, ...(end ? { end } : {}) })
  }

  /**
   * Die Shell endete von selbst (`shell.exit`): mit Code 0 verschwinden Kachel
   * und Feld, sonst bleiben sie mit dem Zustand als Wort (Entscheidung 8 und 10).
   */
  function exited(id: string, exit: PtyExit): void {
    const end = shellEndOf(exit)
    if (end) ended(id, end)
    else remove(id)
  }

  /**
   * Kachel und Feld der Shell gehen: Ohne Teilung zeigt das Fenster wieder,
   * was davor war; aus der Anordnung hinter dem Raster fällt sie ebenso.
   */
  function remove(id: string): void {
    const pane = paneOf(id)
    if (pane !== undefined) void view.navigate(view.isSplit ? { type: 'close', pane } : { type: 'leave' })
    view.refreshParked((content) => (shellOf(content) === id ? undefined : content))
    shells.value = shells.value.filter((shell) => shell.id !== id)
  }

  /**
   * Läuft in der offenen Shell ein Programm (terminal/49), fragt es, mit seinem
   * Namen, wenn er bekannt ist; ohne Programm schließt sie ohne Frage.
   */
  async function agreesToClose(id: string): Promise<boolean> {
    const found = await program(id)
    if (!found.running) return true
    const text = m().environment.shellClose
    const answer = await useEditingStore().ask({
      message: found.command ? text.running(found.command) : text.runningUnnamed,
      choices: [
        { id: 'close', label: text.close },
        { id: 'cancel', label: text.cancel }
      ],
      cancelId: 'cancel',
      defaultId: 'cancel'
    })
    return answer === 'close'
  }

  /** Die Shells, deren Schließen gerade fragt: Ein zweiter Klick fragt nicht noch einmal. */
  const closing = new Set<string>()

  /**
   * „Schließen“, ✕ und `Strg+Umschalt+W` (terminal/43, Entscheidung 21): Die
   * Shell endet mit allem, was in ihr läuft, Kachel und Feld gehen sofort.
   * Eine offene fragt, solange in ihr ein Programm läuft; ohne Zustimmung bleibt sie.
   */
  async function close(id: string): Promise<void> {
    const shell = byId(id)
    if (!shell || closing.has(id)) return
    closing.add(id)
    try {
      if (shell.state === 'open' && !(await agreesToClose(id))) return
      if (!byId(id)) return
      api.shell.close({ shellId: id })
      remove(id)
    } finally {
      closing.delete(id)
    }
  }

  /** Zeigt das Feld eine Shell, schließt sie diese wie ✕ in ihrer Kopfzeile; sonst `false`. */
  function closeIn(pane: PaneId | undefined): boolean {
    const id = pane === undefined ? undefined : shellOf(view.contentOf(pane))
    if (id === undefined) return false
    void close(id)
    return true
  }

  /**
   * „Neu öffnen“ einer beendeten Shell: eine neue im selben Ordner an derselben
   * Stelle, im Raster wie in ihrem Feld (auch in der Anordnung hinter dem
   * Raster). Sie bekommt eine neue Nummer; die alte vergisst der Hauptprozess.
   */
  function reopen(id: string): void {
    afterRestore(() => {
      const old = byId(id)
      if (old?.state !== 'ended') return
      api.shell.forget({ shellId: id })
      const fresh: ShellEntry = { id: String(++count), state: 'open', connected: false }
      if (old.startIn) fresh.startIn = old.startIn
      shells.value = shells.value.map((shell) => (shell.id === id ? fresh : shell))
      const content = { kind: 'shell' as const, shell: fresh.id }
      const pane = paneOf(id)
      if (pane !== undefined) {
        void view.navigate({ type: 'replace', pane, content })
        view.activate(pane)
      }
      view.refreshParked((kept) => (shellOf(kept) === id ? content : kept))
    })
  }

  /**
   * Die Nummern gleicher Titel (Entscheidung 19). Was eine Shell schon trug,
   * merkt sich die Zuordnung; nur ein Wechsel ihres Titels gibt die Nummer frei.
   */
  let numbers: ReadonlyMap<string, TitleNumber> = new Map()
  const environment = useEnvironmentStore()
  /** Der Name der Umgebung: der Ordnername einer Shell in ihrer Wurzel. */
  const rootName = computed(() => environment.environment?.name)
  const numbered = computed(() => {
    numbers = numberTitles(
      numbers,
      shells.value.map((shell) => ({ id: shell.id, key: titleKey(shell, rootName.value) }))
    )
    return numbers
  })

  /** Der Titel der Shell, wie Kachel, Feld und Baum ihn zeigen (terminal/47). */
  function titleOf(id: string): string {
    const texts = { title: m().environment.shell.title, numbered: m().environment.shellTitle.numbered }
    return shellTitleText(byId(id) ?? {}, rootName.value, numbered.value.get(id)?.number ?? 1, texts)
  }

  /** Der Startordner relativ zur Umgebung, klein unter dem Titel: „Minimap/src“. */
  function folderOf(id: string): string | undefined {
    const shell = byId(id)
    const name = rootName.value ?? (shell?.startIn ? undefined : folderName(shell?.folder))
    return name ? startFolderLabel(name, shell?.startIn) : undefined
  }

  /** Die Shell setzt einen Titel (OSC 0/2); ein leerer oder nur der Pfad einer `.exe` fällt auf den Standard zurück. */
  function retitled(id: string, raw: string): void {
    const title = cleanTitle(raw)
    if (byId(id)?.title === title) return
    change(id, { title })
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

  /**
   * Läuft in der Shell gerade ein Programm (terminal/49)? Für die Rückfrage beim
   * Schließen (terminal/43), erst dann gefragt. Eine Shell, die nicht offen ist,
   * hat keines; ohne Antwort gilt „läuft“ (lieber einmal zu viel fragen).
   */
  async function program(id: string): Promise<ShellProgram> {
    if (byId(id)?.state !== 'open') return { running: false }
    try {
      return await api.shell.program({ shellId: id })
    } catch {
      return { running: true }
    }
  }

  return {
    shells,
    ids,
    inArrangement,
    byId,
    titleOf,
    folderOf,
    retitled,
    restore,
    openNew,
    openAt,
    follow,
    openInto,
    show,
    opened,
    connected,
    ended,
    exited,
    close,
    closeIn,
    reopen,
    paneOf,
    hasKeys,
    program
  }
})
