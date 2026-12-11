import { defineStore } from 'pinia'
import { computed, reactive, ref, shallowRef } from 'vue'
import { api } from '../app/api'
import type { WorktreeMenuState } from '../../../shared/commands'
import type { CleanUpReason, DeleteBranchReason, RemoveEntriesReason } from '../../../shared/git/worktree-cleanup'
import type { RemoveWorktreeReason } from '../../../shared/git/worktree-remove'
import { promptForWorktree } from '../../../shared/git/worktree-agent'
import { preselectWorktree, sessionInWorktree } from '../../../shared/git/worktree-preselect'
import { worktreeName, type WorktreeSupport, type WorktreeView } from '../../../shared/git/worktrees'
import type { SessionId } from '../../../shared/brands'
import type { NewSessionRequest, WorktreeRequest } from '../../../shared/new-session'
import { sessionLookup } from '../../../shared/workflow/board'
import { followOnce } from '../composables/use-followers'
import { currentLanguage, m } from '../composables/use-i18n'
import type { SessionLink } from '../sessions/dialog-preset'
import { mergeRequest } from '../sessions/worktree-merge'
import { reportError } from '../errors/report-error'
import { pathPlatformFor } from '../../../shared/path-containment'
import { shellsIn } from '../sessions/worktree-list'
import {
  NEW_WORKTREE,
  NO_WORKTREE,
  entryChoice,
  existingWorktreeNote,
  switchKey,
  worktreeRequest,
  worktreeSubject,
  type StartSubject,
  type WorktreeChoice
} from '../sessions/worktree-choice'
import { useNewSessionStore } from './new-session'
import { useNoticesStore } from './notices'
import { useSessionsStore } from './sessions'
import { useShellsStore } from './shells'
import { useTerminalsStore } from './terminals'

/**
 * Die Rückfrage vor einem Start in einem Worktree, in dem schon eine Session
 * läuft (worktree-management/05, Q12): der Start, wie er gedacht war, und die
 * Session, zu der „Zur Session wechseln“ führt.
 */
export interface WorktreeBusyQuestion {
  path: string
  sessionId: string
  request: NewSessionRequest
  ticket?: SessionLink | undefined
  /** Wofür „Neuen Worktree“ einen anlegt. */
  subject: StartSubject
  /** Gibt es „Neuen Worktree“? Nicht für das Zusammenführen: Es gehört in genau diesen Worktree. */
  offersNew: boolean
  /** Der Absatz für den Agenten, den die Vorschau für diesen Worktree einsetzte; „Neuen Worktree“ tauscht ihn aus. */
  shown?: string | undefined
}

/** Warum Git etwas nicht entfernte, mit seiner ersten Zeile, wenn es eine gab (worktree-management/17). */
interface GitRefusal<Reason extends string> {
  reason: Reason
  gitMessage?: string | undefined
}

/**
 * Wie ein Start zum Absatz für den Agenten steht (worktree-management/07, Q24):
 * `append` ohne Vorschau (Ticket, Board, Vorlagen), der Absatz kommt dazu;
 * `shown` aus dem Dialog, der ihn schon sichtbar einsetzte; `none` beim
 * Zusammenführen, dessen Vorlage selbst sagt, was zu tun ist (worktree-management/10).
 */
type ParagraphMode = 'append' | 'shown' | 'none'

/**
 * Was an einem Worktree geht (worktree-management/09), im Menü ⋯ und in der
 * Ansicht: Zusammenführen (worktree-management/10), Aufräumen und Eintrag
 * entfernen (worktree-management/11), Neue Session im Worktree (über den Start
 * aus worktree-management/04) und die Shell im Worktree (worktree-management/22).
 */
const OFFERS: WorktreeMenuState['offers'] & { startIn: boolean } = {
  shell: true,
  merge: true,
  cleanUp: true,
  removeEntry: true,
  startIn: true
}

/**
 * Die Worktrees der Umgebung dieses Fensters (worktree-management/08): Branch
 * und Zustand für Kopfzeile und Reiter „Worktrees“. Die Umgebung beobachtet
 * sie, solange das Fenster offen ist (`EnvironmentView.vue`); erst damit
 * gehören Sessions in Worktrees neben dem Ordner zur Umgebung.
 */
export const useWorktreesStore = defineStore('worktrees', () => {
  const notices = useNoticesStore()
  /** Leer ohne nutzbares Git: Dann ist alles wie ohne Worktrees. */
  const worktrees = ref<WorktreeView[]>([])
  /** Wie Worktrees hier gehen (worktree-management/09); `undefined`, bis der Hauptprozess es sagt. */
  const support = ref<WorktreeSupport>()
  /** Gehen Worktrees hier? Solange der Hauptprozess schweigt, nicht. */
  const available = computed(() => support.value === 'git')
  /** Der Schalter je Einstieg (`switchKey`), wenn der Nutzer ihn umgelegt hat; bis zum Schließen des Fensters. */
  const toggled = reactive(new Map<string, boolean>())
  /** Die offene Rückfrage (Q12). */
  const busyQuestion = shallowRef<WorktreeBusyQuestion>()
  /** Beginnt zu beobachten, einmal je Fenster; der Bereich der Umgebung meldet ab (technik/179). */
  const follow = followOnce(() => {
    const stops = [
      api.git.onWorktreeSupport((now) => (support.value = now)),
      api.git.onWorktrees((now) => (worktrees.value = now))
    ]
    api.git.watchWorktrees()
    return stops
  })

  /** „Im Explorer öffnen“: der Worktree oder, mit dem Pfad der Umgebung, der Hauptordner im Dateimanager. */
  async function openFolder(path: string): Promise<void> {
    try {
      const opened = await api.git.openFolder({ path })
      if (!opened.ok) notices.showNotice(m().sidebar.worktreeList.openFailed)
    } catch (error) {
      reportError('Ordner eines Worktrees öffnen', error)
      notices.showNotice(m().sidebar.worktreeList.openFailed)
    }
  }

  /** „Pfad kopieren“ (Q30): der Pfad, wie Git ihn nennt. */
  function copyPath(path: string): void {
    api.clipboard.writeText(path).catch((error: unknown) => reportError('Pfad eines Worktrees kopieren', error))
  }

  /**
   * „Im Terminal öffnen“ (worktree-management/22): eine Shell im Worktree oder,
   * mit `null`, im Hauptordner.
   */
  function openShell(path: string | null): void {
    useShellsStore().openNew(path === null ? undefined : { worktree: path })
  }

  /**
   * Wie viele offene Terminals im Worktree `path` stehen (worktree-management/22):
   * Solange eines offen ist, gibt es kein „Aufräumen“, wie bei einer laufenden Session.
   */
  function openShellsIn(path: string): number {
    const open = useShellsStore().shells.filter(({ state }) => state === 'open')
    const roots = worktrees.value.map((one) => one.path)
    const inside = new Set(shellsIn(open, path, roots, pathPlatformFor(api.host.id)))
    // Eine Shell aus „Im Terminal öffnen“ gehört zu ihrem Worktree, wie Git ihn nennt, auch bevor ihr Ordner kommt.
    return open.filter((shell) => shell.worktree === path || inside.has(shell)).length
  }

  /**
   * Der Worktree, für den die Auswahl der Vorlage von „Zusammenführen …“
   * offen ist (`WorktreeMergePicker.vue` in `EnvironmentDialogs.vue`).
   */
  const merging = ref<string>()

  /** „Zusammenführen …“ (Q16, worktree-management/10): öffnet die Auswahl mit der Vorlage „Worktree zusammenführen“. */
  function merge(path: string): void {
    merging.value = path
  }

  function closeMerge(): void {
    merging.value = undefined
  }

  /**
   * Startet die gewählte Vorlage im Worktree der Auswahl, ohne einen neuen
   * anzulegen (`existing`), mit der gemerkten Wahl. Die Auswahl schließt
   * vorher. Minimap selbst startet dafür kein `git` (ADR 0016).
   */
  async function startMerge(name: string, prompt: string): Promise<void> {
    const path = merging.value
    if (path === undefined) return
    merging.value = undefined
    try {
      const choices = await api.newSession.choices()
      // Über die Rückfrage (Q12): Läuft im Worktree schon eine Session, arbeiteten sonst zwei Agenten darin.
      await start(mergeRequest(choices, path, name, prompt), undefined, {}, 'none')
    } catch (error) {
      reportError('Worktree über eine Session zusammenführen', error)
      notices.showNotice(m().sidebar.worktreeList.mergeFailed)
    }
  }

  /** Der Worktree, dessen Rückfrage „Aufräumen“ offen ist (worktree-management/11). */
  const cleaning = ref<string>()
  /** Die Rückfrage „Eintrag entfernen …“ ist offen. */
  const removingEntries = ref(false)

  /** „Aufräumen“ (Q17, Q25): erst die Rückfrage; Minimap fragt nie von selbst. */
  function cleanUp(path: string): void {
    cleaning.value = path
  }

  function closeCleanUp(): void {
    cleaning.value = undefined
  }

  /**
   * Nach der Rückfrage: die freien Sessions `end` beenden (Q38), Worktree und
   * Branch entfernen. `undefined`: erledigt, die Rückfrage schließt mit der
   * Meldung „<name> aufgeräumt“ (worktree-management/18); sonst der Grund für
   * die Rückfrage, mit Git's erster Zeile, wenn es verweigerte (worktree-management/17).
   */
  async function confirmCleanUp(
    path: string,
    end: readonly SessionId[] = []
  ): Promise<GitRefusal<CleanUpReason> | undefined> {
    return settle(
      (error) => reportError('Worktree aufräumen', error),
      () => api.git.cleanUp({ path, end: [...end] }),
      () => finish(closeCleanUp, m().sidebar.worktreeList.cleanUpDialog.done(worktreeName(path)))
    )
  }

  /**
   * Fragt den Hauptprozess und schließt bei Erfolg mit `done`; sonst der Grund,
   * ein Fehler unterwegs als `git` (worktree-management/18).
   */
  async function settle<Reason extends string>(
    report: (error: unknown) => void,
    ask: () => Promise<{ ok: true } | ({ ok: false } & GitRefusal<Reason>)>,
    done: () => void
  ): Promise<GitRefusal<Reason | 'git'> | undefined> {
    try {
      const answer = await ask()
      if (!answer.ok) return answer
      done()
      return undefined
    } catch (error) {
      report(error)
      return { reason: 'git' }
    }
  }

  /** Schließt die Rückfrage und sagt, was geschah (worktree-management/18). */
  function finish(close: () => void, notice: string): void {
    close()
    notices.showNotice(notice)
  }

  /**
   * „Branch löschen …“ nach `branch-kept` (worktree-management/18): nur `branch -d`.
   * `undefined`: gelöscht, das Aufräumen ist fertig, die Rückfrage schließt mit
   * „<name> aufgeräumt“; sonst der Grund, mit Git's erster Zeile.
   */
  async function deleteKeptBranch(path: string, branch: string): Promise<GitRefusal<DeleteBranchReason> | undefined> {
    return settle(
      (error) => reportError('Branch nach dem Aufräumen löschen', error),
      () => api.git.deleteKeptBranch({ branch }),
      () => finish(closeCleanUp, m().sidebar.worktreeList.cleanUpDialog.done(worktreeName(path)))
    )
  }

  /** Der Worktree, dessen Rückfrage „Worktree entfernen …“ offen ist (worktree-management/17). */
  const removingWorktree = ref<string>()

  /** „Worktree entfernen …“ (Q36): erst die Rückfrage; der Branch bleibt. */
  function removeWorktree(path: string): void {
    removingWorktree.value = path
  }

  function closeRemoveWorktree(): void {
    removingWorktree.value = undefined
  }

  /** Nach der Rückfrage: nur den Ordner entfernen. `undefined`: erledigt, „<name> entfernt“; sonst der Grund (wie `confirmCleanUp`). */
  async function confirmRemoveWorktree(
    path: string,
    end: readonly SessionId[] = []
  ): Promise<GitRefusal<RemoveWorktreeReason> | undefined> {
    return settle(
      (error) => reportError('Worktree entfernen', error),
      () => api.git.removeWorktree({ path, end: [...end] }),
      () => finish(closeRemoveWorktree, m().sidebar.worktreeList.removeWorktreeDialog.done(worktreeName(path)))
    )
  }

  /** „Eintrag entfernen …“ bei „fehlt“ (Q30): Die Rückfrage nennt alle verwaisten Einträge, nicht nur diesen. */
  function removeEntry(_path: string): void {
    removingEntries.value = true
  }

  function closeRemoveEntries(): void {
    removingEntries.value = false
  }

  /** Nach der Rückfrage: genau die genannten Einträge entfernen; sonst der Grund für die Rückfrage. */
  async function confirmRemoveEntries(paths: string[]): Promise<RemoveEntriesReason | undefined> {
    try {
      const done = await api.git.removeEntries({ paths })
      if (done.ok) closeRemoveEntries()
      return done.ok ? undefined : done.reason
    } catch (error) {
      reportError('Verwaiste Worktree-Einträge entfernen', error)
      return 'git'
    }
  }

  /**
   * Die Wahl an einem Einstieg (worktree-management/05): die Vorauswahl nach
   * Ticket und Feature (Q9) oder, wenn umgelegt, der Schalter. `preferNew`:
   * die Voreinstellung des Ordners aus „Workflow konfigurieren“.
   */
  function choiceFor(subject: StartSubject, preferNew: boolean): WorktreeChoice {
    const preselected = preselectWorktree(worktreeSubject(subject), worktrees.value, {
      preferNew,
      available: available.value
    })
    return entryChoice(preselected, available.value ? toggled.get(switchKey(subject)) : undefined)
  }

  /** Legt den Schalter eines Einstiegs um. */
  function toggle(subject: StartSubject, preferNew: boolean): void {
    toggled.set(switchKey(subject), choiceFor(subject, preferNew) === NO_WORKTREE)
  }

  /**
   * Was ein Start ohne Dialog zur Wahl bekommt: nichts ohne Worktree, sonst
   * den Worktree; für einen neuen fragt es den Hauptprozess nach Basis und
   * `<kurz>`. `undefined`, wenn kein neuer geht; dann sagt ein Hinweis warum.
   */
  async function requestFor(
    choice: WorktreeChoice,
    subject: StartSubject
  ): Promise<{ worktree?: WorktreeRequest } | undefined> {
    if (choice === NO_WORKTREE) return {}
    if (choice !== NEW_WORKTREE) return { worktree: { kind: 'existing', path: choice } }
    const worktree = await newWorktree(subject)
    if (typeof worktree !== 'string') return { worktree }
    notices.showNotice(worktree)
    return undefined
  }

  /** Basis und `<kurz>` für einen neuen Worktree vom Hauptprozess; geht keiner, der Satz, der sagt warum. */
  async function newWorktree(subject: StartSubject): Promise<WorktreeRequest | string> {
    const form = await api.newSession.worktreeForm(subject)
    // Ohne Name und Ort (kein freier Name, Ort nicht nutzbar) scheiterte der Start erst im Hauptprozess.
    const worktree = form.names && worktreeRequest(NEW_WORKTREE, form, form.base ?? '', subject)
    if (worktree) return worktree
    const words = m().sessionDialogs.newSession.worktree
    return words.newFailed(form.unavailable ? words.unavailable[form.unavailable] : words.noName)
  }

  /**
   * Ein Start ohne Dialog in einem neuen Worktree (worktree-management/21): Der
   * Aufbau zeigt ab dem Klick „Worktree wird angelegt“; darin liest er Basis und
   * Namen und mit `rest` den übrigen Auftrag. Geht kein neuer, scheitert der Schritt.
   */
  function startInNew(
    subject: StartSubject,
    rest: () => Promise<NewSessionRequest>,
    ticket?: SessionLink
  ): Promise<void> {
    return useNewSessionStore().startPrepared(async () => {
      const worktree = await newWorktree(subject)
      if (typeof worktree === 'string') return { failure: { kind: 'invalid-input', message: worktree } }
      return { request: withParagraph({ ...(await rest()), worktree }, subject) }
    }, ticket)
  }

  /** Der Auftrag mit dem Absatz für den Agenten, an einer Stelle für alle Einstiege (Q24). */
  function withParagraph(request: NewSessionRequest, subject: StartSubject, shown?: string): NewSessionRequest {
    const prompt = promptForWorktree(request.prompt, {
      inWorktree: request.worktree !== undefined,
      ticket: subject.ticket,
      language: currentLanguage(),
      shown
    })
    return prompt === request.prompt ? request : { ...request, prompt }
  }

  /**
   * Startet, aber fragt zuerst, wenn im gewählten Worktree schon eine Session
   * läuft (Q12). Jeder Einstieg startet hierüber, auch das Zusammenführen; ein
   * neuer Versuch nach einem Fehler nicht, er fragt nicht noch einmal. Ohne
   * Vorschau bekommt der Auftrag hier den Absatz für den Agenten (`paragraph`).
   */
  async function start(
    request: NewSessionRequest,
    ticket?: SessionLink,
    subject: StartSubject = {},
    paragraph: ParagraphMode = 'append'
  ): Promise<void> {
    const asked = paragraph === 'append' ? withParagraph(request, subject) : request
    const path = asked.worktree?.kind === 'existing' ? asked.worktree.path : undefined
    const running = path === undefined ? undefined : sessionInWorktree(path, useSessionsStore().sessions ?? [])
    if (path !== undefined && running) {
      const shown =
        paragraph === 'shown'
          ? existingWorktreeNote(path, worktrees.value, subject.ticket, currentLanguage())
          : undefined
      busyQuestion.value = {
        path,
        sessionId: running.id,
        request: asked,
        ticket,
        subject,
        offersNew: paragraph !== 'none',
        shown
      }
      return
    }
    await useNewSessionStore().startNewSession(asked, ticket)
  }

  /** Die Antwort auf die Rückfrage: zur Session, trotzdem hier, in einem neuen Worktree oder nichts. */
  async function answerBusy(answer: 'open' | 'here' | 'new' | 'cancel'): Promise<void> {
    const question = busyQuestion.value
    busyQuestion.value = undefined
    if (!question || answer === 'cancel') return
    if (answer === 'open') {
      // Wie bei der Rückfrage am Ticket: auch eine Session, die inzwischen unter neuer ID weiterläuft.
      const session = sessionLookup(useSessionsStore().sessions ?? [])(question.sessionId)
      if (session) void useTerminalsStore().openSession(session)
      return
    }
    try {
      const extra = answer === 'new' ? await requestFor(NEW_WORKTREE, question.subject) : {}
      if (!extra) return
      const request = { ...question.request, ...extra }
      // Der Absatz nennt den neuen Worktree, nicht den, in dem schon eine Session läuft.
      const next = answer === 'new' ? withParagraph(request, question.subject, question.shown) : request
      await useNewSessionStore().startNewSession(next, question.ticket)
    } catch (error) {
      reportError('Neue Session nach der Rückfrage starten', error)
    }
  }

  /**
   * Ein Start ohne Dialog an Ticket oder Feature (worktree-management/05): im
   * Worktree, den der Schalter des Einstiegs wählt, mit den gemerkten Optionen
   * und über die Rückfrage (Q12). `preferNew`: die Voreinstellung des Ordners.
   */
  async function startAt(
    subject: StartSubject,
    preferNew: boolean,
    session: { name: string; prompt: string },
    ticket?: SessionLink
  ): Promise<void> {
    const choice = choiceFor(subject, preferNew)
    if (choice === NEW_WORKTREE) {
      const rest = async () => ({ ...(await api.newSession.form()).choices, folder: '', ...session })
      return startInNew(subject, rest, ticket)
    }
    const extra = await requestFor(choice, subject)
    if (!extra) return
    const { choices } = await api.newSession.form()
    await start({ ...choices, folder: '', ...session, ...extra }, ticket, subject)
  }

  /**
   * Ein Schnellstart mit der gemerkten Wahl an diesem Einstieg, im Worktree der
   * Wahl: „Neue Session“ im Raster mit Schalter (worktree-management/05) und in
   * der Ansicht eines Worktrees (Q28).
   */
  async function quickStart(choice: WorktreeChoice, subject: StartSubject = {}): Promise<void> {
    if (choice === NEW_WORKTREE)
      return startInNew(subject, async () => ({ ...(await api.newSession.choices()), name: '', prompt: '' }))
    try {
      const extra = await requestFor(choice, subject)
      if (!extra) return
      const choices = await api.newSession.choices()
      await start({ ...choices, name: '', prompt: '', ...extra }, undefined, subject)
    } catch (error) {
      reportError('Neue Session in einem Worktree starten', error)
      notices.showNotice(m().environment.pane.startFailed)
    }
  }

  /**
   * Der Schnellstart einer freien Session (Karte, Menü, Kürzel, Baum): `true`,
   * wenn der Schalter oder die Voreinstellung einen Worktree will; dann startet
   * er dort. Sonst bleibt der Schnellstart, wie er ist.
   */
  function quickStartFree(preferNew: boolean): boolean {
    const choice = choiceFor({}, preferNew)
    if (choice === NO_WORKTREE) return false
    void quickStart(choice)
    return true
  }

  /**
   * Der Schnellstart dort, wo man ist (Karte, Menü, Kürzel, Baum): in der
   * Ansicht eines Worktrees in ihm (`true`), in der des Hauptordners dort ohne
   * Worktree (`false`, `NO_WORKTREE`), im ganzen Raster (`undefined`) nach
   * Schalter und Voreinstellung (`quickStartFree`).
   */
  function quickStartIn(shown: string | undefined, preferNew: boolean): boolean {
    if (shown === undefined) return quickStartFree(preferNew)
    if (shown === NO_WORKTREE) return false
    void quickStart(shown)
    return true
  }

  return {
    worktrees,
    support,
    available,
    busyQuestion,
    choiceFor,
    toggle,
    requestFor,
    start,
    answerBusy,
    quickStart,
    quickStartFree,
    quickStartIn,
    follow,
    offers: OFFERS,
    openFolder,
    copyPath,
    openShell,
    openShellsIn,
    merging,
    merge,
    closeMerge,
    startMerge,
    cleanUp,
    cleaning,
    closeCleanUp,
    confirmCleanUp,
    deleteKeptBranch,
    removingWorktree,
    removeWorktree,
    closeRemoveWorktree,
    confirmRemoveWorktree,
    removeEntry,
    removingEntries,
    closeRemoveEntries,
    confirmRemoveEntries,
    startAt
  }
})
