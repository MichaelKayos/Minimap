/**
 * Das Workflow-Board eines Fensters: der gelesene Stand der Features und
 * Tickets, was gerade zu sehen ist, und die Änderungen an Tickets
 * (.scratch/workflow-board/specs/ai-workflow.md).
 */
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import type { PendingLink, SaveConfigResult } from '../../../shared/contract/workflow'
import type { Session } from '../../../shared/session'
import {
  attentionCounts,
  columnOf,
  liveSession,
  moveRefusal,
  needsYouFirst,
  nextStart as nextStartOf,
  restorableTickets,
  sessionLookup,
  sessionMove,
  sessionPhase,
  statusColumn,
  ticketOfSession,
  ticketSessionState,
  type AttentionCounts,
  type MoveRefusal,
  type NextStart,
  type SessionPhase,
  type TicketSessionState
} from '../../../shared/workflow/board'
import type {
  BoardPreferences,
  ConfigSource,
  ManualStatus,
  Ticket,
  TicketChange,
  WorkflowConfig,
  WorkflowConfigState,
  WorkflowSnapshot
} from '../../../shared/workflow/model'
import {
  fillPrompt,
  freeSessionPrompt,
  sessionName,
  type PromptFeature,
  type PromptSubject
} from '../../../shared/workflow/prompt'
import {
  defaultFor,
  mergeTemplates,
  templatesFor,
  ticketEntry,
  templateTarget,
  type SeedEntry,
  type SessionTemplate,
  type TemplateContent,
  type TemplateDeleteResult,
  type TemplateEntry,
  type TemplateFileOrigin,
  type TemplateLists,
  type TemplateWriteResult
} from '../../../shared/workflow/templates'
import { fillWorktreePlaceholders } from '../../../shared/git/worktree-agent'
import { builtinTemplates as builtinSet } from '../../../shared/workflow/builtin-templates'
import { followValue } from '../../../shared/contract/follow-value'
import { api } from '../app/api'
import { currentLanguage, m } from '../composables/use-i18n'
import { errorText, fileProblemMessage } from '../shell/readable-error'
import { reportError } from '../shell/report-error'
import { noticeTone } from '../workflow/workflow-notices'
import { useSessionsStore } from './sessions'
import { viaOf } from '../shell/main-view'
import type { TicketLink } from '../shell/dialog-preset'
import { useNewSessionStore } from './new-session'
import { NOTICE_TTL, useNoticesStore, type NoticeAction } from './notices'
import { useTerminalsStore } from './terminals'
import { useWorktreesStore } from './worktrees'
import { sessionInWorktree } from '../../../shared/git/worktree-preselect'
import { useViewStore } from './view'
import { epicActions } from './workflow-epics'

type WorkflowView = 'features' | 'board'

/**
 * Mit welcher Vorlage eine Session startet (session-templates/05): ohne Wahl
 * die Standard-Vorlage des Einstiegs. `text` ist der im Auswahldialog
 * geänderte Prompt; er gilt wörtlich für genau diese Session, die Vorlage
 * bleibt, wie sie ist.
 *
 * `withOptions`: „Mit Optionen…“ im Auswahldialog (session-templates/11).
 * Statt gleich zu starten, öffnet sich der Dialog „Neue Session“ mit diesem
 * Prompt; bei einem Ticket mit dessen Block (Spalte beim Start, Hinweis auf
 * verknüpfte Sessions), und die Session hängt danach am Ticket.
 */
export interface TemplateChoice {
  template: SessionTemplate
  text?: string | undefined
  withOptions?: boolean | undefined
}

/**
 * Eine Anfrage an Vorlagen, die selbst scheiterte: Der Router hat den Fehler
 * protokolliert, die Oberfläche sagt nur, dass es nicht ging (technik/164).
 */
const requestFailed = { kind: 'failed', reason: 'failed', entry: '' } as const

/** Die Rückfrage vor einem neuen Start an einem Ticket, dessen Session noch läuft (session-templates/11). */
export interface StartQuestion {
  path: string
  sessionId: string
  /** Alt+Klick: „Trotzdem neue starten“ öffnet den Dialog „Neue Session“ statt gleich zu starten. */
  withOptions?: boolean | undefined
}

/** Der Start an einem Ticket: Einstieg (sonst der der Karte) und die Wahl im Auswahldialog. */
interface TicketStart {
  entry?: TemplateEntry | undefined
  choice?: TemplateChoice | undefined
}

/**
 * Eine Änderung, die nicht geschrieben wurde: weil sich die Datei inzwischen
 * geändert hat (`changed`) oder das Schreiben scheiterte (`failed`). Sie
 * bleibt je Ticket stehen, bis sie erneut angewandt oder verworfen wird,
 * auch wenn dazwischen ein anderes Ticket offen ist.
 */
interface PendingChange {
  path: string
  change: TicketChange
  reason: 'changed' | 'failed'
  /** Was die Änderung war, in Worten: „Kriterium „b“ abhaken“. */
  description: string
  /** Bei `failed`: was das System sagte. */
  message?: string | undefined
}

/**
 * Was ein Hinweis anbieten kann. `kind` sagt der Oberfläche, worum es geht
 * (etwa für ein Symbol oder einen Test), `run` tut es. Der Hinweis
 * verschwindet nach `run`.
 */
type NoticeActionKind = 'undoMove' | 'reopen' | 'reapply' | 'retry' | 'openTicket' | 'retryLink' | 'undoRemove'

/** Welcher Dialog eine Session startet: „Neues Ticket“ oder „Neuer Bug“ (workflow-board/39). */
type SessionChoiceKind = 'ticket' | 'bug'

/** Was „Speichern“ in „Workflow konfigurieren“ ergab; `message` ist der Text für den Dialog. */
type SaveConfigOutcome =
  | { kind: 'saved' }
  | Extract<SaveConfigResult, { kind: 'invalid' }>
  | { kind: 'changed' | 'failed'; message: string }

/** Ein Hinweis in den Ticket-Details oder unter dem Kopf des Boards. */
interface WorkflowNotice {
  text: string
  error: boolean
  /**
   * Ein Hinweis zur Eingabe oder eine Ablehnung („nicht in diesem Ordner“,
   * „Erst triagieren“), kein Fehler: Er bleibt stehen wie ein Fehler, bis die
   * nächste Handlung ihn ablöst, sieht aber neutral aus (workflow-board/26).
   */
  hint?: boolean | undefined
  action?: NoticeAction | undefined
}

/** Die Änderung in Worten, für Hinweise zu nicht Gespeichertem. */
function describeChange(change: TicketChange, columnTitle: (id: string) => string): string {
  const text = m().workflow.change
  switch (change.kind) {
    case 'stage':
      return text.stage(columnTitle(change.stage))
    case 'criterion':
      return text.criterion(change.label, change.checked)
    case 'addCriterion':
      return text.addCriterion(change.label)
    case 'removeCriterion':
      return text.removeCriterion(change.label)
    case 'resolve':
      return text.resolve
    case 'reopen':
      return text.reopen
    case 'archive':
      return text.archive
    case 'restore':
      return text.restore
    case 'addReference':
      return text.addReference(change.path)
    case 'removeReference':
      return text.removeReference(change.path)
    case 'linkSession':
      return text.linkSession
    case 'status':
      return text.status(statusLabel(change.status))
  }
}

/** Das Statuswort eines Tickets („ungeklärt“), sonst der Tracker-Wert selbst. */
export function statusLabel(status: string): string {
  const text = m().workflow
  return text.statusWords[status] ?? text.unknownStatus(status)
}

/** Tooltip zum Statuswort: Bedeutung aus triage-labels.md und der Tracker-Wert. */
export function statusTitle(status: string): string {
  const text = m().workflow
  return text.statusTitle(text.statusMeanings[status] ?? '', status)
}

/** Name des Starts je Phase („Triagieren“) und der Satz, was die Session tut. */
function phaseAction(phase: SessionPhase): string {
  return m().workflow.phase.action[phase]
}

function phaseExplain(phase: SessionPhase): string {
  return m().workflow.phase.explain[phase]
}

export const useWorkflowStore = defineStore('workflow', () => {
  const terminals = useTerminalsStore()
  const newSessions = useNewSessionStore()
  const notices = useNoticesStore()
  const mainView = useViewStore()
  const sessionsStore = useSessionsStore()

  const snapshot = shallowRef<WorkflowSnapshot>()
  const config = shallowRef<WorkflowConfig>()
  /** Woher `config` kommt: `.minimap/workflow.json` im Ordner (`repo`) oder diesem Rechner (`local`), workflow-board/41. */
  const configSource = ref<ConfigSource>('local')
  /** Bei `repo`: der gelesene Stand der Datei, für Speichern ohne Überschreiben. */
  const configHash = ref<string>()
  /** Es gibt `.minimap/workflow.json`, aber sie taugt nicht; dann gilt die lokale. */
  const configProblem = ref<WorkflowConfigState['problem']>()
  /** Features oder Board, auch unter einem Vollbild: aus der Ansicht des Hauptbereichs (technik/136). */
  const view = computed<WorkflowView | undefined>(() => mainView.workflowView)
  const featureId = ref<string>()
  /**
   * Das geöffnete Epic (workflow-board/49): in der Übersicht ihre Seite, im Board
   * das Epic, aus dem das Feature geöffnet wurde (der Rückweg). Teil der Ansicht
   * des Hauptbereichs (technik/136). Nicht gemerkt über Neustart oder
   * Umgebungswechsel; verschwindet das Epic, geht es still zurück nach oben.
   */
  const epicId = computed(() => mainView.epic)
  const ticketPath = ref<string>()
  const query = ref('')
  /** Suche in der Feature-Übersicht. Bleibt beim Weg ins Board und zurück. */
  const featureQuery = ref('')
  /** „Nur offene“: für alle Boards gleich, der Hauptprozess merkt es sich. */
  const openOnly = ref(false)
  /** Board oder Liste: ebenso für alle Boards gleich. */
  const layout = ref<BoardPreferences['layout']>('board')
  /**
   * Die letzte Wahl „Danach gleich eine Session starten“ je Dialog, für alle
   * Fenster gemerkt (workflow-board/39). `undefined`: noch keine Wahl.
   */
  const sessionChoice = ref<Record<SessionChoiceKind, boolean | undefined>>({ ticket: undefined, bug: undefined })
  /** Archivierte Tickets in einer eigenen Spalte zeigen. */
  const showArchived = ref(false)
  /** Eingestellte Features in der Übersicht zeigen. */
  const showSunset = ref(false)
  /** Was das geöffnete Ticket zuletzt meldete: Ablehnung, Fehler oder Erfolg. */
  /** Nicht gespeicherte Änderungen, je Ticket. */
  const pending = shallowRef(new Map<string, PendingChange>())
  /**
   * Sessions, deren Verknüpfung nach dem Start scheiterte. Der Hauptprozess
   * hält sie je Umgebung, damit sie ein Neuladen des Fensters überstehen.
   */
  const failedLinks = shallowRef<PendingLink[]>([])
  /**
   * Die Session-Vorlagen aus `.minimap/templates/` und den lokalen, getrennt
   * nach Herkunft, wie der Hauptprozess sie liest (session-templates/03).
   */
  const templateLists = shallowRef<TemplateLists>({ repo: [], local: [], invalid: [] })
  /** Bei gleicher ID gilt die lokale. Nur Dateien; die eingebauten stehen in `builtinTemplates`. */
  const templates = computed(() => mergeTemplates(templateLists.value.repo, templateLists.value.local))
  /**
   * Der eingebaute Satz (Herkunft `builtin`): gilt für Einstiege, die keine
   * Datei-Vorlage anbietet (`builtinTemplates`, in der Sprache der App).
   */
  const builtinTemplates = computed<SessionTemplate[]>(() =>
    config.value
      ? // Sobald es Datei-Vorlagen gibt, sind die alten Prompts der Konfiguration keine Quelle mehr.
        builtinSet(currentLanguage(), config.value, templates.value.length === 0)
      : []
  )
  /** Die Vorlagen, die ein Einstieg anbietet, nach ID. */
  const templatesOf = (entry: TemplateEntry): SessionTemplate[] =>
    templatesFor(templates.value, entry, builtinTemplates.value)
  /** Die Standard-Vorlage eines Einstiegs, `undefined`, wenn er nichts anbietet. */
  const defaultTemplate = (entry: TemplateEntry): SessionTemplate | undefined =>
    defaultFor(templates.value, entry, builtinTemplates.value)
  /** Wohin ein Ticket beim Start mit der Vorlage wandert; `''`: Es bleibt stehen. Ohne Konfiguration nirgends hin. */
  const templateTargetOf = (template: Pick<SessionTemplate, 'target'>): string =>
    config.value ? templateTarget(template, config.value) : ''
  /**
   * Füllt den Text einer Vorlage mit Konfiguration und Sprache der App, für Vorschau und Start.
   * Eine Session ohne Feature braucht keine Konfiguration: Die Datei kommt auch ohne sie in den Prompt.
   * Ebenso ein Worktree (worktree-management/10): nur Name, Branch und Basis.
   */
  const fillTemplate = (text: string, subject: PromptSubject): string =>
    subject.kind === 'session'
      ? freeSessionPrompt(text, subject.file)
      : subject.kind === 'worktree'
        ? fillWorktreePlaceholders(text, subject.worktree)
        : config.value
          ? fillPrompt(text, subject, config.value, currentLanguage())
          : text
  /** Der Prompt zum Start: der geänderte Text wörtlich, sonst die Vorlage gefüllt. */
  const promptOf = (choice: TemplateChoice, subject: PromptSubject): string =>
    choice.text ?? fillTemplate(choice.template.prompt, subject)
  /** Wohin ein Ticket beim Start mit dieser Vorlage wandert, mit den Regeln von `sessionMove`; `undefined`: Es bleibt. */
  const moveOf = (
    ticket: Pick<Ticket, 'status' | 'stage'>,
    template: Pick<SessionTemplate, 'target'>
  ): string | undefined => (config.value ? sessionMove(ticket, config.value, templateTargetOf(template)) : undefined)
  /** Das Ticket als Gegenstand des Prompts, mit seinem Feature. */
  const ticketSubject = (ticket: Ticket): PromptSubject => ({
    kind: 'ticket',
    ticket,
    feature: features.value.find(({ id }) => id === ticket.feature)
  })
  /** Das letzte Verschieben, für „Rückgängig“. */
  const lastMove = shallowRef<{ path: string; from: string; to: string }>()
  const configOpen = ref(false)
  const newFeatureOpen = ref(false)
  /** Das Epic, in dem „Neues Feature“ anlegt (⋯-Menü der Epic-Karte); sonst gilt das geöffnete Epic. */
  const newFeatureEpic = ref<string>()
  watch(newFeatureOpen, (open) => {
    if (!open) newFeatureEpic.value = undefined
  })
  /** „Neues Feature“, mit `epic` vorbelegt. */
  function openNewFeature(epic?: string): void {
    newFeatureEpic.value = epic
    newFeatureOpen.value = true
  }
  /**
   * Der Dialog zu Epics, der gerade offen ist (workflow-board/50): `new`, `register`
   * (ein nur über `epic:` bekanntes Epic eintragen), `edit`, `delete`, `assign`
   * (Features in ein Epic) und `pick` („Epic …“ an einem Feature).
   */
  const epicDialog = shallowRef<
    | { kind: 'new' }
    | { kind: 'register' | 'edit' | 'delete' | 'assign'; id: string }
    | { kind: 'pick'; feature: string }
  >()
  const newTicketOpen = ref(false)
  /** „Neuer Bug“: derselbe Dialog mit den Feldern eines Bugs. */
  const newBugOpen = ref(false)
  const sunsetOpen = ref(false)
  const editFeatureOpen = ref(false)
  /**
   * Ergebnis von Einstellen und Wiederbeleben, Verschieben und Hinweise zu
   * anderen Tickets, unter dem Kopf des Boards: Eine Ecke läge über den
   * Ticket-Details.
   */
  /** Tickets, an denen gerade geschrieben wird: keine zweite Änderung am selben Ticket. */
  const saving = ref(new Set<string>())
  const isBusy = (path: string): boolean => saving.value.has(path)
  /**
   * Eben Angelegtes, das sich öffnet, sobald der Wächter es gelesen hat. Wer
   * vorher woanders hingeht, will es nicht mehr sehen.
   */
  let openWhenRead: { ticket: string; notice: string; start: TicketStart | undefined } | { feature: string } | undefined

  /** Die gescheiterten Verknüpfungen eines Tickets. */
  const failedLinksOf = (path: string): PendingLink[] => failedLinks.value.filter((link) => link.path === path)

  /** Der Hinweis einer Art, wie die Oberfläche ihn kennt. */
  function workflowNoticeOf(kind: 'ticket' | 'board'): WorkflowNotice | undefined {
    const item = notices.ofKind(kind)
    if (!item) return undefined
    return {
      text: item.text,
      error: item.tone !== 'success',
      ...(item.tone === 'hint' ? { hint: true } : {}),
      action: item.action
    }
  }
  /** Was das geöffnete Ticket zuletzt meldete: Ablehnung, Fehler oder Erfolg. */
  const ticketNotice = computed(() => workflowNoticeOf('ticket'))
  /**
   * Ergebnis von Einstellen und Wiederbeleben, Verschieben und Hinweise zu
   * anderen Tickets, unter dem Kopf des Boards: Eine Ecke läge über den
   * Ticket-Details.
   */
  const boardNotice = computed(() => workflowNoticeOf('board'))

  /** Setzt einen Hinweis. Ein Erfolg verschwindet nach einer Weile von selbst, ein Fehler bleibt. */
  function showNotice(where: 'ticket' | 'board', notice: WorkflowNotice | undefined): void {
    if (!notice) {
      notices.closeKind(where)
      return
    }
    const ttl = notice.error ? NOTICE_TTL.stays : notice.action ? NOTICE_TTL.withAction : NOTICE_TTL.success
    notices.show({ kind: where, tone: noticeTone(notice), text: notice.text, action: notice.action, ttl })
  }

  /** Eine Aktion, nach der der Hinweis verschwindet. */
  function action(where: 'ticket' | 'board', kind: NoticeActionKind, label: string, run: () => void): NoticeAction {
    return {
      kind,
      label,
      run: () => {
        showNotice(where, undefined)
        run()
      }
    }
  }

  /** Die nächste Handlung macht einen Erfolg oder Eingabehinweis von vorher hinfällig. */
  function clearSuccess(): void {
    if (ticketNotice.value && noticeTone(ticketNotice.value) !== 'error') showNotice('ticket', undefined)
    if (boardNotice.value && noticeTone(boardNotice.value) !== 'error') showNotice('board', undefined)
  }

  function setPending(path: string, next: PendingChange | undefined): void {
    const map = new Map(pending.value)
    if (next) map.set(path, next)
    else map.delete(path)
    pending.value = map
  }

  /** Sessions nach ID, auch nach früheren IDs. */
  const findSession = computed(() => sessionLookup(sessionsStore.sessions ?? []))

  const tickets = computed(() => snapshot.value?.tickets ?? [])
  const features = computed(() => snapshot.value?.features ?? [])
  const feature = computed(() => features.value.find(({ id }) => id === featureId.value))
  /** Das Epic hinter `epicId`, solange es das gibt: eingetragen oder von einem Feature genannt. Erst wenn Stand und Konfiguration gelesen sind. */
  const backEpic = computed(() => {
    const id = epicId.value
    if (!id || !snapshot.value || !config.value) return undefined
    // Auf dem Board gilt das Epic nur, solange das offene Feature noch dazugehört (sonst führt „Zurück“ in ein fremdes Epic).
    if (view.value === 'board' && feature.value?.epic !== id) return undefined
    const entry = config.value.epics.find((one) => one.id === id)
    if (entry) return { id, title: entry.title }
    return features.value.some((one) => one.epic === id) ? { id, title: id } : undefined
  })
  // Das geöffnete Epic ist weg (gelöscht, von außen entfernt): still nach oben.
  watch([snapshot, config, epicId], () => {
    if (epicId.value && snapshot.value && config.value && !backEpic.value) withoutEpic()
  })
  // Wer ein Epic in der Übersicht verlässt oder ein anderes öffnet, beginnt ohne dessen Suche; auch bei Zurück und Vor.
  watch(
    epicId,
    () => {
      if (view.value === 'features') featureQuery.value = ''
    },
    { flush: 'sync' }
  )
  const featureTickets = computed(() =>
    tickets.value
      .filter((ticket) => ticket.feature === featureId.value)
      .sort((a, b) => Number(a.number) - Number(b.number))
  )
  const ticket = computed(() => tickets.value.find(({ path }) => path === ticketPath.value))

  /** Ein eingestelltes Feature bekommt keine neue Arbeit: keine Session, kein neues Ticket. */
  const isSunset = (id: string | undefined): boolean => !!features.value.find((one) => one.id === id)?.sunset

  /** Der dringendste Status der verknüpften Sessions eines Tickets, `none` ohne bekannte. */
  const sessionState = (ticket: Ticket): TicketSessionState => ticketSessionState(ticket, findSession.value)
  /**
   * Die laufende Session eines Tickets (`liveSession`): verknüpft, nicht
   * archiviert, ihr Prozess lebt noch. Nur dann fragt der Start-Knopf nach.
   */
  const runningSessionOf = (ticket: Ticket): Session | undefined => liveSession(ticket, findSession.value)
  /** Die offene Rückfrage „Zur Session wechseln“ oder „Trotzdem neue starten“. */
  const startQuestion = shallowRef<StartQuestion>()
  /** Offene Tickets zählen; geschlossene, archivierte und verworfene brauchen niemanden mehr. */
  const counts = (list: readonly Ticket[]): AttentionCounts => attentionCounts(list, sessionState)
  /** Je Feature: Tickets, deren Session dich braucht, und solche, deren Session läuft. */
  const featureAttention = computed(() => {
    const byFeature = new Map<string, Ticket[]>()
    for (const one of tickets.value) byFeature.set(one.feature, [...(byFeature.get(one.feature) ?? []), one])
    return new Map([...byFeature].map(([id, list]) => [id, counts(list)]))
  })
  const attentionOf = (id: string): AttentionCounts => featureAttention.value.get(id) ?? { needsYou: 0, running: 0 }
  /** Das Board des offenen Features: „braucht dich“ und „läuft“ getrennt. */
  const boardAttention = computed(() => counts(featureTickets.value))
  /** Für den Knopf „Features“ im Raster: Tickets aller Features, deren Session dich braucht. */
  const needsYouTotal = computed(() => [...featureAttention.value.values()].reduce((sum, one) => sum + one.needsYou, 0))
  /** In einer Spalte: Karten, die dich brauchen, zuerst; sonst bleibt die Folge. */
  const sortForColumn = <T extends Ticket>(list: readonly T[]): T[] => needsYouFirst(list, sessionState)

  /** Was die Karte als Nächstes anbietet: Phase des nächsten Starts, ob er geht, und die Session zum Öffnen. */
  function nextStart(ticket: Ticket): NextStart | undefined {
    const settings = config.value
    if (!settings) return undefined
    return nextStartOf(ticket, tickets.value, settings, findSession.value, isSunset(ticket.feature))
  }
  /** Was eine Session mit dem Ticket täte. */
  const phaseOf = (ticket: Ticket): SessionPhase => sessionPhase(ticket, config.value)
  /** Warum ein Ticket nicht in diese Spalte darf, sonst `undefined`; der Text dazu steht in `workflow.moveRefusal`. */
  const moveRefusalOf = (ticket: Ticket, column: string): MoveRefusal | undefined =>
    config.value ? moveRefusal(ticket, column, config.value) : 'column'
  /** Tickets, die „Wiederbeleben“ zurücksetzen kann. */
  const restorableOf = (id: string): Ticket[] => restorableTickets(tickets.value, id)

  function ticketsOf(id: string): Ticket[] {
    return tickets.value.filter(({ feature: owner }) => owner === id)
  }

  const typeName = (type: string): string => m().workflow.types[type] ?? type
  const columnTitle = (id: string): string => config.value?.columns.find((column) => column.id === id)?.title ?? id
  /** Die Spalte neuer Tickets: Sie sind `needs-triage` und stehen in der Spalte dieses Status (workflow-board/44). */
  const inboxColumn = computed(() => (config.value ? statusColumn('needs-triage', config.value) : undefined))

  let following = false
  /** Nur im E2E-Build: angehaltene Stände, siehe `follow`. */
  const e2eHold: { on: boolean; held?: WorkflowSnapshot | undefined } = { on: false }
  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  function follow(): void {
    if (following) return
    following = true
    // Der Stand kommt nur als Ereignis, ohne Anfrage dazu; darum ohne `followValue`.
    // Ein älterer Stand, der nach einem neueren ankommt, ändert nichts (technik/149).
    let seenRevision = -1
    api.workflow.onSnapshot((next) => {
      if (next.revision <= seenRevision) return
      seenRevision = next.revision
      if (__MINIMAP_E2E__ && e2eHold.on) {
        e2eHold.held = next
        return
      }
      useSnapshot(next)
    })
    // Nur im E2E-Build: Der Test hält neue Stände an, damit das Board beim
    // Schreiben sicher den alten Hash kennt (workflow-board/22). Loslassen liefert
    // den letzten angehaltenen Stand nach.
    if (__MINIMAP_E2E__) {
      Object.assign(window, {
        minimapHoldWorkflow: (on: boolean) => {
          e2eHold.on = on
          const held = e2eHold.held
          e2eHold.held = undefined
          if (!on && held) useSnapshot(held)
        }
      })
    }
    function useSnapshot(next: WorkflowSnapshot): void {
      snapshot.value = next
      const wanted = openWhenRead
      if (wanted && 'ticket' in wanted && next.tickets.some(({ path }) => path === wanted.ticket)) {
        openWhenRead = undefined
        openTicket(wanted.ticket)
        notify(wanted.notice)
        if (wanted.start) void startTicketSession(wanted.ticket, wanted.start)
      } else if (wanted && 'feature' in wanted && next.features.some(({ id }) => id === wanted.feature)) {
        openWhenRead = undefined
        showBoard(wanted.feature)
      }
    }
    const usePreferences = (next: BoardPreferences): void => {
      openOnly.value = next.openOnly
      layout.value = next.layout
      sessionChoice.value = { ticket: next.ticketSession, bug: next.bugSession }
    }
    followValue(api.workflow.onPreferencesChanged, api.workflow.preferences, usePreferences, {
      onError: (error) => reportError('Workflow-Ansicht lesen', error)
    })
    followValue(api.workflow.onConfigChanged, api.workflow.config, useConfigState, {
      onError: (error) => reportError('Workflow-Einstellungen lesen', error)
    })
    followValue(api.workflow.onPendingLinksChanged, api.workflow.pendingLinks, (next) => (failedLinks.value = next), {
      onError: (error) => reportError('Verknüpfungen lesen', error)
    })
    followValue(api.workflow.onTemplatesChanged, api.workflow.templates, (next) => (templateLists.value = next), {
      onError: (error) => reportError('Vorlagen lesen', error)
    })
    // Scheitert das Lesen der Konfiguration, kommt nie ein Stand: Das Board zeigt dann einen Fehlerstand statt zu warten.
    api.workflow.show().catch((error: unknown) => {
      reportError('Workflow lesen', error)
      useSnapshot({ root: '', problem: 'unreadable', features: [], tickets: [], unreadable: [] })
    })
    newSessions.onTicketSessionStarted((link, sessionId) => void writeLink({ ...link, sessionId }))
  }

  /** Ein Hinweis zu einer Änderung: im Board unter dem Kopf, sonst im Fenster. */
  function notifyPage(text: string): void {
    if (view.value === 'board') notifyBoard(text)
    else notices.showNotice(text)
  }

  const epicWork = epicActions({ config: () => config.value, features: () => features.value, saveConfig })

  function useConfigState(next: WorkflowConfigState): void {
    config.value = next.config
    configSource.value = next.source
    configHash.value = next.hash
    configProblem.value = next.problem
  }

  /**
   * Speichert die Konfiguration: in `.minimap/workflow.json`, wenn sie von
   * dort kommt, sonst lokal. Hat sich die Datei inzwischen geändert, schreibt
   * die App nichts; der Dialog zeigt den Grund, der Stand ist dann der neue.
   */
  async function saveConfig(next: WorkflowConfig): Promise<SaveConfigOutcome> {
    const text = m().workflow
    try {
      const result = await api.workflow.saveConfig({
        config: next,
        ...(configHash.value ? { hash: configHash.value } : {})
      })
      if (result.kind === 'invalid') return result
      if (result.kind === 'failed')
        return { kind: 'failed', message: text.ticket.writeFailed(fileProblemMessage(result)) }
      useConfigState(result.state)
      return result.kind === 'saved' ? { kind: 'saved' } : { kind: 'changed', message: text.configSource.changed }
    } catch (error) {
      return { kind: 'failed', message: text.ticket.writeFailed(errorText(error)) }
    }
  }

  /**
   * „Im Repository speichern“: legt `.minimap/workflow.json` aus der lokalen
   * Konfiguration an. Ab dann gilt sie für alle im Team. `message`: was der
   * Dialog zeigt; `ok`, wenn die Datei jetzt gilt.
   */
  async function storeConfigInRepo(): Promise<{ ok: boolean; message: string }> {
    const text = m().workflow.configSource
    try {
      const result = await api.workflow.storeConfigInRepo()
      if (result.kind === 'refused') return { ok: false, message: text.refused }
      if (result.kind === 'failed') {
        return { ok: false, message: m().workflow.ticket.writeFailed(fileProblemMessage(result)) }
      }
      useConfigState(result.state)
      return result.kind === 'saved' ? { ok: true, message: text.stored } : { ok: false, message: text.exists }
    } catch (error) {
      return { ok: false, message: m().workflow.ticket.writeFailed(errorText(error)) }
    }
  }

  /**
   * Schreibt eine Vorlage ins Repository oder lokal. `hash`: `null` legt nur
   * an, ein Kennzeichen schreibt nur über diesen Stand, ohne wird ersetzt. Den
   * neuen Stand bringt `templatesChanged`.
   */
  async function saveTemplate(
    origin: TemplateFileOrigin,
    id: string,
    template: TemplateContent,
    hash?: string | null
  ): Promise<TemplateWriteResult> {
    try {
      return await api.workflow.saveTemplate({ origin, id, template, ...(hash === undefined ? {} : { hash }) })
    } catch {
      // Die Anfrage selbst scheiterte; der Router hat den Fehler protokolliert.
      return requestFailed
    }
  }

  /**
   * Legt den eingebauten Satz als Dateien an (Reiter „Vorlagen“): `repo` nach
   * `.minimap/templates/`, `local` in den lokalen Ordner. Vorhandene Dateien
   * bleiben unangetastet. Liefert je Vorlage, was geschah (`create`/`skip`
   * mit Grund); den neuen Stand bringt `templatesChanged`.
   */
  async function seedTemplates(
    origin: TemplateFileOrigin
  ): Promise<{ ok: true; entries: SeedEntry[] } | { ok: false; message: string }> {
    try {
      return { ok: true, entries: await api.workflow.seedTemplates({ origin }) }
    } catch (error) {
      return { ok: false, message: errorText(error) }
    }
  }

  /** Was `seedTemplates` täte, ohne zu schreiben (Vorschau vor dem Anlegen). */
  async function planTemplates(
    origin: TemplateFileOrigin
  ): Promise<{ ok: true; entries: SeedEntry[] } | { ok: false; message: string }> {
    try {
      return { ok: true, entries: await api.workflow.planTemplates({ origin }) }
    } catch (error) {
      return { ok: false, message: errorText(error) }
    }
  }

  /** Löscht eine Vorlage; mit `hash` nur, wenn die Datei noch diesen Stand hat. */
  async function deleteTemplate(origin: TemplateFileOrigin, id: string, hash?: string): Promise<TemplateDeleteResult> {
    try {
      return await api.workflow.deleteTemplate({ origin, id, ...(hash === undefined ? {} : { hash }) })
    } catch {
      // Die Anfrage selbst scheiterte; der Router hat den Fehler protokolliert.
      return requestFailed
    }
  }

  /** Ob der Dialog das Häkchen „Danach gleich eine Session starten“ gesetzt anbietet: letzte Wahl, sonst die Konfiguration. */
  function sessionDefault(kind: SessionChoiceKind): boolean {
    return sessionChoice.value[kind] ?? !!config.value?.ticketSession
  }

  /** Merkt sich die Wahl des Dialogs, für alle Fenster. */
  function rememberSessionChoice(kind: SessionChoiceKind, value: boolean): void {
    if (sessionChoice.value[kind] === value) return
    sessionChoice.value = { ...sessionChoice.value, [kind]: value }
    api.workflow.setPreferences(kind === 'ticket' ? { ticketSession: value } : { bugSession: value })
  }

  /** Wer woanders hingeht, will das eben Angelegte nicht mehr sehen; ein dafür gemerkter Start entfällt mit. */
  function forgetWaiting(): void {
    openWhenRead = undefined
  }

  /** Was aus dem Board geht, räumt auf: das eben Angelegte, das offene Ticket, in der Übersicht den Hinweis. */
  function leaveBoard(now: WorkflowView | undefined): void {
    forgetWaiting()
    if (now === 'features') showNotice('board', undefined)
    ticketPath.value = undefined
  }

  /** Die Seite eines Epics: dieselbe Übersicht mit nur seinen Features. */
  function showEpic(id: string): void {
    leaveBoard('features')
    mainView.dispatch({ type: 'features', epic: id })
  }

  /** Dieselbe Ansicht ohne Epic: die Übersicht ganz oben, das Board ohne Rückweg ins Epic. */
  function withoutEpic(): void {
    if (!epicId.value) return
    const via = viaOf(mainView.view)
    if (via?.kind === 'board') mainView.dispatch({ type: 'board', feature: via.feature })
    else if (via?.kind === 'features') mainView.dispatch({ type: 'features' })
  }

  /** Eine Ebene hoch (Alt+←): vom Board ins Epic, aus dem es kam, sonst ins Feature Backlog, vom Epic nach oben. */
  function showParent(): void {
    if (view.value === 'board' && backEpic.value) showEpic(backEpic.value.id)
    else if (view.value === 'board' || epicId.value) showFeatures()
  }

  /** Das Feature Backlog, ganz oben. */
  function showFeatures(): void {
    leaveBoard('features')
    mainView.dispatch({ type: 'features' })
  }

  function setOpenOnly(value: boolean): void {
    openOnly.value = value
    api.workflow.setPreferences({ openOnly: value })
  }

  function setLayout(value: BoardPreferences['layout']): void {
    layout.value = value
    api.workflow.setPreferences({ layout: value })
  }

  /** Wählt ein Feature; ein anderes beginnt ohne Suche, Hinweis und offenes Ticket. */
  function selectFeature(id: string): void {
    if (id !== featureId.value) {
      showNotice('board', undefined)
      query.value = ''
      showArchived.value = false
      ticketPath.value = undefined
    }
    featureId.value = id
  }

  function showBoard(id: string): void {
    selectFeature(id)
    // Der Rückweg führt nur ins Epic, zu dem das Feature gehört (nicht bei der Suche, nicht aus einer Session).
    const epic =
      epicId.value && features.value.find((one) => one.id === id)?.epic === epicId.value ? epicId.value : undefined
    mainView.dispatch({ type: 'board', feature: id, epic })
  }

  /** „Feature bearbeiten“ aus der Übersicht: wählt das Feature, ohne die Ansicht zu wechseln. */
  function editFeature(id: string): void {
    selectFeature(id)
    editFeatureOpen.value = true
  }

  function close(): void {
    leaveBoard(undefined)
    mainView.dispatch({ type: 'closeBoard' })
  }

  // Zurück und Vor setzen die Ansicht selbst (technik/136): Das Board folgt ihr.
  const boardFeature = computed(() => {
    const via = viaOf(mainView.view)
    return via?.kind === 'board' ? via.feature : undefined
  })
  watch(
    boardFeature,
    (id) => {
      if (id !== undefined) selectFeature(id)
    },
    { flush: 'sync' }
  )
  watch(
    view,
    (now) => {
      if (now !== 'board') leaveBoard(now)
    },
    { flush: 'sync' }
  )

  function openTicket(path: string): void {
    const found = tickets.value.find((one) => one.path === path)
    if (!found) return
    showBoard(found.feature)
    if (ticketPath.value !== path) {
      // Eine nicht gespeicherte Änderung bleibt beim Ticket stehen und zeigt sich wieder.
      const waiting = pending.value.get(path)
      showNotice('ticket', waiting ? pendingNotice(waiting) : undefined)
    }
    ticketPath.value = path
  }

  /** Aus einer Session zum Ticket: Das Vollbild weicht dem Board. */
  function openTicketOfSession(sessionId: string): void {
    const found = ticketOfSession(tickets.value, sessionId)
    if (!found) return
    void terminals.back()
    openTicket(found.path)
  }

  /**
   * Ein eben angelegtes Ticket öffnen, sobald der Wächter es gelesen hat. Mit
   * `start` startet dann gleich eine Session daran (Haken im Dialog, letzte
   * Wahl oder Vorgabe `ticketSession`), mit der Vorlage des Einstiegs („Neues
   * Ticket“, „Neuer Bug“) oder der im Auswahldialog gewählten, und zeigt sie
   * im Vollbild; „Zurück“ führt ins Board mit dem Ticket (workflow-board/53).
   * Die Wahl des Häkchens merkt sich der Dialog selbst (`rememberSessionChoice`).
   */
  function openCreated(path: string, notice: string, start?: TicketStart): void {
    if (!tickets.value.some((one) => one.path === path)) {
      openWhenRead = { ticket: path, notice, start }
      return
    }
    openTicket(path)
    notify(notice)
    if (start) void startTicketSession(path, start)
  }

  /** Ein eben angelegtes Feature: sein Board, sobald der Wächter es gelesen hat. */
  function openCreatedFeature(id: string): void {
    if (features.value.some((one) => one.id === id)) showBoard(id)
    else openWhenRead = { feature: id }
  }

  function closeTicket(): void {
    ticketPath.value = undefined
    showNotice('ticket', undefined)
  }

  /** Setzt den Stand eines Tickets sofort, bis der Wächter den Ordner neu gelesen hat. */
  function replaceTicket(next: Ticket): void {
    const current = snapshot.value
    if (!current) return
    snapshot.value = { ...current, tickets: current.tickets.map((one) => (one.path === next.path ? next : one)) }
  }

  function notify(text: string, error = false, noticeAction?: NoticeAction): void {
    showNotice('ticket', { text, error, action: noticeAction })
  }

  /** Ein Hinweis zur Eingabe im offenen Ticket: bleibt bis zur nächsten Handlung, ist aber kein Fehler. */
  function notifyHint(text: string): void {
    showNotice('ticket', { text, error: true, hint: true })
  }

  /** Blendet den Hinweis der Ticket-Details aus. */
  /** „Schließen“ am Hinweis unter dem Kopf des Boards. */
  function dismissBoardNotice(): void {
    showNotice('board', undefined)
  }

  function dismissNotice(): void {
    showNotice('ticket', undefined)
  }

  /** Ein Hinweis unter dem Kopf des Boards. */
  function notifyBoard(text: string, error = false, noticeAction?: NoticeAction): void {
    showNotice('board', { text, error, action: noticeAction })
  }

  /** Der Hinweis zu einer nicht gespeicherten Änderung des offenen Tickets. */
  function pendingNotice(waiting: PendingChange): WorkflowNotice {
    const text = m().workflow.pending
    return waiting.reason === 'changed'
      ? { text: text.conflict(waiting.description), error: true }
      : { text: text.failed(waiting.description, m().workflow.ticket.writeFailed(waiting.message ?? '')), error: true }
  }

  /** Meldet eine nicht gespeicherte Änderung: in den Details, wenn das Ticket offen ist, sonst unter dem Kopf des Boards. */
  function reportPending(waiting: PendingChange): void {
    if (waiting.path === ticketPath.value) {
      showNotice('ticket', pendingNotice(waiting))
      return
    }
    const found = tickets.value.find((one) => one.path === waiting.path)
    const id = found ? `#${found.number}` : waiting.path
    const text = m().workflow.pending
    if (view.value === 'board') {
      notifyBoard(
        text.elsewhere(id, waiting.description),
        true,
        action('board', 'openTicket', text.openTicket, () => openTicket(waiting.path))
      )
    } else {
      notices.showNotice(text.elsewhere(id, waiting.description))
    }
  }

  /** Eine Ablehnung oder ein Hinweis zu einem Ticket: in den Details, wenn es offen ist, sonst im Fenster. */
  function reportFor(path: string, text: string, error: boolean, hint = false): void {
    const notice: WorkflowNotice = { text, error, ...(hint ? { hint } : {}) }
    if (path === ticketPath.value) showNotice('ticket', notice)
    else if (view.value === 'board') showNotice('board', notice)
    else notices.showNotice(text)
  }

  /** Legt ein Ticket an; das Ergebnis und die Fehler deutet der Dialog. */
  function writeTicket(
    request: Parameters<typeof api.workflow.createTicket>[0]
  ): ReturnType<typeof api.workflow.createTicket> {
    return api.workflow.createTicket(request)
  }

  /** Legt ein Feature an; das Ergebnis und die Fehler deutet der Dialog. */
  function writeFeature(
    request: Parameters<typeof api.workflow.createFeature>[0]
  ): ReturnType<typeof api.workflow.createFeature> {
    return api.workflow.createFeature(request)
  }

  /** Ändert Titel und Beschreibung eines Features; das Ergebnis und die Fehler deutet der Dialog. */
  function saveFeature(
    request: Parameters<typeof api.workflow.editFeature>[0]
  ): ReturnType<typeof api.workflow.editFeature> {
    return api.workflow.editFeature(request)
  }

  /**
   * Schreibt eine Änderung. Hat sich die Datei geändert, bleibt sie, wie sie
   * ist: Die Ansicht zeigt den neuen Stand, die Änderung bleibt zum erneuten
   * Anwenden stehen; ebenso nach einem Fehler beim Schreiben. `true`, wenn sie
   * geschrieben ist. `success`: der Hinweis danach, auf Wunsch mit Aktion.
   */
  async function update(path: string, change: TicketChange, success?: string | WorkflowNotice): Promise<boolean> {
    const current = tickets.value.find((one) => one.path === path)
    if (!current) return false
    if (saving.value.has(path)) {
      reportFor(path, m().workflow.ticket.saving, false)
      return false
    }
    clearSuccess()
    saving.value.add(path)
    const description = (): string => describeChange(change, columnTitle)
    try {
      const result = await api.workflow.update({ path, hash: current.hash, change })
      const text = m().workflow.ticket
      if (result.kind === 'saved') {
        replaceTicket(result.ticket)
        setPending(path, undefined)
        const notice = typeof success === 'string' ? { text: success, error: false } : success
        if (path === ticketPath.value) showNotice('ticket', notice)
        return true
      }
      if (result.kind === 'changed') {
        if (result.ticket) replaceTicket(result.ticket)
        const waiting: PendingChange = { path, change, reason: 'changed', description: description() }
        setPending(path, waiting)
        reportPending(waiting)
        return false
      }
      if (result.kind === 'refused') {
        // Eine Ablehnung ist kein Fehler: Nichts ist kaputt, die Änderung geht nur nicht.
        reportFor(path, text.refused[result.reason], true, true)
        return false
      }
      const waiting: PendingChange = {
        path,
        change,
        reason: 'failed',
        description: description(),
        message: fileProblemMessage(result)
      }
      setPending(path, waiting)
      reportPending(waiting)
      return false
    } catch (error) {
      const waiting: PendingChange = {
        path,
        change,
        reason: 'failed',
        description: description(),
        message: errorText(error)
      }
      setPending(path, waiting)
      reportPending(waiting)
      return false
    } finally {
      saving.value.delete(path)
    }
  }

  /** Die zurückgestellte Änderung auf den aktuellen Stand anwenden; ohne `path` die des offenen Tickets. */
  function reapply(path = ticketPath.value): void {
    const waiting = path ? pending.value.get(path) : undefined
    if (!waiting) return
    setPending(waiting.path, undefined)
    if (waiting.path === ticketPath.value) showNotice('ticket', undefined)
    void update(waiting.path, waiting.change)
  }

  /** Die zurückgestellte Änderung verwerfen; ohne `path` die des offenen Tickets. */
  function discardConflict(path = ticketPath.value): void {
    if (!path) return
    setPending(path, undefined)
    if (path === ticketPath.value) showNotice('ticket', undefined)
  }

  /**
   * Verschiebt ein Ticket. Danach bietet der Hinweis „Rückgängig“ an: in den
   * Details, wenn das Ticket offen ist, sonst unter dem Kopf des Boards.
   */
  async function moveTicket(path: string, stage: string): Promise<boolean> {
    const found = tickets.value.find((one) => one.path === path)
    if (!found || !config.value) return false
    const from = columnOf(found, config.value)
    if (from === stage) return false
    const where = path === ticketPath.value ? 'ticket' : 'board'
    const notice: WorkflowNotice = {
      text: m().workflow.board.moved(`#${found.number}`, columnTitle(stage)),
      error: false,
      action: action(where, 'undoMove', m().workflow.undo.action, () => void undoMove())
    }
    const done = await update(path, { kind: 'stage', stage }, notice)
    if (!done) return false
    lastMove.value = { path, from, to: stage }
    if (where === 'board') showNotice('board', notice)
    return true
  }

  /** Setzt das letzte Verschieben zurück, wenn das Ticket noch in der Zielspalte steht. */
  async function undoMove(): Promise<boolean> {
    const move = lastMove.value
    const found = move && tickets.value.find((one) => one.path === move.path)
    if (!move || !found || !config.value) return false
    lastMove.value = undefined
    if (columnOf(found, config.value) !== move.to) return false
    const done = await update(
      move.path,
      { kind: 'stage', stage: move.from },
      m().workflow.undo.undone(`#${found.number}`, columnTitle(move.from))
    )
    if (done && move.path !== ticketPath.value)
      notifyBoard(m().workflow.undo.undone(`#${found.number}`, columnTitle(move.from)))
    return done
  }

  /**
   * Der Start an einer Ticket-Karte (session-templates/05): gleich eine
   * Session mit der Standard-Vorlage des Einstiegs (`bug-ticket` für Bugs,
   * sonst `ticket`) oder der im Auswahldialog gewählten, mit den gemerkten
   * Optionen, ohne den Dialog „Neue Session“. Das Ticket wandert in die
   * Zielspalte der Vorlage (`moveOf`).
   */
  function startSession(path: string, choice?: TemplateChoice): void {
    void startTicketSession(path, { choice })
  }

  /**
   * Der Start-Knopf an Karte und Details (session-templates/11): Läuft am
   * Ticket schon eine Session (`runningSessionOf`), fragt erst
   * `startQuestion`; sonst startet gleich die Standard-Vorlage. Der Start
   * aus dem Auswahldialog fragt nicht: Wer dort wählt, hat die Karte vor sich.
   */
  function requestStart(path: string, withOptions = false): void {
    const found = tickets.value.find((one) => one.path === path)
    if (!found) return
    const running = runningSessionOf(found)
    // Geht der Start in einen Worktree, in dem schon eine Session läuft, fragt der Start selbst (worktree-management/05).
    if (running && !worktreeBusy(found)) {
      startQuestion.value = { path, sessionId: running.id, ...(withOptions ? { withOptions } : {}) }
    } else startSession(path, withOptions ? optionsChoice(ticketEntry(found)) : undefined)
  }

  /** Die Voreinstellung des Ordners: neue Sessions in einem neuen Worktree (worktree-management/05). */
  const worktreeDefault = computed(() => config.value?.worktreeDefault ?? false)

  /** Woran eine Session am Ticket hängt, für Schalter und Vorauswahl. */
  const ticketStartSubject = (found: Ticket) => ({ ticket: found.path, feature: found.feature })

  /** Läuft im Worktree, den ein Start am Ticket nähme, schon eine Session? Dann fragt der Start (Q12). */
  function worktreeBusy(found: Ticket): boolean {
    const worktrees = useWorktreesStore()
    const choice = worktrees.choiceFor(ticketStartSubject(found), worktreeDefault.value)
    return sessionInWorktree(choice, sessionsStore.sessions ?? []) !== undefined
  }

  /**
   * Alt+Klick auf einen Start-Knopf (session-templates/11): die Standard-Vorlage
   * des Einstiegs mit `withOptions`, wie „Mit Optionen…“ im Auswahldialog.
   * Zusätzlich zum sichtbaren Weg, nicht statt seiner.
   */
  function optionsChoice(entry: TemplateEntry): TemplateChoice | undefined {
    const template = defaultTemplate(entry)
    return template && { template, withOptions: true }
  }

  /** Die Antwort auf die Rückfrage: zur laufenden Session, trotzdem neu starten oder nichts. */
  function answerStart(answer: 'open' | 'new' | 'cancel'): void {
    const question = startQuestion.value
    startQuestion.value = undefined
    if (!question || answer === 'cancel') return
    if (answer === 'new') {
      const found = tickets.value.find((one) => one.path === question.path)
      return startSession(question.path, question.withOptions && found ? optionsChoice(ticketEntry(found)) : undefined)
    }
    const session = findSession.value(question.sessionId)
    if (session) void terminals.openSession(session)
  }

  /**
   * „Mit Optionen…“ an einem Ticket: der Dialog „Neue Session“ mit Name und
   * Prompt und dem Ticket-Block wie vor session-templates/05. Der Haken zum
   * Verschieben steht, wenn die Vorlage das Ticket nach rechts brächte
   * (`moveOf`), und ist dann gesetzt.
   */
  function ticketDialog(found: Ticket, template: SessionTemplate, prompt: string): void {
    const target = moveOf(found, template)
    const phase = phaseOf(found)
    newSessions.openDialog({
      name: sessionName(found),
      prompt,
      feature: found.feature,
      ticket: {
        path: found.path,
        label: `#${found.number}`,
        moveTo: target ? { id: target, title: columnTitle(target) } : undefined,
        defaultMove: !!target,
        alreadyLinked: found.sessions.length > 0,
        phase: { action: phaseAction(phase), explain: phaseExplain(phase) }
      }
    })
  }

  /**
   * Eine Session am Ticket, ohne Dialog: mit der Vorlage aus `start` (sonst
   * der Standard-Vorlage des Einstiegs) und den gemerkten Optionen, im Ordner
   * der Umgebung. Nach dem Start hängt sie am Ticket und es wandert in die
   * Zielspalte der Vorlage, nach den Regeln von `sessionMove`: Ein neues
   * Ticket steht in der Triage und bleibt in seiner Spalte.
   *
   * Die Session kommt ins Vollbild, auch nach „Neues Ticket“ und „Neuer Bug“
   * (workflow-board/53): Dort zeigt der Start seine Schritte oder seinen Fehler.
   */
  async function startTicketSession(path: string, options: TicketStart = {}): Promise<void> {
    const found = tickets.value.find((one) => one.path === path)
    const settings = config.value
    const template = found && (options.choice?.template ?? defaultTemplate(options.entry ?? ticketEntry(found)))
    if (!found || !settings || !template || isSunset(found.feature)) return
    const stage = moveOf(found, template)
    const prompt = promptOf(options.choice ?? { template }, ticketSubject(found))
    if (options.choice?.withOptions) {
      ticketDialog(found, template, prompt)
      return
    }
    try {
      // Den Worktree legt der Schalter fest, nicht die Vorlage (worktree-management/05).
      await useWorktreesStore().startAt(
        ticketStartSubject(found),
        worktreeDefault.value,
        { name: sessionName(found), prompt },
        { path, stage }
      )
    } catch (error) {
      reportError('Session zum Ticket starten', error)
      notices.showNotice(m().workflow.newTicket.sessionFailed(errorText(error)))
    }
  }

  /**
   * Die Einrichtungs-Session (setup-onboarding/02), mit den gemerkten Optionen. Sie
   * hängt am Ticket „Einrichtung prüfen“, sobald das Board es gelesen hat; die
   * Spalte bleibt. Liest das Board es nicht binnen `wait` ms, startet sie ohne
   * Verknüpfung: Der Auftrag nennt das Ticket ohnehin.
   */
  async function startSetupSession(
    start: { prompt: string; name: string; ticket?: string | undefined },
    wait = 5000
  ): Promise<void> {
    const linked = start.ticket !== undefined && (await ticketRead(start.ticket, wait))
    const { choices } = await api.newSession.form()
    await newSessions.startNewSession(
      { ...choices, folder: '', name: start.name, prompt: start.prompt },
      linked ? { path: start.ticket! } : undefined
    )
  }

  /** Wartet, bis das Board das Ticket kennt. `false` nach `wait` ms. */
  function ticketRead(path: string, wait: number): Promise<boolean> {
    const known = (): boolean => tickets.value.some((one) => one.path === path)
    if (known()) return Promise.resolve(true)
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        stop()
        resolve(false)
      }, wait)
      const stop = watch(tickets, () => {
        if (!known()) return
        clearTimeout(timer)
        stop()
        resolve(true)
      })
    })
  }

  /**
   * Nach dem Anlegen eines Features gleich eine Session, wenn der Haken (oder
   * die Einstellung) es will: mit der Standard-Vorlage für „Neues Feature“
   * oder der im Auswahldialog gewählten. Die Vorgabe fragt den Nutzer nach dem
   * Feature und schreibt daraus Spezifikation und Tickets. Model, Effort und
   * Berechtigungen sind die gemerkten; gestartet wird im Ordner der Umgebung, weil die Pfade der
   * Vorlage relativ zu ihm sind.
   */
  async function startFeatureSession(
    feature: PromptFeature & {
      /** Ersetzt die Einstellung `featureSession`, wie der Haken im Dialog „Neues Feature“. */
      startSession?: boolean | undefined
      choice?: TemplateChoice | undefined
    }
  ): Promise<void> {
    const settings = config.value
    if (!settings || !(feature.startSession ?? settings.featureSession)) return
    const template = feature.choice?.template ?? defaultTemplate('new-feature')
    if (!template) return
    try {
      const { choices } = await api.newSession.form()
      // Wie beim Start aus einem Ticket: Nach dem Start hängt die Session am Ticket „Erstes Konzept“. Es ist
      // needs-triage und bleibt darum in seiner Spalte; ist es schon gelesen, gilt dieselbe Regel wie dort.
      const read = feature.ticket ? tickets.value.find((one) => one.path === feature.ticket) : undefined
      const ticket = feature.ticket
        ? { path: feature.ticket, stage: read ? moveOf(read, template) : undefined }
        : undefined
      const { title, path, description } = feature
      const prompt = promptOf(feature.choice ?? { template }, {
        kind: 'feature',
        feature: { title, path, description, ticket: feature.ticket }
      })
      // „Mit Optionen…“: derselbe Prompt und dieselbe Verknüpfung, Ordner und Modell im Dialog.
      if (feature.choice?.withOptions) return newSessions.openDialog({ name: feature.title, prompt, link: ticket })
      await newSessions.startNewSession({ ...choices, folder: '', name: feature.title, prompt }, ticket)
    } catch (error) {
      reportError('Session zum Feature starten', error)
      notices.showNotice(m().workflow.newFeature.sessionFailed(errorText(error)))
    }
  }

  /**
   * „Neue Session“ im Board: gleich eine Session im Rahmen des Features, ohne
   * Ticket und ohne Dialog, mit den gemerkten Optionen und der Standard-Vorlage
   * für „Session im Feature“ oder der im Auswahldialog gewählten.
   */
  async function startBoardSession(id: string, choice?: TemplateChoice): Promise<void> {
    const owner = features.value.find((one) => one.id === id)
    const settings = config.value
    const template = choice?.template ?? defaultTemplate('feature-session')
    if (!owner || owner.sunset || !settings || !template) return
    try {
      const prompt = promptOf(choice ?? { template }, { kind: 'board', feature: owner })
      if (choice?.withOptions) return newSessions.openDialog({ name: owner.title, prompt, feature: owner.id })
      // Den Worktree legt der Schalter neben „▶ Neue Session“ fest (worktree-management/05).
      await useWorktreesStore().startAt({ feature: owner.id }, worktreeDefault.value, { name: owner.title, prompt })
    } catch (error) {
      reportError('Session im Feature starten', error)
      notices.showNotice(m().workflow.board.sessionFailed(errorText(error)))
    }
  }

  /**
   * Nach dem Start: Session-ID ans Ticket, auf Wunsch neue Spalte. Ändert sich
   * die Datei gleichzeitig, versucht die App es einmal mit dem neuen Stand:
   * Die Verknüpfung ergänzt nur. Scheitert es, merkt sich der Hauptprozess sie
   * zum Wiederholen. `true`, wenn sie geschrieben ist.
   */
  async function writeLink(link: TicketLink & { sessionId: string }): Promise<boolean> {
    const change: TicketChange = { kind: 'linkSession', sessionId: link.sessionId, stage: link.stage }
    for (let attempt = 0; attempt < 2; attempt++) {
      const current = tickets.value.find((one) => one.path === link.path)
      if (!current) break
      const result = await api.workflow.update({ path: link.path, hash: current.hash, change }).catch(() => undefined)
      if (result?.kind === 'saved') {
        replaceTicket(result.ticket)
        if (failedLinks.value.some(({ sessionId }) => sessionId === link.sessionId)) {
          failedLinks.value = failedLinks.value.filter(({ sessionId }) => sessionId !== link.sessionId)
          api.workflow.forgetLink({ sessionId: link.sessionId })
        }
        // Der Hinweis auf die gescheiterte Verknüpfung stimmt nicht mehr.
        notices.closeKind('link-failed')
        return true
      }
      if (result?.kind !== 'changed' || !result.ticket) break
      replaceTicket(result.ticket)
    }
    const remembered: PendingLink = {
      sessionId: link.sessionId,
      path: link.path,
      ...(link.stage ? { stage: link.stage } : {})
    }
    failedLinks.value = [...failedLinks.value.filter(({ sessionId }) => sessionId !== link.sessionId), remembered]
    api.workflow.rememberLink(remembered)
    notices.show({ kind: 'link-failed', tone: 'error', text: m().workflow.ticket.linkFailed, ttl: NOTICE_TTL.window })
    return false
  }

  /** Verknüpft eine Session von Hand mit einem Ticket, ohne die Spalte zu ändern („Mit Ticket verknüpfen …“). */
  async function linkSession(path: string, sessionId: string): Promise<boolean> {
    const found = tickets.value.find((one) => one.path === path)
    if (!found) return false
    const done = await writeLink({ path, sessionId })
    if (done) reportFor(path, m().workflow.links.linked(`#${found.number}`), false)
    return done
  }

  /** Eine gescheiterte Verknüpfung nicht mehr versuchen. */
  function discardLink(sessionId: string): void {
    failedLinks.value = failedLinks.value.filter((link) => link.sessionId !== sessionId)
    api.workflow.forgetLink({ sessionId })
  }

  function archiveTicket(path: string): Promise<boolean> {
    const found = tickets.value.find((one) => one.path === path)
    return found
      ? update(path, { kind: 'archive' }, m().workflow.ticket.archived(`#${found.number}`))
      : Promise.resolve(false)
  }

  function restoreTicket(path: string): Promise<boolean> {
    const found = tickets.value.find((one) => one.path === path)
    return found
      ? update(path, { kind: 'restore' }, m().workflow.ticket.restored(`#${found.number}`))
      : Promise.resolve(false)
  }

  /** Schließt ein Ticket. Der Hinweis danach bietet „Wieder öffnen“ an. */
  function resolveTicket(path: string): Promise<boolean> {
    const found = tickets.value.find((one) => one.path === path)
    if (!found) return Promise.resolve(false)
    const where = path === ticketPath.value ? 'ticket' : 'board'
    const notice: WorkflowNotice = {
      text: m().workflow.ticket.resolved(`#${found.number}`),
      error: false,
      action: action(where, 'reopen', m().workflow.reopen.action, () => void reopenTicket(path))
    }
    return update(path, { kind: 'resolve' }, notice).then((done) => {
      if (done && where === 'board') showNotice('board', notice)
      return done
    })
  }

  /** Öffnet ein geschlossenes Ticket wieder: mit dem Status vor dem Schließen (`resolved_from`), sonst `needs-triage`. */
  function reopenTicket(path: string): Promise<boolean> {
    const found = tickets.value.find((one) => one.path === path)
    return found
      ? update(path, { kind: 'reopen' }, m().workflow.reopen.done(`#${found.number}`))
      : Promise.resolve(false)
  }

  /**
   * Setzt den Status von Hand (workflow-board/43): ein Kommentar hinter dem
   * Statuswort bleibt, `stage` entfällt, die Karte folgt dem Status in seine
   * Spalte. Geschlossene und archivierte Tickets und eingestellte Features
   * lehnt der Hauptprozess ab.
   */
  function setStatus(path: string, status: ManualStatus): Promise<boolean> {
    const found = tickets.value.find((one) => one.path === path)
    if (!found) return Promise.resolve(false)
    return update(
      path,
      { kind: 'status', status },
      m().workflow.statusMenu.done(`#${found.number}`, statusLabel(status))
    ).then((done) => {
      if (done && path !== ticketPath.value)
        notifyBoard(m().workflow.statusMenu.done(`#${found.number}`, statusLabel(status)))
      return done
    })
  }

  /**
   * Stellt das Feature ein (`reason`, auch leer) oder belebt es wieder
   * (`undefined`; mit `restoreTickets` bekommen die Tickets ihren Status aus
   * `sunset_from` zurück). `ok`, wenn `spec.md` geschrieben ist; sonst steht in
   * `message`, was der Dialog selbst zeigt. Ein Erfolg erscheint unter dem
   * Kopf des Boards.
   */
  async function setSunset(
    id: string,
    reason: string | undefined,
    options: { restoreTickets?: boolean } = {}
  ): Promise<{ ok: boolean; message?: string }> {
    const text = m().workflow
    const reviving = reason === undefined
    try {
      const result = await api.workflow.sunsetFeature({
        feature: id,
        reason,
        ...(reviving && options.restoreTickets ? { restoreTickets: true } : {})
      })
      if (result.kind === 'saved') {
        // Was das offene Ticket zuletzt meldete, stimmt danach nicht mehr.
        showNotice('ticket', undefined)
        notifyBoard(
          !reviving
            ? text.sunset.done(result.tickets)
            : options.restoreTickets
              ? text.board.revivedRestored(result.tickets)
              : text.board.revived
        )
        return { ok: true }
      }
      if (result.kind === 'refused') return { ok: false, message: text.sunset[result.reason] }
      return {
        ok: false,
        message: reviving
          ? text.restore.failed(fileProblemMessage(result), result.tickets)
          : text.sunset.failed(fileProblemMessage(result), result.tickets)
      }
    } catch (error) {
      reportError(reviving ? 'Feature wiederbeleben' : 'Feature einstellen', error)
      return {
        ok: false,
        message: reviving ? text.restore.failed(errorText(error), 0) : text.sunset.failed(errorText(error), 0)
      }
    }
  }

  /** Belebt ein Feature wieder; `restoreTickets` setzt die beim Einstellen verworfenen Tickets zurück. */
  function revive(id: string, options: { restoreTickets: boolean }): Promise<{ ok: boolean; message?: string }> {
    return setSunset(id, undefined, options)
  }

  function retryLink(sessionId: string): void {
    const waiting = failedLinks.value.find((link) => link.sessionId === sessionId)
    if (waiting) void writeLink(waiting)
  }

  /**
   * „Datei öffnen“ eines Tickets (worktree-management/12): Gilt die Fassung aus
   * einem Worktree, öffnet der Hauptprozess deren Datei; welcher Ordner gilt,
   * bestimmt er, nicht die Seite. Sonst, oder gilt inzwischen wieder der
   * Hauptordner, zeigt die Vorschau die Datei. Öffnet das System sie nicht,
   * sagt es ein Hinweis.
   */
  async function openTicketFile(ticket: Pick<Ticket, 'path' | 'worktree'>): Promise<void> {
    if (ticket.worktree) {
      try {
        const opened = await api.workflow.openTicketFile({ path: ticket.path })
        if (opened.kind === 'failed') notices.showNotice(m().workflow.ticket.openFileFailed)
        if (opened.kind !== 'main') return
      } catch (error) {
        reportError('Ticketdatei im Worktree öffnen', error)
        return
      }
    }
    void terminals.showFile(ticket.path)
  }

  /**
   * Klick auf ein Bild eines Tickets (worktree-management/12), wie
   * `openTicketFile`: Gilt die Fassung aus einem Worktree, öffnet der
   * Hauptprozess das Bild aus deren Ordner. Sonst zeigt die Vorschau `asset`,
   * das Bild im Hauptordner.
   */
  async function openTicketImage(ticket: Pick<Ticket, 'path' | 'worktree'>, src: string, asset: string): Promise<void> {
    if (ticket.worktree) {
      try {
        const opened = await api.workflow.openTicketImage({ ticket: ticket.path, src })
        if (opened.kind === 'failed') notices.showNotice(m().workflow.images.openFailed)
        if (opened.kind !== 'main') return
      } catch (error) {
        reportError('Bild im Worktree öffnen', error)
        return
      }
    }
    void terminals.showFile(asset)
  }

  return {
    openTicketFile,
    openTicketImage,
    snapshot,
    config,
    configSource,
    configHash,
    configProblem,
    saveConfig,
    writeTicket,
    writeFeature,
    saveFeature,
    storeConfigInRepo,
    templateLists,
    templates,
    builtinTemplates,
    templatesOf,
    defaultTemplate,
    templateTargetOf,
    fillTemplate,
    promptOf,
    moveOf,
    ticketSubject,
    saveTemplate,
    deleteTemplate,
    seedTemplates,
    planTemplates,
    sessionChoice,
    sessionDefault,
    rememberSessionChoice,
    startTicketSession,
    setStatus,
    view,
    featureId,
    epicId,
    backEpic,
    showEpic,
    withoutEpic,
    showParent,
    feature,
    features,
    tickets,
    featureTickets,
    ticketsOf,
    ticketPath,
    ticket,
    query,
    featureQuery,
    openOnly,
    setOpenOnly,
    layout,
    setLayout,
    showArchived,
    showSunset,
    boardNotice,
    ticketNotice,
    pending,
    lastMove,
    failedLinks,
    failedLinksOf,
    configOpen,
    newFeatureOpen,
    newFeatureEpic,
    openNewFeature,
    epicDialog,
    epicWork,
    notifyPage,
    newTicketOpen,
    newBugOpen,
    sunsetOpen,
    editFeatureOpen,
    editFeature,
    isBusy,
    isSunset,
    typeName,
    columnTitle,
    inboxColumn,
    sessionState,
    runningSessionOf,
    startQuestion,
    worktreeDefault,
    requestStart,
    optionsChoice,
    answerStart,
    attentionOf,
    featureAttention,
    boardAttention,
    needsYouTotal,
    sortForColumn,
    nextStart,
    phaseOf,
    moveRefusalOf,
    restorableOf,
    statusLabel,
    statusTitle,
    phaseAction,
    phaseExplain,
    follow,
    showFeatures,
    showBoard,
    close,
    openTicket,
    openTicketOfSession,
    openCreated,
    openCreatedFeature,
    closeTicket,
    notify,
    notifyHint,
    dismissNotice,
    dismissBoardNotice,
    notifyBoard,
    update,
    reapply,
    discardConflict,
    moveTicket,
    undoMove,
    startSession,
    startFeatureSession,
    startBoardSession,
    archiveTicket,
    restoreTicket,
    resolveTicket,
    reopenTicket,
    setSunset,
    revive,
    linkSession,
    startSetupSession,
    discardLink,
    retryLink
  }
})
