/**
 * Ein Kurztyp des MCP-Kurzformats (agent-driven-interactions/42, specs/mcp/README.md):
 * was Minimap zu einem `content.type` wissen muss, damit ein Agent nur
 * `requestKey` und `content` senden kann. Rein, ohne Uhr, ohne Sprache: Der
 * lokalisierte Komponentenname kommt erst in der Oberfläche dazu, nie in den
 * gespeicherten Inhalt, denn der Inhalt gehört zum Fingerabdruck des requestKey.
 *
 * Darstellung (Q89): Ein Kurztyp rendert als typisierter Vue-Baustein im
 * App-Rahmen, nicht im Gast. Der Baustein liefert seine Auswahl als `selection`;
 * `answer` macht daraus die Nutzlast des Ereignisses `answer`.
 */
import type * as v from 'valibot'
import type { AnswerSchema } from '../answer-schema'
import type { C4Model } from '../c4/model'
import type { Refusal } from '../reasons'
import type { ComposeNode, ComposeValues } from './compose-tree'
import type { QuizFrame } from './quiz'
import type { GrillingFrame } from './grilling-steps'
import type { ReportFrame } from './report'
import type { AdrFrame } from './adr'
import type { StyleFrame } from './style'
import type { ComponentFrame } from './component'

export interface QuickType<T extends string = string, C extends { type: T } = { type: T }> {
  type: T
  /** Die Form des Inhalts; fremde Felder sind `invalid_input` mit `unknown_field`. */
  content: v.GenericSchema<unknown, C>
  /**
   * Was der Agent schickt, wenn der Host den Inhalt vor dem Speichern ergänzt (component, Ticket 60: die Definition
   * aus dem Katalog); `get_docs` zeigt dann diese Form statt `content`.
   */
  sent?: v.GenericSchema
  /** Fachliche Regeln nach der Form, etwa eindeutige IDs; Pfad ab `/content`, Regel aus `INPUT_RULES`. */
  rules(content: C): Refusal<'invalid_input'> | undefined
  /** Der Titel, wenn der Aufruf keinen nennt: aus dem Inhalt (question, subject, title), sonst keiner. */
  title(content: C): string | undefined
  /** Prüft eine Antwort ohne eigenes Nutzschema; Pfad relativ zu `base`. */
  checkAnswer(
    content: C,
    payload: Readonly<Record<string, unknown>>,
    base: string
  ): Refusal<'invalid_input'> | undefined
  /**
   * Ob der Baustein mit diesem eigenen Nutzschema jede seiner Antworten geben
   * kann (ausführlicher v1-Aufruf). Ohne die Prüfung gilt jedes Schema; `false`
   * ist `invalid_input` an `/schema`, sonst bliebe die Seite unbeantwortbar.
   */
  fitsSchema?(content: C, schema: AnswerSchema): boolean
  /**
   * Was der Baustein im App-Rahmen zeigt (Ticket 11): die Frage mit ihren
   * Optionen und einer Empfehlung, die keine Vorauswahl ist. `question.id` ist
   * das Feld, unter dem die Antwort die gewählte Option trägt (mit eigenem
   * Nutzschema dessen Feld). `undefined`, wenn das Schema keine Antwort erlaubt.
   */
  frame?(content: C, schema?: AnswerSchema): QuickFrame | undefined
  /**
   * Ob ein ganzer Entwurf in `values` zu diesem Inhalt passt (Ticket 47): für einen Baustein, dessen Auswahl
   * mehrere Felder auf einmal setzt (`style`). Ohne die Prüfung nimmt der Rahmen keinen ganzen Entwurf an.
   */
  fitsValues?(content: C, values: ComposeValues): boolean
  /**
   * Ein ganzer Entwurf für eine neue Fassung (Ticket 48), wenn er so nicht mehr passt: etwa auf eine andere Richtung
   * umgesetzt, wobei fixierte Werte bleiben. `undefined`, wenn nichts davon passt. Ohne gilt nur `fitsValues`.
   */
  carryValues?(content: C, values: ComposeValues): ComposeValues | undefined
  /**
   * Die Nutzlast zu einer Auswahl im Baustein, mit eigenem Nutzschema in dessen
   * Form; `undefined`, wenn die Auswahl nicht zum Inhalt oder Schema passt.
   */
  answer(content: C, selection: unknown, schema?: AnswerSchema): Record<string, unknown> | undefined
  /**
   * Die Werte je Blatt zu einer gesendeten Antwort, wenn die Nutzlast nicht schon die Werte selbst sind (Ticket 44:
   * matrix, batch); so zeigt die Vorschau nach dem Senden dieselben Wörter wie davor. `undefined` bei fremder Form.
   */
  valuesOf?(content: C, payload: Readonly<Record<string, unknown>>): ComposeValues | undefined
}

/** Eine Option im Baustein: ID, Beschriftung und eine Beschreibung, wenn der Inhalt eine hat. */
export interface QuickOption {
  id: string
  label: string
  description?: string
}

/** Die Frage eines Bausteins im App-Rahmen; `question.id` ist das Feld der Antwort. */
export interface QuickFrame {
  question: { id: string; text?: string; options: QuickOption[] }
  recommendedId?: string
  /** Der Baum eines Compose-Inhalts (Ticket 11); die Antwort ist dann ein Wert je Blatt-ID. */
  compose?: ComposeNode[]
  /** Thema und Richtungen einer Stilauswahl (Ticket 47); die Antwort ist dann der ganze Entwurf in `values`. */
  style?: StyleFrame
  /** Das C4-Modell des Kurztyps `architecture` (Ticket 50); der Baustein zeigt seine Sichten. */
  architecture?: C4Model
  /** Die Aufgaben eines Quiz ohne Lösung (Ticket 28); geübt wird lokal, eine Antwort gibt es nicht. */
  quiz?: QuizFrame
  /** Die Schritte einer Fragerunde (Ticket 15); ihr Entwurf ist die Runde (`LocalDraft.round`), die Antwort `answers`. */
  grilling?: GrillingFrame
  /** Befunde, Belege und Prüfungen eines Berichts (Ticket 30); er hat keine Antwort. */
  report?: ReportFrame
  /** Modellstand und Ziel der Übernahme einer Architekturentscheidung (Ticket 53); fehlt bei jedem anderen. */
  adr?: AdrFrame
  /** Komponente und Version einer eigenen Komponente (Ticket 60); die Antwort trägt sie mit `values`. */
  component?: ComponentFrame
}

/**
 * Ob der Entwurf eines Bausteins in `values` steht (Compose-Baum, Stilauswahl) statt als eine Option; eine
 * Fragerunde (Ticket 15) liest ihre gesendete Antwort ebenso als Werte je Schritt zurück.
 */
export const answersInValues = (frame: Pick<QuickFrame, 'compose' | 'style' | 'grilling'>): boolean =>
  frame.compose !== undefined || frame.style !== undefined || frame.grilling !== undefined

/** Ein Kurztyp ohne seine genaue Inhaltsform, wie das Verzeichnis ihn führt. */
export type AnyQuickType = QuickType<string, { type: string } & Record<string, unknown>>
