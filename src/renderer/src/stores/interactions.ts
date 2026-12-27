import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { canonicalJson } from '../../../shared/interactions/canonical-json'
import type { FrameAction } from '../../../shared/interactions/custom-page'
import type { FrameItem } from '../../../shared/interactions/frame'
import type { LinkTarget } from '../../../shared/interactions/links'
import type { C4Model } from '../../../shared/interactions/c4/model'
import type { QuizAction } from '../../../shared/interactions/quiz-run'
import type { QuizShareChoice } from '../../../shared/interactions/quiz-share'
import type { QuizObjectionTarget } from '../../../shared/interactions/quiz-objection'
import type { InteractionRefusalReason } from '../../../shared/contract/interactions'
import type { Failure } from '../../../shared/failure'
import type { SessionId } from '../../../shared/brands'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { readableFailure } from '../errors/readable-error'
import { reportError } from '../errors/report-error'
import { NO_FILTERS, openDecisions, type ListFilters } from '../interactions/decision-list'
import { type SendProblem } from '../interactions/frame-words'
import { withChoice, type BlockChoice } from '../interactions/compose-view'
import { roundViewOf } from '../interactions/grilling-view'

/**
 * Die Fragen der Custom-Seiten in der Umgebung dieses Fensters
 * (agent-driven-interactions/04): ihr Stand aus dem Hauptprozess, neu gelesen
 * bei jedem `interactions.changed` (auch einer Frage aus einem Worktree; welche
 * Fragen zum Fenster gehören, entscheidet der Hauptprozess). Eine Aktion bekommt ihre
 * `eventId` einmal; scheitert die Anfrage, nimmt der nächste Versuch derselben
 * Aktion dieselbe ID, damit ein zweiter Klick nie ein zweites Ereignis ergibt.
 */
/** Was die Vorschau zum Teilen zeigt: die Nutzlast und die Session, die sie bekäme (Ticket 29). */
export interface QuizSharePreview {
  payload: Record<string, unknown>
  sessionId: SessionId
}

export const useInteractionsStore = defineStore('interactions', () => {
  const items = shallowRef<FrameItem[]>([])
  /** Welche Fragen gerade senden; solange ist jede Aktion an ihnen aus, an anderen nicht. */
  const sending = ref(new Set<string>())
  const isSending = (interactionId: string) => sending.value.has(interactionId)
  /** Der Grund des letzten gescheiterten Versands je Frage. */
  const problems = ref<Record<string, SendProblem>>({})
  /** Die ID je Frage, Fassung, Aktion und Text, bis die Aktion angekommen ist. */
  const pendingIds = new Map<string, string>()

  /**
   * Wie viele Entscheidungen auf den Nutzer warten (Ticket 07): ohne Informationen, Quiz, Berichte und abgegebene
   * Antworten, jede Frage einmal (bedienung.md).
   */
  const open = computed(() => openDecisions(items.value))

  /**
   * Was die Seite „Entscheidungen“ über einen Wechsel hinweg behält (Ticket 07): die gewählte Frage, Suche und
   * Filter, ob statt der Frage die Komponenten offen sind (die Frage bleibt der Rücksprung), und je Frage die
   * eigene Antwort im Entwurf (fehlt: es wird nicht geschrieben).
   */
  const chosen = ref<string>()
  const filters = ref<ListFilters>({ ...NO_FILTERS })
  const components = ref(false)
  const ownDrafts = ref<Record<string, string>>({})
  /**
   * Aus dem nativen Chat geöffnet (native-agent-sessions/47): wohin „Zur Session“ zurückführt; `returning` nennt
   * danach die Interaktion, deren Karte im Chat den Fokus zurückbekommt.
   */
  const returnTo = ref<{ sessionId: SessionId; interactionId: string }>()
  const returning = ref<string>()
  /** Der Fokusmodus der Seite (Ticket 09, Q57): Liste und Navigation weg, der Rahmen mit seinen Aktionen bleibt. */
  const focused = ref(false)

  /** Zeigt eine Frage; die Komponenten klappen zu. */
  function choose(interactionId: string): void {
    chosen.value = interactionId
    components.value = false
  }

  /** Die eigene Antwort einer Frage im Entwurf setzen oder (mit `undefined`) verwerfen. */
  function draftOwn(interactionId: string, text: string | undefined): void {
    const { [interactionId]: _old, ...rest } = ownDrafts.value
    ownDrafts.value = text === undefined ? rest : { ...rest, [interactionId]: text }
  }

  /** Liest neu; scheitert das, bleibt der letzte Stand stehen, und der Fehler steht im Protokoll. */
  async function refresh(): Promise<void> {
    try {
      items.value = await api.interactions.items()
    } catch (error) {
      reportError('Entscheidungen lesen', error)
      return
    }
  }

  /** Folgt den Fragen der Umgebung, solange die Umgebung steht (`useEnvironmentFollowers`). */
  const follow = followOnce(() => {
    const stop = api.events.on('interactions.changed', () => void refresh())
    void refresh()
    return [stop]
  })

  /**
   * Öffnet den Gast einer Frage in diesem Fenster (ein Baustein ohne Gast: `local`, Ticket 11); scheitert die
   * Anfrage, kommt der Fehler mit seiner Art.
   */
  const openGuest = (
    interactionId: string
  ): Promise<{ tabId: string } | { local: true } | { reason: InteractionRefusalReason } | Failure> =>
    api.interactions.open({ interactionId }).catch((error: unknown) => readableFailure(error))

  /** Der Rahmen schließt: Der Gast endet, die lokale Auswahl bleibt. */
  const closeGuest = (interactionId: string): void => api.interactions.close({ interactionId })

  /** Beendet die Seite dieses Fensters ohne ihre Mithilfe (hängende Seite, Ticket 09); der Rahmen bleibt offen. */
  const stopGuest = (interactionId: string): void => api.interactions.stopGuest({ interactionId })

  /** Senden, Ablehnen oder eigene Antwort für die gezeigte Fassung; `send` nimmt die Auswahl der Vorschau mit. */
  function act(item: FrameItem, action: FrameAction, text?: string): Promise<boolean> {
    const optionId = action === 'send' ? item.draft : undefined
    const values = action === 'send' ? item.values : undefined
    // Eine Fragerunde (Ticket 15) sendet die Antworten, die ihre Vorschau zeigt.
    const answers = action === 'send' ? roundViewOf(item)?.round.answers : undefined
    const shown = answers ? JSON.stringify(answers) : values ? JSON.stringify(values) : (optionId ?? null)
    return run(item, [action, text ?? null, shown], (eventId) =>
      api.interactions.send({
        interactionId: item.interactionId,
        action,
        version: item.version,
        eventId,
        ...(optionId !== undefined && { optionId }),
        ...(values && { values }),
        ...(answers && { answers }),
        ...(text !== undefined && { text })
      })
    )
  }

  /**
   * Ein ausdrücklicher Kommentar zu einer Zeile eines Datenknotens (Ticket 37) mit ihrem Anker; erst das sendet,
   * Wählen und Fokus bleiben Ansicht. Ein anderer Text oder Anker ist eine neue Aktion mit eigener `eventId`.
   */
  function comment(item: FrameItem, anchor: string, text: string): Promise<boolean> {
    return run(item, ['comment', anchor, text], (eventId) =>
      api.interactions.comment({
        interactionId: item.interactionId,
        version: item.version,
        eventId,
        anchor,
        comment: text
      })
    )
  }

  /**
   * Eine Rückfrage zu einem Schritt der Fragerunde (Ticket 15): erst die Bestätigung mit Empfänger und Umfang ruft
   * das. Es geht nur die Schritt-ID; Entwurf und Kommentare bleiben lokal.
   */
  function research(item: FrameItem, stepId: string): Promise<boolean> {
    return run(item, ['research', stepId], (eventId) =>
      api.interactions.research({ interactionId: item.interactionId, version: item.version, eventId, stepId })
    )
  }

  /**
   * Bestätigt die Folgeaktion, die der Gast vorschlug, mit genau den gezeigten Daten; erst das sendet sie.
   * Andere Daten sind eine neue Aktion mit eigener `eventId`.
   */
  function confirm(item: FrameItem): Promise<boolean> {
    if (item.proposal === undefined) return Promise.resolve(false)
    const { action, data } = item.proposal
    return run(item, ['request', action, canonicalJson(data)], (eventId) =>
      api.interactions.confirmRequest({
        interactionId: item.interactionId,
        version: item.version,
        eventId,
        action,
        data
      })
    )
  }

  /**
   * Eine Aktion an einer Frage, höchstens eine zugleich je Frage. `parts` unterscheidet die Aktionen:
   * Ein anderer Text oder eine andere Auswahl ist eine neue Aktion, denn dieselbe `eventId` mit anderem
   * Inhalt wiese der Hauptprozess als `conflict` ab.
   */
  async function run(
    item: FrameItem,
    parts: readonly (string | null)[],
    call: (eventId: string) => Promise<FrameItem | { reason: InteractionRefusalReason }>
  ): Promise<boolean> {
    if (isSending(item.interactionId)) return false
    const key = JSON.stringify([item.interactionId, item.version, ...parts])
    const eventId = pendingIds.get(key) ?? crypto.randomUUID()
    pendingIds.set(key, eventId)
    sending.value.add(item.interactionId)
    forget(item.interactionId)
    try {
      const result = await call(eventId)
      if ('reason' in result) {
        problems.value = { ...problems.value, [item.interactionId]: result.reason }
        // Abgelaufen oder überholt: Der neue Stand zeigt Zustand und aktuelle Auswahl.
        if (result.reason === 'expired' || result.reason === 'conflict') void refresh()
        return false
      }
      pendingIds.delete(key)
      items.value = items.value.map((each) => (each.interactionId === result.interactionId ? result : each))
      return true
    } catch (error) {
      problems.value = { ...problems.value, [item.interactionId]: readableFailure(error) }
      return false
    } finally {
      sending.value.delete(item.interactionId)
    }
  }

  /** Je Frage die Nummer der letzten Auswahl: Eine ältere Antwort überschreibt keine neuere (Slider, Ranking). */
  const selections = new Map<string, number>()

  /**
   * Die lokale Auswahl im Baustein (Ticket 11) für die gezeigte Fassung: eine Option oder der Wert eines Blatts im
   * Compose-Baum; sie sendet nie. Sie steht sofort an der Frage; weist der Hauptprozess sie ab, steht der Grund wie
   * bei einer Aktion an der Frage, und der Stand wird neu gelesen.
   */
  async function select(item: FrameItem, choice: BlockChoice): Promise<void> {
    const { interactionId, version } = item
    if (isSending(interactionId)) return
    forget(interactionId)
    const call = (selections.get(interactionId) ?? 0) + 1
    selections.set(interactionId, call)
    items.value = items.value.map((each) => (each.interactionId === interactionId ? withChoice(each, choice) : each))
    try {
      const result = await api.interactions.select({ interactionId, version, ...choice })
      if (selections.get(interactionId) !== call) return
      if ('reason' in result) {
        problems.value = { ...problems.value, [interactionId]: result.reason }
        void refresh()
        return
      }
      items.value = items.value.map((each) => (each.interactionId === result.interactionId ? result : each))
    } catch (error) {
      problems.value = { ...problems.value, [interactionId]: readableFailure(error) }
    }
  }

  /**
   * Eine Aktion im Quiz (Ticket 28); sie bleibt lokal und sendet nie. Der neue Stand steht danach an der Frage.
   * Weist der Hauptprozess sie ab, kommt der Grund mit Pfad zurück, etwa eine fehlende Antwort an `/tasks/<Aufgabe>`;
   * die Oberfläche zeigt ihn an der Aufgabe.
   */
  async function quiz(item: FrameItem, action: QuizAction): Promise<{ reason: string; path?: string } | undefined> {
    const { interactionId, version } = item
    forget(interactionId)
    try {
      const result = await api.interactions.quiz({ interactionId, version, action })
      if ('reason' in result) {
        if (result.reason === 'conflict' || result.reason === 'closed' || result.reason === 'expired') void refresh()
        return result
      }
      items.value = items.value.map((each) => (each.interactionId === result.interactionId ? result : each))
      return undefined
    } catch (error) {
      const failure = readableFailure(error)
      problems.value = { ...problems.value, [interactionId]: failure }
      return { reason: 'unavailable' }
    }
  }

  /**
   * Die Vorschau zum Teilen eines abgegebenen Quizversuchs (Ticket 29): die Nutzlast, die der Hauptprozess bauen würde,
   * und die Session, die sie bekäme. Sendet nichts.
   */
  async function quizSharePreview(
    item: FrameItem,
    attemptId: string,
    choice: QuizShareChoice
  ): Promise<QuizSharePreview | { reason: string; path?: string }> {
    const { interactionId, version } = item
    try {
      return await api.interactions.quizSharePreview({ interactionId, version, attemptId, choice })
    } catch (error) {
      problems.value = { ...problems.value, [interactionId]: readableFailure(error) }
      return { reason: 'unavailable' }
    }
  }

  /**
   * Bestätigt die gezeigte Vorschau; erst das sendet `quiz_result`. Dieselbe Vorschau noch einmal nimmt dieselbe
   * `eventId`; ein schon geteilter Versuch ergibt im Hauptprozess kein zweites Ereignis.
   */
  function quizShare(item: FrameItem, attemptId: string, choice: QuizShareChoice, shown: QuizSharePreview) {
    return run(item, ['quiz-share', attemptId, canonicalJson(shown.payload)], (eventId) =>
      api.interactions.quizShare({
        interactionId: item.interactionId,
        version: item.version,
        eventId,
        attemptId,
        choice,
        ...shown
      })
    )
  }

  /**
   * Ein Widerspruch gegen Lösung oder Beleg einer Quizaufgabe (Ticket 32): erst die Bestätigung im Baustein ruft das.
   * Es gehen Aufgabe, Gegenstand und Text; Antworten und Punkte bleiben lokal.
   */
  function quizObjection(item: FrameItem, taskId: string, about: QuizObjectionTarget, text: string) {
    return run(item, ['quiz-objection', taskId, about, text], (eventId) =>
      api.interactions.quizObjection({
        interactionId: item.interactionId,
        version: item.version,
        eventId,
        taskId,
        about,
        comment: text
      })
    )
  }

  /**
   * Übernimmt eine beantwortete Fragerunde nach ihrer Vorschau in ihr Dokument (Ticket 16, 38), mit `target` in ein
   * verknüpftes Ticket, nur gegen den gezeigten Stand der Datei (`fileVersion`). Ein Wurf der Brücke kommt weiter;
   * den Ablauf hält `use-grilling-adoption.ts`.
   */
  function adopt(item: FrameItem, fileVersion: string | null, target?: LinkTarget) {
    const confirm = { interactionId: item.interactionId, version: item.version, fileVersion }
    return api.interactions.adopt(target ? { ...confirm, target } : confirm)
  }

  /** Öffnet eine frühere Fassung als neuen Stand (Ticket 17); geprüft gegen die gezeigte Version. */
  function restoreVersion(item: FrameItem, version: number) {
    return api.interactions.restoreVersion({ interactionId: item.interactionId, version, expected: item.version })
  }

  /**
   * Übernimmt einen Vorschlag zum C4-Modell als neue Fassung (Ticket 51), nur gegen die Fassung, an die er gebunden
   * ist (`expected`); eine neuere ist `conflict`. Die neue Fassung kommt über `interactions.changed`.
   */
  function reviseModel(item: FrameItem, model: C4Model, expected: number) {
    return api.interactions.reviseModel({ interactionId: item.interactionId, model, expected })
  }

  /** Der gezeigte Schritt je Schrittknoten (`stepKey`); übersteht den Wechsel der Frage wie der eigene Entwurf. */
  const steps = ref<Record<string, number>>({})
  function showStep(key: string, index: number): void {
    steps.value = { ...steps.value, [key]: index }
  }

  /** Vergisst den Grund des letzten gescheiterten Versands einer Frage. */
  function forget(interactionId: string): void {
    const { [interactionId]: _old, ...rest } = problems.value
    problems.value = rest
  }

  return {
    items,
    open,
    isSending,
    problems,
    chosen,
    filters,
    components,
    ownDrafts,
    returnTo,
    returning,
    focused,
    choose,
    draftOwn,
    follow,
    refresh,
    openGuest,
    closeGuest,
    stopGuest,
    act,
    select,
    quiz,
    quizSharePreview,
    quizShare,
    quizObjection,
    steps,
    showStep,
    confirm,
    comment,
    research,
    adopt,
    restoreVersion,
    reviseModel,
    forget
  }
})
