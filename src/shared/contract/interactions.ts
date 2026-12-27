/**
 * Vertrag des App-Rahmens der Interaktionsseiten (agent-driven-interactions/04):
 * die Fragen der Umgebung des Fensters, der Gast einer Frage (Öffnen, Fläche,
 * Schließen) und die Aktionen des Nutzers. Die Antwort baut der Hauptprozess
 * aus der lokalen Auswahl; die Oberfläche schickt nur Aktion, gezeigte Fassung,
 * die gezeigte Auswahl (`optionId`, bei `send` Pflicht) und die `eventId`, die
 * sie einmal je Aktion erzeugt. Eine Folgeaktion, die der Gast vorschlägt
 * (`proposal`), wird erst mit `confirmRequest` zum Ereignis `request`.
 */
import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import { browserReasonSchema } from '../browser'
import { c4ModelSchema } from '../interactions/c4/model'
import { jsonLength } from '../interactions/canonical-json'
import { FRAME_ACTIONS, type SentAnswer } from '../interactions/custom-page'
import { DOCUMENT_KINDS } from '../interactions/document-target'
import { linkTargetSchema } from '../interactions/links'
import { GUEST_ENDS, NEXT_VERSION_STEPS, type FrameItem } from '../interactions/frame'
import { counterSchema, interactionEventIdSchema, interactionIdSchema, localIdSchema } from '../interactions/ids'
import { INTERACTION_STATES, MAIN_ACTION_MAX } from '../interactions/interaction'
import { QUICK_TYPE_NAMES } from '../interactions/quick/index'
import { quizFrameSchema } from '../interactions/quick/quiz'
import { quizActionSchema } from '../interactions/quiz-run'
import { quizRunViewSchema } from '../interactions/quiz-run-view'
import { quizShareChoiceSchema, quizSharedSchema } from '../interactions/quiz-share'
import { objectionTextSchema, QUIZ_OBJECTION_TARGETS } from '../interactions/quiz-objection'
import { composeNodesSchema, composeValuesSchema } from '../interactions/quick/compose-tree'
import { reportFrameSchema } from '../interactions/quick/report'
import { adrFrameSchema } from '../interactions/quick/adr'
import { componentFrameSchema } from '../interactions/quick/component'
import { styleFrameSchema } from '../interactions/quick/style'
import { grillingDraftSchema, grillingOpSchema } from '../interactions/quick/grilling-round'
import { grillingFrameSchema } from '../interactions/quick/grilling-steps'
import { grillingAnswersSchema } from '../interactions/quick/grilling'
import { INTERACTION_REASONS } from '../interactions/reasons'
import { annotationAnchorSchema, annotationsSchema } from '../interactions/annotations'
import { message, none, request, schemaOf } from './define'
import { bytes, generation, rect } from './values'
import { diffView } from './git'

const text = (max: number) => v.pipe(v.string(), v.maxLength(max))

/** Die Länge einer eigenen Antwort höchstens, in Zeichen; das Feld im Rahmen begrenzt mit demselben Wert. */
export const OWN_ANSWER_MAX = 2_000

const sent = schemaOf<SentAnswer>()(
  v.object({
    kind: v.picklist(['answer', 'declined', 'custom_answer']),
    optionId: v.exactOptional(localIdSchema),
    values: v.exactOptional(composeValuesSchema),
    answers: v.exactOptional(grillingAnswersSchema),
    text: v.exactOptional(text(OWN_ANSWER_MAX)),
    delivery: v.picklist(['stored', 'delivered'])
  })
)

/** Die Daten einer vorgeschlagenen Folgeaktion, wie der Rahmen sie zeigt und bestätigt. */
const proposalData = v.record(v.string(), v.union([text(1_024), v.number(), v.boolean(), v.null()]))

/** Die gezeigte Nutzlast eines geteilten Quizversuchs; ihren Inhalt prüft der Hauptprozess gegen den Versuch. */
const sharedPayload = v.pipe(
  v.record(v.string(), v.unknown()),
  v.check((payload) => jsonLength(payload) <= 64_000)
)

const item = schemaOf<FrameItem>()(
  v.object({
    interactionId: text(64),
    version: counterSchema,
    title: v.exactOptional(text(200)),
    sessionId: sessionIdSchema,
    principal: v.exactOptional(text(200)),
    state: v.picklist(INTERACTION_STATES),
    question: v.object({
      id: localIdSchema,
      text: v.exactOptional(text(2_000)),
      options: v.array(v.object({ id: localIdSchema, label: text(200), description: v.exactOptional(text(2_000)) }))
    }),
    block: v.exactOptional(v.picklist(QUICK_TYPE_NAMES)),
    recommendedId: v.exactOptional(localIdSchema),
    draft: v.exactOptional(localIdSchema),
    values: v.exactOptional(composeValuesSchema),
    compose: v.exactOptional(composeNodesSchema),
    style: v.exactOptional(styleFrameSchema),
    architecture: v.exactOptional(c4ModelSchema),
    quiz: v.exactOptional(quizFrameSchema),
    quizRun: v.exactOptional(quizRunViewSchema),
    quizShared: v.exactOptional(quizSharedSchema),
    grilling: v.exactOptional(grillingFrameSchema),
    round: v.exactOptional(grillingDraftSchema),
    report: v.exactOptional(reportFrameSchema),
    adr: v.exactOptional(adrFrameSchema),
    component: v.exactOptional(componentFrameSchema),
    sent: v.exactOptional(sent),
    mainAction: v.exactOptional(text(MAIN_ACTION_MAX)),
    proposal: v.exactOptional(v.object({ action: localIdSchema, data: proposalData })),
    shownHere: v.exactOptional(v.boolean()),
    guestReady: v.exactOptional(v.boolean()),
    purpose: v.exactOptional(v.picklist(['quiz', 'report'])),
    changedAt: v.exactOptional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
    pendingDelivery: v.exactOptional(v.picklist(['outstanding', 'offered', 'waiting'])),
    guestEnded: v.exactOptional(v.picklist(GUEST_ENDS)),
    nextVersion: v.exactOptional(v.picklist(NEXT_VERSION_STEPS)),
    recheck: v.exactOptional(v.pipe(v.array(text(128)), v.maxLength(200))),
    annotations: v.exactOptional(annotationsSchema),
    live: v.exactOptional(v.pipe(v.array(text(128)), v.maxLength(200))),
    frameAnswer: v.exactOptional(v.literal(true))
  })
)

/** Eine gemerkte Fassung in der Versionshistorie (Ticket 17). */
const versionEntry = v.object({
  version: counterSchema,
  savedAt: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  current: v.boolean(),
  restoredFrom: v.exactOptional(counterSchema),
  title: v.exactOptional(text(200))
})

const refused = v.object({ reason: v.union([v.picklist(INTERACTION_REASONS), browserReasonSchema]) })
/** Der Grund einer Übernahme mit der Stelle, etwa `/model` für einen veralteten Modellstand (Ticket 53). */
const refusedAt = v.object({ ...refused.entries, path: v.exactOptional(text(200)) })
/** Warum der Hauptprozess Öffnen oder eine Aktion abwies: ein Grund des Interaktionsvertrags oder des Gastes. */
export type InteractionRefusalReason = v.InferOutput<typeof refused>['reason']
const target = v.object({ interactionId: interactionIdSchema })

export const interactions = {
  /** Die Fragen der Umgebung dieses Fensters im Rahmen, ohne geschlossene; abgelaufene mit ihrem Zustand. */
  items: request('interactions.items', { in: none, out: v.array(item), reads: true }),
  /**
   * Öffnet den Gast der aktiven Fassung in diesem Fenster; ein Gast eines anderen Fensters endet. Ein Baustein
   * (`block`, Ticket 11) hat keinen Gast: Er gilt danach als in diesem Fenster gezeigt (`local`).
   */
  open: request('interactions.open', {
    in: target,
    out: v.union([v.object({ tabId: text(64) }), v.object({ local: v.literal(true) }), refused])
  }),
  /**
   * Die lokale Auswahl im Baustein eines Kurztyps (Ticket 11) für die gezeigte Fassung; sie sendet nie. Zeigt ein
   * anderes Fenster die Frage, `unauthorized`; eine Custom-Seite wählt nur ihr Gast (`unsupported`).
   */
  select: request('interactions.select', {
    in: v.union([
      v.object({ interactionId: interactionIdSchema, version: counterSchema, optionId: localIdSchema }),
      /** Der Wert eines Blatts im Compose-Baum (Ticket 11): Option, volle Reihenfolge oder ganze Zahl. */
      v.object({
        interactionId: interactionIdSchema,
        version: counterSchema,
        leafId: localIdSchema,
        value: v.union([v.string(), v.pipe(v.number(), v.safeInteger()), v.array(localIdSchema)])
      }),
      /** Der ganze Entwurf eines Bausteins, der mehrere Felder auf einmal setzt (Stilauswahl, Ticket 47). */
      v.object({ interactionId: interactionIdSchema, version: counterSchema, values: composeValuesSchema }),
      /** Ein lokaler Schritt der Fragerunde (Ticket 15); er sendet nie. */
      v.object({ interactionId: interactionIdSchema, version: counterSchema, grilling: grillingOpSchema }),
      /** Die zur erneuten Prüfung markierten Werte sind geprüft (Ticket 17); auch im Rahmen einer Custom-Seite. */
      v.object({ interactionId: interactionIdSchema, version: counterSchema, reviewed: v.literal(true) })
    ]),
    out: v.union([item, refused])
  }),
  /** Die Fläche des Gastes in CSS-Pixeln des Fensters, `clip` ihr sichtbarer Teil; verborgen mit `shown: false`. */
  reportBounds: message('interactions.report-bounds', {
    in: v.union([
      v.object({ interactionId: interactionIdSchema, generation, rect, clip: v.exactOptional(rect) }),
      v.object({ interactionId: interactionIdSchema, generation, shown: v.literal(false) })
    ]),
    reads: true
  }),
  /** Der Rahmen schließt: Der Gast endet, die lokale Auswahl bleibt. */
  close: message('interactions.close', { in: target }),
  /**
   * Beendet die Seite dieses Fensters, ohne ihre Mithilfe (eine hängende Seite, Ticket 09). Der Rahmen bleibt
   * offen, die Frage auch; neu geladen bekommt die Seite ihren Checkpoint zurück.
   */
  stopGuest: message('interactions.stop-guest', { in: target }),
  /** Senden, Ablehnen oder eigene Antwort für die gezeigte Fassung; dieselbe `eventId` sendet einmal. */
  send: request('interactions.send', {
    in: v.object({
      interactionId: interactionIdSchema,
      action: v.picklist(FRAME_ACTIONS),
      version: counterSchema,
      eventId: interactionEventIdSchema,
      /** Bei `send` Pflicht: die Auswahl, die der Rahmen zeigte; weicht sie von der aktuellen ab, `conflict`. */
      optionId: v.exactOptional(localIdSchema),
      /** Bei `send` eines Compose-Baums Pflicht: die Werte, die der Rahmen zeigte; weichen sie ab, `conflict`. */
      values: v.exactOptional(composeValuesSchema),
      /** Bei `send` einer Fragerunde Pflicht: die Antworten der Vorschau; weichen sie ab, `conflict` (Ticket 15). */
      answers: v.exactOptional(
        v.pipe(
          v.array(
            v.union([
              v.object({ stepId: localIdSchema, optionId: localIdSchema, comment: v.exactOptional(text(2_000)) }),
              v.object({ stepId: localIdSchema, text: text(2_000), comment: v.exactOptional(text(2_000)) })
            ])
          ),
          v.maxLength(200)
        )
      ),
      text: v.exactOptional(v.pipe(v.string(), v.minLength(1), v.maxLength(OWN_ANSWER_MAX), v.regex(/\S/)))
    }),
    out: v.union([item, refused])
  }),
  /**
   * Ein ausdrücklicher Kommentar zu einer Zeile eines Datenknotens (Ticket 37) für die gezeigte Fassung: ergibt das
   * Ereignis `feedback` mit dem Anker; ein Anker, den der Baum nicht kennt, ist `invalid_input`. Dieselbe `eventId`
   * sendet einmal.
   */
  comment: request('interactions.comment', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      eventId: interactionEventIdSchema,
      anchor: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
      comment: v.pipe(v.string(), v.minLength(1), v.maxLength(OWN_ANSWER_MAX), v.regex(/\S/))
    }),
    out: v.union([item, refused])
  }),
  /**
   * Der Nutzer bestätigt die Folgeaktion, die der Gast vorschlug (`proposal.action` der gezeigten Fassung):
   * Erst das ergibt das Ereignis `request`. Eine andere oder keine vorgeschlagene Aktion ist `conflict`,
   * ebenso Daten, die nicht mehr die gezeigten sind (`data`: genau die aus `proposal`).
   */
  confirmRequest: request('interactions.confirm-request', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      eventId: interactionEventIdSchema,
      action: localIdSchema,
      data: proposalData
    }),
    out: v.union([item, refused])
  }),
  /**
   * Eine Rückfrage zu einem Schritt der Fragerunde (Ticket 15) für die gezeigte Fassung: ergibt das Ereignis
   * `request` mit `action: research` und nur der Schritt-ID; ein fremder Schritt ist `invalid_input`. Dieselbe
   * `eventId` sendet einmal.
   */
  research: request('interactions.research', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      eventId: interactionEventIdSchema,
      stepId: localIdSchema
    }),
    out: v.union([item, refused])
  }),
  /**
   * Eine Aktion im Quiz (Ticket 28) für die gezeigte Fassung: Start, Antwort, Hinweis, Prüfen, Markieren, Wechsel der
   * Aufgabe, Übersicht, Abgabe, Wiederholung. Sie bleibt lokal und sendet nie; der Hauptprozess wendet sie an und
   * gibt den neuen Stand zurück. Eine fehlende Antwort ist `invalid_input` an `/tasks/<Aufgabe>`.
   */
  quiz: request('interactions.quiz', {
    in: v.object({ interactionId: interactionIdSchema, version: counterSchema, action: quizActionSchema }),
    out: v.union([item, v.object({ ...refused.entries, path: v.exactOptional(v.string()) })])
  }),
  /**
   * Die Vorschau zum Teilen eines abgegebenen Quizversuchs (Ticket 29): genau die Nutzlast, die `quizShare` senden
   * würde, gebaut im Hauptprozess aus dem gespeicherten Versuch, und die Session, die sie bekäme. Sendet nichts.
   */
  quizSharePreview: request('interactions.quiz-share-preview', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      attemptId: localIdSchema,
      choice: quizShareChoiceSchema
    }),
    out: v.union([
      v.object({ payload: v.record(v.string(), v.unknown()), sessionId: sessionIdSchema }),
      v.object({ ...refused.entries, path: v.exactOptional(v.string()) })
    ]),
    reads: true
  }),
  /**
   * Die Änderungsvorschau der Übernahme einer beantworteten Frage in ihr Dokument (Ticket 16, 38, Q45): Art und Ziel,
   * die Fassung der Frage, gelesener Stand (`null`: die Datei entsteht neu), Diff und ob der Entwurf schon so
   * dasteht. Liest nur; ohne gesendete Antwort der Fassung `conflict`, ohne Dokument `unsupported`, ein gesperrtes
   * Ziel `unauthorized`. Mit `target` in ein verknüpftes Ticket statt in das Dokument des Inhalts (Ticket 19, 38);
   * ein Feature ist `unsupported`.
   */
  adoptionPreview: request('interactions.adoption-preview', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      target: v.exactOptional(linkTargetSchema)
    }),
    out: v.union([
      v.object({
        kind: v.picklist(DOCUMENT_KINDS),
        path: text(500),
        version: counterSchema,
        fileVersion: v.nullable(text(200)),
        diff: diffView,
        adopted: v.boolean()
      }),
      refusedAt
    ]),
    reads: true
  }),
  /**
   * Der Nutzer bestätigt die gezeigte Vorschau (Ticket 29): Erst das ergibt das Ereignis `quiz_result`. Eine andere
   * Nutzlast oder Session als die, die der Hauptprozess jetzt baut, ist `conflict`; ein schon geteilter Versuch mit
   * derselben Nutzlast ergibt kein zweites Ereignis.
   */
  quizShare: request('interactions.quiz-share', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      eventId: interactionEventIdSchema,
      attemptId: localIdSchema,
      choice: quizShareChoiceSchema,
      sessionId: sessionIdSchema,
      payload: sharedPayload
    }),
    out: v.union([item, v.object({ ...refused.entries, path: v.exactOptional(v.string()) })])
  }),
  /**
   * Ein Widerspruch gegen Lösung oder Beleg einer Quizaufgabe (Ticket 32) für die gezeigte Fassung: ergibt das Ereignis
   * `request` mit `action: quiz_objection`, nie Antworten oder Punkte. Nur zu einer Aufgabe, deren Lösung der Rahmen
   * zeigt, sonst `conflict`. Dieselbe `eventId` sendet einmal.
   */
  quizObjection: request('interactions.quiz-objection', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      eventId: interactionEventIdSchema,
      taskId: localIdSchema,
      about: v.picklist(QUIZ_OBJECTION_TARGETS),
      comment: objectionTextSchema
    }),
    out: v.union([item, v.object({ ...refused.entries, path: v.exactOptional(v.string()) })])
  }),
  /**
   * Übernimmt die Runde nach der Vorschau (Ticket 16): schreibt nur gegen `fileVersion` der gezeigten Vorschau, sonst
   * `conflict` ohne zu schreiben. Steht der Abschnitt schon so da, schreibt es nichts (`written: false`). `target`
   * wie bei der Vorschau.
   */
  adopt: request('interactions.adopt', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      fileVersion: v.nullable(text(200)),
      target: v.exactOptional(linkTargetSchema)
    }),
    out: v.union([v.object({ written: v.boolean() }), refusedAt])
  }),
  /** Die gemerkten Fassungen einer Frage, die neueste zuerst (Ticket 17, Q34); liest nur. */
  versions: request('interactions.versions', {
    in: target,
    out: v.union([v.array(versionEntry), refused]),
    reads: true
  }),
  /** Der Unterschied einer früheren Fassung zur gezeigten als Zeilen-Diff (Ticket 17); liest nur. */
  compareVersion: request('interactions.compare-version', {
    in: v.object({ interactionId: interactionIdSchema, version: counterSchema }),
    out: v.union([v.object({ diff: diffView }), refused]),
    reads: true
  }),
  /**
   * Stellt eine frühere Fassung als neuen Stand her (Ticket 17, Q34). `expected` ist die Fassung, die der Rahmen
   * zeigte; eine neuere ist `conflict`. Eine beantwortete oder beendete Frage ist `closed`, eine Custom-Seite
   * `unsupported`.
   */
  restoreVersion: request('interactions.restore-version', {
    in: v.object({ interactionId: interactionIdSchema, version: counterSchema, expected: counterSchema }),
    out: v.union([v.object({ version: counterSchema }), refused])
  }),
  /**
   * Übernimmt einen Vorschlag zum C4-Modell als neue Fassung (Ticket 51). `expected` ist die Fassung, gegen die der
   * Vorschlag gilt; eine neuere ist `conflict` und ändert nichts. Nur der Kurztyp `architecture`, sonst `unsupported`.
   */
  reviseModel: request('interactions.revise-model', {
    in: v.object({ interactionId: interactionIdSchema, model: c4ModelSchema, expected: counterSchema }),
    out: v.union([
      v.object({ version: counterSchema }),
      v.object({ ...refused.entries, path: v.exactOptional(v.string()) })
    ])
  }),
  /**
   * Eine Markierung mit Kommentar (Ticket 18) für die gezeigte Fassung: ergibt das Ereignis `feedback` mit dem Ort als
   * Anker. Ein Ort, den die Fassung nicht hat, oder eine Stelle auf einem Baustein ist `invalid_input`. Dieselbe
   * `eventId` sendet einmal.
   */
  annotate: request('interactions.annotate', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      eventId: interactionEventIdSchema,
      anchor: annotationAnchorSchema,
      comment: v.pipe(v.string(), v.minLength(1), v.maxLength(OWN_ANSWER_MAX), v.regex(/\S/))
    }),
    out: v.union([item, refused])
  }),
  /**
   * Die Felder der gezeigten Fassung, die der Agent live über get_state liest (Ticket 18); eine leere Liste beendet die
   * Übertragung sofort. Ein Feld, das die Frage nicht freigeben kann, ist `invalid_input`, ein Quiz `unsupported`.
   */
  live: request('interactions.live', {
    in: v.object({
      interactionId: interactionIdSchema,
      version: counterSchema,
      fields: v.pipe(v.array(localIdSchema), v.maxLength(200))
    }),
    out: v.union([item, refused])
  }),
  /**
   * Friert die Custom-Seite dieses Fensters zum Markieren ein (Ticket 18): ihr Bild und die Größe des sichtbaren
   * Ausschnitts; die Seite ist danach verborgen und bekommt keine Eingabe, bis `thawGuest` sie wieder zeigt.
   */
  freezeGuest: request('interactions.freeze-guest', {
    in: target,
    out: v.union([
      v.object({
        jpeg: bytes,
        viewport: v.object({ width: v.pipe(v.number(), v.minValue(0)), height: v.pipe(v.number(), v.minValue(0)) })
      }),
      refused
    ]),
    reads: true
  }),
  thawGuest: message('interactions.thaw-guest', { in: target, reads: true })
}
