import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { renameBlock, type Session, type StopQuestion } from '../../../shared/session'
import { api } from '../app/api'
import { m } from '../i18n'
import { useOverlaysStore } from './overlays'

/** Welches Ticket eine neue Session bekommt und in welche Spalte es dabei wechselt. */
export interface TicketLink {
  path: string
  stage?: string | undefined
}

/**
 * Womit der Dialog „Neue Session“ beginnt: für ein Ticket, oder nur mit einem
 * Prompt aus einer Vorlage ohne Feature (session-templates/07 und 08).
 */
export interface DialogPreset {
  name: string
  prompt: string
  ticket?: {
    path: string
    /** „#03“ */
    label: string
    /** Die Zielspalte aus der Konfiguration, falls das Ticket dorthin kann. */
    moveTo?: { id: string; title: string } | undefined
    defaultMove: boolean
    alreadyLinked: boolean
    /** Was die Session tut (`sessionPhase`): Name des Starts („Triagieren“) und ein Satz dazu. */
    phase?: { action: string; explain: string } | undefined
  }
  /** Ohne Ticket-Block mit einem Ticket verknüpfen, wie der Start aus „Neues Feature“ (session-templates/11). */
  link?: TicketLink | undefined
}

/**
 * Was über dem Hauptbereich liegt: die Dialoge „Neue Session“ und
 * „Umbenennen“, die Rückfragen vor dem Beenden, die Suche nach Dateinamen und
 * die Auswahl der Vorlagen für eine Datei. Aus dem Terminals-Store gezogen
 * (technik/136). Was davon oben liegt, weiß der Stapel der Overlays (`overlays.ts`, technik/137).
 */
export const useDialogsStore = defineStore('dialogs', () => {
  const overlays = useOverlaysStore()
  /** Der Dialog „Neue Session“ ist offen. */
  const dialogOpen = ref(false)
  /** Vorbelegung des Dialogs, solange er für ein Ticket offen ist. */
  const dialogPreset = shallowRef<DialogPreset>()
  /** Die Session im Dialog „Umbenennen“. */
  const renameId = ref<string>()
  /** Die Suche nach Dateinamen ist offen. Sie liegt über allem, was zu sehen ist. */
  const searchOpen = ref(false)
  /** Rückfragen vor dem Beenden, die erste ist zu sehen. */
  const stopQuestions = shallowRef<StopQuestion[]>([])
  const stopQuestion = computed(() => stopQuestions.value[0])
  /**
   * „Neue Session mit Datei…“ (session-templates/08): Die Auswahl der Vorlagen
   * für eine Session ohne Feature ist offen, mit dieser Datei. Danach öffnet
   * sich „Neue Session“ mit dem Prompt.
   */
  const fileSession = shallowRef<{ paths: string[]; mention: string }>()

  /** „Neue Session“ oder „Umbenennen“ ist offen: Darunter wechselt nichts. */
  const busy = (): boolean => dialogOpen.value || !!renameId.value

  function showDialog(preset: DialogPreset | undefined): void {
    dialogPreset.value = preset
    dialogOpen.value = true
  }

  function closeDialog(): void {
    dialogOpen.value = false
    dialogPreset.value = undefined
  }

  /** Öffnet den Dialog „Umbenennen“, wenn das bei der Session gerade geht. */
  function openRename(session: Session): void {
    if (!dialogOpen.value && !stopQuestion.value && !renameBlock(session, m())) renameId.value = session.id
  }

  function closeRename(): void {
    renameId.value = undefined
  }

  /**
   * Über einem Dialog öffnet sich die Suche nicht. Nicht jeden kennt dieser
   * Stand, etwa den Hinweis zum Übernehmen. Darum zählt der Stapel der Overlays.
   */
  function openSearch(): void {
    if (busy() || overlays.has('dialog', 'search')) return
    searchOpen.value = true
  }

  function closeSearch(): void {
    searchOpen.value = false
  }

  /** Beantwortet die sichtbare Rückfrage. Danach kommt die nächste. */
  function answerStop(confirmed: boolean): void {
    const [question, ...rest] = stopQuestions.value
    if (!question) return
    stopQuestions.value = rest
    api.sessions.answerStop({ requestId: question.requestId, confirmed })
  }

  function openFileSession(paths: string[], mention: string): void {
    fileSession.value = { paths, mention }
  }

  function closeFileSession(): void {
    fileSession.value = undefined
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  let following = false
  function follow(): void {
    if (following) return
    following = true
    api.search.onRequested(openSearch)
    api.sessions.onStopQuestion((question) => {
      closeSearch()
      stopQuestions.value = [...stopQuestions.value, question]
    })
  }

  return {
    dialogOpen,
    dialogPreset,
    busy,
    showDialog,
    closeDialog,
    renameId,
    openRename,
    closeRename,
    searchOpen,
    openSearch,
    closeSearch,
    stopQuestion,
    answerStop,
    fileSession,
    openFileSession,
    closeFileSession,
    follow
  }
})
