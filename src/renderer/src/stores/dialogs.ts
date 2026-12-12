import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import { renameBlock, type Session } from '../../../shared/session'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { m } from '../composables/use-i18n'
import { useOverlay } from '../composables/use-overlay'
import type { DialogPreset } from '../sessions/dialog-preset'
import { followCommands } from '../menus/window-commands'
import { useOverlaysStore } from './overlays'
import type { SessionId } from '../../../shared/brands'
import type { PaneId } from '../../../shared/pane'
import type { CapacityChoice, CapacityRequest } from '../frame/fixed-layout'

/** Die Dialoge des Workflow-Boards (`workflow-dialogs.ts`); `epic` sind die zu Epics (workflow-board/50). */
export type BoardDialog =
  | { kind: 'config' | 'new-ticket' | 'new-bug' | 'sunset' | 'edit-feature' }
  /** „Neues Feature“, in `epic` (⋯-Menü der Epic-Karte); sonst im geöffneten Epic. */
  | { kind: 'new-feature'; epic?: string | undefined }
  | { kind: 'epic'; epic: EpicDialog }

/**
 * Der Dialog zu Epics: `new`, `register` (ein nur über `epic:` bekanntes Epic eintragen), `edit`,
 * `delete`, `assign` (Features in ein Epic) und `pick` („Epic …“ an einem Feature).
 */
export type EpicDialog =
  | { kind: 'new' }
  | { kind: 'register' | 'edit' | 'delete' | 'assign'; id: string }
  | { kind: 'pick'; feature: string }

/**
 * Welcher Dialog offen ist (app-rahmen/52): höchstens einer. Ein neuer Dialog ist
 * ein Eintrag mehr; gegen die anderen sperrt `show`, nicht er selbst.
 */
type OpenDialog =
  | { kind: 'new-session'; preset?: DialogPreset | undefined }
  | { kind: 'rename'; sessionId: SessionId }
  | { kind: 'rename-shell'; shellId: string }
  /** „Verknüpfen …“ bzw. „Verknüpfung ändern …“ aus dem Kontextmenü des Session-Baums (sessions/55). */
  | { kind: 'link'; sessionId: SessionId }
  /** Die Suche nach Dateinamen. Sie macht jedem anderen Dialog Platz. */
  | { kind: 'search'; target?: { pane: PaneId; owner: number } }
  | { kind: 'workspace-capacity'; request: CapacityRequest; resolve(choice?: CapacityChoice): void }
  /** „Neue Session mit Datei…“ (session-templates/08): die Auswahl der Vorlagen, danach „Neue Session“. */
  | { kind: 'file-session'; paths: string[]; mention: string }
  | { kind: 'board'; dialog: BoardDialog }

/** Eine Rückfrage, die nur Ja oder Nein kennt (`confirm`). */
export interface ConfirmQuestion {
  title: string
  body?: string | undefined
  /** Der Knopf für Ja, etwa „Beenden“. */
  action: string
  /** Ja zerstört etwas: Der Knopf ist rot, vorgewählt ist „Abbrechen“. Sonst ist Ja vorgewählt. */
  destructive?: boolean | undefined
  /** Eine Kennung als Klasse am Dialog, etwa `stop-question` (Stile, E2E). */
  name?: string | undefined
}

interface PendingQuestion extends ConfirmQuestion {
  id: number
  resolve(confirmed: boolean): void
}

/**
 * Was über dem Hauptbereich liegt: der offene Dialog (`open`) und die
 * Rückfragen (`confirm`), die über ihm erscheinen. Aus dem Terminals-Store
 * gezogen (technik/136). Was davon oben liegt, weiß der Stapel der Overlays
 * (`overlays.ts`, technik/137): Der offene Dialog steht dort, sobald er gesetzt
 * ist, auch solange seine Komponente noch nachlädt.
 */
export const useDialogsStore = defineStore('dialogs', () => {
  const overlays = useOverlaysStore()
  const open = shallowRef<OpenDialog>()
  /** Rückfragen in der Reihe, die erste ist zu sehen. */
  const questions = shallowRef<PendingQuestion[]>([])
  const question = computed(() => questions.value[0])
  let questionCount = 0

  useOverlay('dialog', () => !!open.value && open.value.kind !== 'search')
  useOverlay('search', () => open.value?.kind === 'search')

  /** Ein Dialog außer der Suche ist offen: Darunter wechselt nichts. */
  const busy = (): boolean => !!open.value && open.value.kind !== 'search'

  /**
   * Öffnet `next`, wenn kein anderer Dialog offen ist und keine Rückfrage
   * wartet; die Suche macht Platz. Wer aus einem Dialog in einen anderen
   * wechselt, schließt erst den eigenen.
   */
  function show(next: OpenDialog): boolean {
    if (busy() || question.value) return false
    open.value = next
    return true
  }

  /** Schließt den offenen Dialog, mit `kind` nur, wenn er von dieser Art ist. */
  function close(kind?: OpenDialog['kind']): void {
    const shown = open.value
    if (kind && shown?.kind !== kind) return
    open.value = undefined
    if (shown?.kind === 'workspace-capacity') shown.resolve()
  }

  function chooseCapacity(request: CapacityRequest): Promise<CapacityChoice | undefined> {
    return new Promise((resolve) => {
      if (!show({ kind: 'workspace-capacity', request, resolve })) resolve(undefined)
    })
  }

  function answerCapacity(choice?: CapacityChoice): void {
    const shown = open.value
    if (shown?.kind !== 'workspace-capacity') return
    open.value = undefined
    shown.resolve(choice)
  }

  /** Öffnet den Dialog „Umbenennen“, wenn das bei der Session gerade geht. */
  function openRename(session: Session): void {
    if (!renameBlock(session, m())) show({ kind: 'rename', sessionId: session.id })
  }

  /**
   * Über einem Dialog öffnet sich die Suche nicht. Nicht jeder steht in `open`,
   * etwa der Hinweis zum Übernehmen. Darum zählt der Stapel der Overlays.
   */
  function showSearch(target?: { pane: PaneId; owner: number }): void {
    if (!overlays.has('dialog', 'search')) show({ kind: 'search', ...(target && { target }) })
  }
  const openSearch = (): void => showSearch()
  const openSearchIn = (pane: PaneId, owner: number): void => showSearch({ pane, owner })

  /**
   * Eine Rückfrage mit Ja und Nein, als Baustein für Dialoge, die nur fragen
   * (app-rahmen/52). Sie liegt über dem offenen Dialog; mehrere kommen der
   * Reihe nach. Esc, ✕, „Abbrechen“ und das Verschwinden zählen als Nein.
   */
  function confirm(asked: ConfirmQuestion): Promise<boolean> {
    return new Promise((resolve) => {
      questions.value = [...questions.value, { ...asked, id: ++questionCount, resolve }]
    })
  }

  /** Beantwortet die sichtbare Rückfrage. Danach kommt die nächste. */
  function answer(confirmed: boolean): void {
    const [first, ...rest] = questions.value
    if (!first) return
    questions.value = rest
    first.resolve(confirmed)
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  const follow = followOnce(() => [
    followCommands({ 'file-search': openSearch }),
    api.sessions.onStopQuestion(({ requestId, message, detail }) => {
      close('search')
      void confirm({
        title: message,
        body: detail,
        action: m().sessionDialogs.stop.stop,
        destructive: true,
        name: 'stop-question'
      }).then((confirmed) => api.sessions.answerStop({ requestId, confirmed }))
    })
  ])

  return {
    /** Nur zum Lesen: Öffnen und Schließen gehen über `show` und `close`. */
    open: computed(() => open.value),
    busy,
    show,
    close,
    openRename,
    openSearch,
    openSearchIn,
    chooseCapacity,
    answerCapacity,
    question,
    confirm,
    answer,
    follow
  }
})
