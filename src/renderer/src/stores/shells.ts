import type { CloudAction } from '../../../shared/sessions/cloud'
import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type { Refused } from '../../../shared/file-problem'
import type { TerminalId } from '../../../shared/brands'
import type { PaneId } from '../../../shared/pane'
import { isCallRefusal, type CallRefusal } from '../../../shared/cli-calls/types'
import type { PtyExit, ShellKept, ShellOpened } from '../../../shared/terminal'
import { CLOUD_SHELL_PREFIX, cleanShellName } from '../../../shared/terminal/shell-name'
import type { ShellProgram } from '../../../shared/terminal/shell-program'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { followCommands } from '../menus/window-commands'
import { reportError } from '../errors/report-error'
import { paneOfShell } from '../frame/layout'
import { shellOf } from '../frame/content-queries'
import { useViewStore } from './view'
import type { DropTarget } from './view-panes'
import { useViewTabsStore } from './view-tabs'
import { useViewPanesStore } from './view-panes'
import { useViewOpenStore } from './view-open'
import { m } from '../composables/use-i18n'
import {
  cleanTitle,
  numberTitles,
  seedNumbers,
  shellTitleText,
  startFolderLabel,
  startInOf,
  titleKey,
  type TitleNumber
} from '../terminal/shell-title'
import { folderName, shellEndOf, shellIdPrefix, type ShellEnd } from '../terminal/shell-facts'
import { useEditingStore } from './editing'
import { usePersonalTargetStore } from './personal-target'
import { useEnvironmentStore } from './environment'

/**
 * Eine Shell dieses Fensters (terminal/42, Begriff **Shell** in GLOSSARY.md).
 * Keine Session: Sie steht nicht in `sessions`, zählt in keinem Status-Zähler,
 * Filter, keiner Benachrichtigung und keinen Kosten.
 */
export interface ShellEntry {
  agent?: string
  /** Die Nummer, die dieses Fenster vergab (`shell.open`, `shellIdPrefix`). */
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
  /**
   * „Im Terminal öffnen“: der Ordner eines Worktrees, absolut, wie Git ihn
   * nennt (worktree-management/22); der Hauptprozess prüft ihn. Nie mit `startIn`.
   */
  worktree?: string
  /** Der Titel aus der Titel-Sequenz, bereinigt (terminal/47); ohne: „Terminal · Ordner“. */
  title?: string | undefined
  /** Der Name des Nutzers hat Vorrang vor den Titeln der Shell. */
  name?: string
  /** Sie überstand das Neuladen: Ihr Terminal bekommt zuerst ihren Puffer (terminal/48). */
  fromReload?: true
  /** Die Kennung ihres Terminals, sobald der Kern sie nennt (`terminal.opened`, terminal/77). */
  terminalId?: TerminalId
}

/**
 * Die Shells des Fensters in der Reihenfolge ihrer Erstellung. Sie leben so lange
 * wie das Fenster (Fenster-Bereich) und überstehen sein Neuladen: Die neue Seite
 * holt sie zuerst vom Hauptprozess (`restore`), ihre Terminals öffnen sie wieder
 * und bekommen den Puffer (terminal/48). Wohin eine neue kommt, entscheidet die
 * Anordnung (`viewOpen.open`, terminal/35).
 */
/** Wo eine neue Shell startet: ein Ordner relativ zur Umgebung oder der Ordner eines Worktrees. */
type ShellStart = string | { worktree: string }

/** Der Ordner der Shell als Felder des Eintrags; ohne Angabe die Wurzel. */
function startOf(start: ShellStart | undefined): Pick<ShellEntry, 'startIn' | 'worktree'> {
  if (typeof start === 'object') return { worktree: start.worktree }
  return start ? { startIn: start } : {}
}

/**
 * Nach dem Neuladen nennt der Hauptprozess nur den vollen Startordner: Liegt er
 * neben der Umgebung, startete die Shell im Ordner eines Worktrees.
 */
function keptStart(folder: string, root: string | undefined): ShellStart | undefined {
  const startIn = startInOf(folder, root)
  if (startIn) return startIn
  return root !== undefined && folder !== root ? { worktree: folder } : undefined
}

/** Der direkte Start einer CLI: Er steht, oder ein Grund mit eigenem Wort (cli-aufrufe/53), sonst `unavailable`. */
export type DirectStart =
  | { value: true }
  | Refused<
      CallRefusal | 'cancelled' | 'unknown' | 'unavailable' | 'permission-required' | 'no-folder' | 'no-environment'
    >
const notStarted = { reason: 'unavailable' } as const

export const useShellsStore = defineStore('shells', () => {
  const view = useViewStore()
  const viewOpen = useViewOpenStore()
  const viewPanes = useViewPanesStore()
  const viewTabs = useViewTabsStore()
  const shells = ref<ShellEntry[]>([])
  /** Vor den Nummern dieser Seite: Keine kommt zweimal, solange das Fenster lebt, auch über das Neuladen. */
  const prefix = shellIdPrefix(performance.getEntriesByType('navigation'), performance.timeOrigin)
  /** Wie viele Nummern diese Seite schon vergab. */
  let count = 0
  /** Die Shells, die das Neuladen überstanden (einmal je Seite). */
  let restoring: Promise<ReadonlySet<string> | undefined> | undefined
  /** Die Nummern, die der Hauptprozess über das Neuladen hielt (`restore`), bis sie in `numbers` stehen. */
  const reloadNumbers = new Map<string, number>()
  /** Was der Hauptprozess je Shell schon weiß (`shell.numbered`); ohne Eintrag gilt 1. */
  const sentNumbers = new Map<string, number>()

  /** Die Nummern der Shells des Fensters, für Zurück und Vor (`resolveWith`). */
  const ids = computed(() => new Set(shells.value.map(({ id }) => id)))
  /** Für die Anbieterwahl zählen nur Direktstarts. Gewöhnliche Shells bleiben außen vor. */
  const agentIds = computed(() => shells.value.flatMap(({ agent }) => (agent ? [agent] : [])))
  /** Die Shells in der Anordnung, gezeigt oder behalten: Ihre Kacheln tragen „in der Anordnung“. */
  const inArrangement = computed(
    () => new Set(viewPanes.arrangementPanes.flatMap(({ content }) => shellOf(content) ?? []))
  )

  function byId(id: string): ShellEntry | undefined {
    return shells.value.find((shell) => shell.id === id)
  }

  function change(id: string, update: Partial<Omit<ShellEntry, 'id'>>): void {
    shells.value = shells.value.map((shell) => (shell.id === id ? { ...shell, ...update } : shell))
  }

  /** Eine neue Shell, noch ohne Terminal: im neuen Eintrag die nächste Nummer. */
  function fresh(start: ShellStart | undefined): ShellEntry {
    return { id: `${prefix}${++count}`, state: 'open', connected: false, ...startOf(start) }
  }

  function create(start?: ShellStart): string {
    const entry = fresh(start)
    shells.value = [...shells.value, entry]
    return entry.id
  }

  /** Eine Nummer dieser Seite darf beim Laden keine gespeicherte Shell ersetzen. */
  function issuedHere(id: string): boolean {
    const serial = Number(id.slice(prefix.length))
    return Number.isInteger(serial) && serial > 0 && serial <= count && id === `${prefix}${serial}`
  }

  /**
   * Holt einmal je Seite die Shells, die das Neuladen des Fensters überstanden
   * (terminal/48), mit Zustand, Shell und Ordner; ihre Terminals öffnen sie
   * wieder. Sie stehen vor den Shells, die diese Seite schon öffnete; deren
   * Nummern tragen den Vorsatz der Seite und treffen keine alte. Das Ergebnis
   * sind ihre Nummern, für die gemerkte Anordnung. Scheitert es, beginnt das
   * Fenster ohne. Nur eine gelungene Abfrage belegt, welche Shells es noch hat.
   */
  function restore(): Promise<ReadonlySet<string> | undefined> {
    restoring ??= api.shell
      .kept()
      .catch((error: unknown) => {
        reportError('Shells nach dem Neuladen holen', error)
        return undefined
      })
      .then((answer: readonly ShellKept[] | undefined) => {
        if (!answer) return undefined
        // Der Hauptprozess kann auch Shells dieser Seite nennen. Nur die alten sind für die Anordnung ein Beleg.
        const kept = answer.filter(({ shellId }) => !issuedHere(shellId))
        shells.value = [
          ...kept.map(({ shellId, shell, folder, ended, number, title: raw, name, agent }): ShellEntry => {
            // Der Ordner aus „Terminal hier öffnen“ (terminal/46) oder der Worktree (worktree-management/22)
            // für Titel und Ordner der Kachel (terminal/47).
            const start = startOf(keptStart(folder, environment.environment?.path))
            // Der Titel schon vor dem Puffer, damit die Nummer für denselben Schlüssel gilt wie vorher.
            const title = raw === undefined ? undefined : cleanTitle(raw)
            if (number !== undefined) reloadNumbers.set(shellId, number)
            sentNumbers.set(shellId, number ?? 1)
            return {
              id: shellId,
              state: ended ? 'ended' : 'open',
              connected: false,
              shell,
              folder,
              fromReload: true,
              ...(agent && { agent }),
              ...start,
              ...(title === undefined ? {} : { title }),
              ...(name === undefined ? {} : { name })
            }
          }),
          ...shells.value
        ]
        return new Set(kept.map(({ shellId }) => shellId))
      })
    return restoring
  }

  /**
   * „Neues Terminal“: eine neue Shell in einem neuen Feld neben dem aktiven; ein
   * leeres aktives Feld füllt sie, ohne Anordnung steht sie im Vollbild
   * (Entscheidung 22). Ihr Terminal holt sich die Tastatur selbst. `start`:
   * ein Ordner relativ zur Umgebung („Terminal hier öffnen“, terminal/46) oder
   * `{ worktree }`, der absolute Ordner eines Worktrees („Im Terminal öffnen“,
   * worktree-management/22).
   */
  function openNew(start?: ShellStart): void {
    void viewOpen.open({ kind: 'shell', shell: create(start) })
  }

  /**
   * Wo „Neues Terminal“ ohne Ordner startet (worktree-management/22): in der
   * Ansicht eines Worktrees in ihm, sonst im Hauptordner. Für Karte, Kürzel,
   * Menü der App, Plus im Session-Baum, leeres Feld, Auswahl „Daneben“
   * und rechte Seitenleiste.
   */
  function startHere(): ShellStart | undefined {
    const path = view.worktree?.path
    return path ? { worktree: path } : undefined
  }

  /** „Neues Terminal“ für die gezeigte Ansicht (`startHere`). */
  function openHere(): void {
    withStartHere(openNew)
  }

  function withStartHere(open: (start?: ShellStart) => void) {
    const explicit = startHere()
    const personal = usePersonalTargetStore()
    if ((view.worktree && !personal.isPersonal(view.worktree.path ?? '')) || !personal.managed) return open(explicit)
    personal.shell(open)
  }

  async function startAgent(input: {
    instanceId: string
    cloud?: CloudAction
    prompt: string
    folder?: string | undefined
    name?: string | undefined
  }): Promise<DirectStart> {
    const { name, folder, instanceId, prompt } = input
    const choice = folder ? undefined : await usePersonalTargetStore().destination()
    if (choice === null) return input.cloud ? { reason: 'cancelled' } : notStarted
    const location = choice && choice.path !== environment.environment?.path ? { worktree: choice.path } : {}
    const result = await api.shell
      .startAgent({
        instanceId,
        prompt,
        ...(input.cloud && { cloud: input.cloud }),
        ...location,
        ...(folder && { folder })
      })
      .catch(() => undefined)
    if (!result) return input.cloud ? { reason: 'unknown' } : notStarted
    if ('reason' in result) return input.cloud || isCallRefusal(result.reason) ? { reason: result.reason } : notStarted
    await attachAgent(result.value, name, folder)
    return { value: true }
  }
  async function attachAgent(
    result: { shellId: string; folder: string; agent: string },
    name?: string,
    folder?: string
  ) {
    const { shellId: id, folder: cwd, agent } = result
    const entry: ShellEntry = {
      id,
      shell: agent,
      agent,
      folder: cwd,
      state: 'open',
      connected: false,
      fromReload: true,
      ...(folder && { startIn: folder })
    }
    if (!byId(id)) shells.value = [...shells.value, entry]
    if (name) rename(id, name)
    await viewOpen.open({ kind: 'shell', shell: id })
    return true
  }

  /** Hört auf das Menü der App, den Explorer und den Systemmonitor, solange das Fenster offen ist (terminal/46). */
  const follow = followOnce(() => [
    followCommands({ 'new-terminal': () => openHere() }),
    api.explorer.onTerminalChosen((folder) => openNew(folder)),
    // „Zeigen“ im Systemmonitor (systemmonitor/02): das Feld der Shell, ein offenes wird aktiv.
    api.shell.onShow((id) => void (byId(id) && viewOpen.open({ kind: 'shell', shell: id })))
  ])

  /**
   * „Neues Terminal“ im Fenster „Daneben“ (terminal/56): eine neue Shell im neuen
   * Feld an der Seite `target` eines Feldes oder am äußeren Rand; es wird aktiv.
   * Ohne offene Anordnung oder ohne dieses Feld entsteht keine Shell.
   */
  function openAt(target: DropTarget): void {
    if (!view.layout || (target.pane !== 'root' && !view.panes.some(({ id }) => id === target.pane))) return
    withStartHere((start) => {
      if (view.layout && (target.pane === 'root' || view.panes.some((p) => p.id === target.pane)))
        viewPanes.splitAt(target, { kind: 'shell', shell: create(start) })
    })
  }

  /** „Neues Terminal“ im leeren Feld: Die Shell füllt genau dieses Feld. */
  function openInto(pane: PaneId): void {
    withStartHere((start) => fillWithShell(pane, start))
  }

  /**
   * Die neue Shell füllt das leere, nicht gesperrte Feld `pane` des vorderen Tabs, wie „Daneben“ nur in der
   * gezeigten Anordnung; ohne `start` im Hauptordner.
   */
  function fillWithShell(pane: PaneId, start: ShellStart | undefined): void {
    if (!view.panes.some(({ id, content, locked }) => id === pane && !content && !locked)) return
    void viewPanes.fillPane(pane, { kind: 'shell', shell: create(start) })
  }

  /** Ein Klick auf die Kachel zeigt die Shell allein im losen Tab, oder ihren Tab, wenn sie schon in einem steht. */
  function show(id: string): Promise<boolean> {
    return viewOpen.showAlone({ kind: 'shell', shell: id })
  }

  /** Was der Hauptprozess beim Öffnen antwortet: Shell und Startordner, oder warum keine startet. */
  function opened(id: string, result: ShellOpened): void {
    if (!result.ok) {
      if (result.reason !== 'cancelled') ended(id, { kind: 'start-failed' })
      return
    }
    change(id, { shell: result.shell, folder: result.folder })
    const name = byId(id)?.name
    if (name) api.shell.rename({ shellId: id, name })
  }

  /** Der Kern nennt die Kennung ihres Terminals: Schließen geht ab jetzt über `terminal.close`. */
  function terminalOpened(id: string, terminalId: TerminalId): void {
    if (byId(id) && byId(id)?.terminalId !== terminalId) change(id, { terminalId })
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
   * Die Shell endete von selbst (`terminal.exit`): mit Code 0 verschwinden Kachel
   * und Feld, sonst bleiben sie mit dem Zustand als Wort (Entscheidung 8 und 10).
   */
  function exited(id: string, exit: PtyExit): void {
    const end = shellEndOf(exit)
    // Die CLI endet auch bei erfolgreicher Abgabe sofort. Kennung, Status und Diff bleiben lesbar.
    if (end || id.startsWith(CLOUD_SHELL_PREFIX)) ended(id, end)
    else remove(id)
  }

  /**
   * Kachel und Feld der Shell gehen: Ohne Teilung zeigt der lose Tab wieder,
   * was davor war, ein Workspace-Tab ein leeres Feld; aus den Tabs dahinter fällt sie ebenso.
   */
  function remove(id: string): void {
    const pane = paneOf(id)
    if (pane !== undefined && !viewPanes.keepMissing([pane])) void view.navigate({ type: 'drop-pane', pane })
    viewTabs.refreshHidden((content) => (shellOf(content) === id ? undefined : content))
    shells.value = shells.value.filter((shell) => shell.id !== id)
    sentNumbers.delete(id)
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
  const isLocked = (id: string): boolean =>
    viewPanes.retainedPanes.some(({ content, locked }) => locked && shellOf(content) === id)

  /**
   * „Terminal schließen“ (terminal/43): Die
   * Shell endet mit allem, was in ihr läuft, Kachel und Feld gehen sofort.
   * Eine offene fragt, solange in ihr ein Programm läuft; ohne Zustimmung bleibt sie.
   */
  async function close(id: string): Promise<void> {
    const shell = byId(id)
    if (!shell || closing.has(id) || isLocked(id)) return
    closing.add(id)
    try {
      if (shell.state === 'open' && !(await agreesToClose(id))) return
      if (!byId(id) || isLocked(id)) return
      // Ohne Kennung (noch beim Öffnen) über die Nummer: `forget` bricht das Öffnen ab und beendet, was schon läuft.
      const { terminalId } = byId(id)!
      if (terminalId) api.terminal.close({ terminalId })
      else api.shell.forget({ shellId: id })
      remove(id)
    } finally {
      closing.delete(id)
    }
  }

  /**
   * „Neu öffnen“ einer beendeten Shell: eine neue im selben Ordner an derselben
   * Stelle, im Raster wie in ihrem Feld (auch in der Anordnung hinter dem
   * Raster). Sie bekommt eine neue Nummer; die alte vergisst der Hauptprozess.
   */
  function reopen(id: string): void {
    const old = byId(id)
    if (old?.state !== 'ended' || old.agent) return
    if (old.end?.kind === 'restart-blocked') api.terminal.reconnect()
    api.shell.forget({ shellId: id })
    sentNumbers.delete(id)
    const start = old.worktree === undefined ? old.startIn : { worktree: old.worktree }
    const entry = { ...fresh(start), ...(old.name ? { name: old.name } : {}) }
    shells.value = shells.value.map((shell) => (shell.id === id ? entry : shell))
    const content = { kind: 'shell' as const, shell: entry.id }
    const pane = paneOf(id)
    if (pane !== undefined) {
      void view.navigate({ type: 'replace', pane, content })
      viewPanes.activate(pane)
    }
    viewTabs.refreshHidden((kept) => (shellOf(kept) === id ? content : kept))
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
    const keys = shells.value.map((shell) => ({ id: shell.id, key: titleKey(shell, rootName.value) }))
    // Erst beim Zählen, damit der Schlüssel mit dem Namen der Umgebung gilt (Entscheidung 19).
    const seeds = keys.flatMap(({ id, key }) => {
      const number = reloadNumbers.get(id)
      return number === undefined ? [] : [{ id, key, number }]
    })
    for (const { id } of seeds) reloadNumbers.delete(id)
    numbers = numberTitles(seedNumbers(numbers, seeds), keys)
    return numbers
  })

  /**
   * Meldet dem Hauptprozess jede neue Nummer einer Shell, die er kennt (sie hat
   * ihre Antwort auf `shell.open`, `shell`), auch die 1 nach einer höheren:
   * Nach dem Neuladen bekommt die neue Seite sie mit `kept` zurück.
   */
  watch(numbered, (current) => {
    for (const shell of shells.value) {
      const number = current.get(shell.id)?.number ?? 1
      if (shell.shell === undefined || (sentNumbers.get(shell.id) ?? 1) === number) continue
      sentNumbers.set(shell.id, number)
      api.shell.numbered({ shellId: shell.id, number })
    }
  })

  /** Der Titel der Shell, wie Kachel, Feld und Baum ihn zeigen (terminal/47). */
  function titleOf(id: string): string {
    const shell = byId(id)
    return (
      shell?.name ??
      shellTitleText(shell ?? {}, rootName.value, numbered.value.get(id)?.number ?? 1, m().environment.shell)
    )
  }

  function rename(id: string, raw: string): void {
    const shell = byId(id)
    const name = cleanShellName(raw)
    if (!shell || !name || shell.name === name) return
    change(id, { name })
    if (shell.folder !== undefined) api.shell.rename({ shellId: id, name })
  }

  /** Der Startordner relativ zur Umgebung, klein unter dem Titel: „Minimap/src“; im Worktree sein Name. */
  function folderOf(id: string): string | undefined {
    const shell = byId(id)
    if (shell?.worktree !== undefined) return folderName(shell.worktree)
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
    agentIds,
    inArrangement,
    byId,
    titleOf,
    rename,
    folderOf,
    retitled,
    restore,
    create,
    openNew,
    startAgent,
    attachAgent,
    withStartHere,
    openHere,
    openAt,
    follow,
    openInto,
    show,
    opened,
    terminalOpened,
    connected,
    ended,
    exited,
    close,
    isLocked,
    reopen,
    paneOf,
    hasKeys,
    program
  }
})
