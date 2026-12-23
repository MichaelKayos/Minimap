/**
 * Das Verzeichnis der Kurztypen (agent-driven-interactions/42): je Typ eine
 * Datei in diesem Ordner und eine Zeile in `QUICK_TYPES`. Nur ein Typ mit
 * Eintrag hier wird normalisiert, geprüft und in get_capabilities genannt;
 * jeder andere `content.type` ist für den Controller `unsupported`.
 *
 * Ablauf „neuen Kurztyp registrieren“ (43–45, 47, 53–58):
 * 1. Datei `<typ>.ts` neben `choice.ts` anlegen und einen `QuickType` exportieren:
 *    Inhaltsform als `v.strictObject` mit `type: v.literal('<typ>')`, fachliche
 *    Regeln (`rules`, Pfad ab `/content`, Regel aus `INPUT_RULES`), Titel aus
 *    dem Inhalt, Antwortprüfung (`checkAnswer`) und Nutzlast zur Auswahl (`answer`).
 * 2. Eine Zeile unten in `QUICK_TYPES` ergänzen, in der Reihenfolge der Auswahlhilfe.
 * 3. Beispiel und Negativfälle unter `fixtures/agent-driven-interactions/quick/`
 *    ablegen und im Test des Typs gegen `readCreateRequest` prüfen.
 * 4. Den Baustein im App-Rahmen (Q89, Ticket 11) anschließen: `frame` im Typ (Frage,
 *    Optionen, Antwortfeld), eine Komponente unter `components/interactions/` und ihre
 *    Zeile in `QuickBlock.vue`; ohne sie schlägt die Typprüfung fehl.
 * Der Compose-Grundbaum (`compose.ts`, Baum in `compose-tree.ts`) steht mit im Verzeichnis: Seine Antwort ist
 * ein Wert je Blatt-ID (`LocalDraft.values`), kein Kurztyp; neue Blätter gehören in `compose-tree.ts`.
 * Zweck und Modus folgen aus `purposes.ts`; ein eigener Zweck gehört dort hin.
 * Nichts sonst ändern: Werkzeugliste, Fähigkeiten und der Rahmen lesen dieses Verzeichnis.
 */
import { accessType } from './access'
import { adrType } from './adr'
import { apiType } from './api'
import { architectureType } from './architecture'
import { batchType } from './batch'
import { budgetType } from './budget'
import { bugType } from './bug'
import { choiceType } from './choice'
import { componentType } from './component'
import { composeType } from './compose'
import { databaseType } from './database'
import { grillingType } from './grilling'
import { failureType } from './failure'
import { handoffType } from './handoff'
import { impactType } from './impact'
import { matrixType } from './matrix'
import { reportType } from './report'
import { scopeType } from './scope'
import { styleType } from './style'
import type { AnyQuickType } from './quick-type'
import { quizType } from './quiz'
import { sourcesType } from './sources'

const QUICK_TYPES = {
  choice: choiceType,
  // Kein Kurztyp, sondern der Compose-Grundbaum (Stufe `compose`, Ticket 11); derselbe Weg durch Vertrag und Rahmen.
  compose: composeType,
  // Tagesplanung und Auftragsrahmen (Ticket 43): im Rahmen ein Compose-Baum aus Plan, Slider und Text.
  budget: budgetType,
  scope: scopeType,
  // Quellen, Fehler und Übergabe (Ticket 45): im Rahmen ein flacher Baum der Antwortfelder (`field-type.ts`).
  sources: sourcesType,
  // Entscheidungsmatrix und Sammelreview (Ticket 44): im Rahmen ein Compose-Baum aus eigenen Blättern.
  matrix: matrixType,
  batch: batchType,
  bug: bugType,
  handoff: handoffType,
  // Stilauswahl (Ticket 47): Richtungen an denselben Beispieldaten, Entwurf als Ganzes in `values`.
  style: styleType,
  // C4-Architektur betrachten (Ticket 50): informativ, ohne Antwort; das Modell aus Ticket 49.
  architecture: architectureType,
  // Lernmodus und Selbsttest (Ticket 28): informativ, lokal ausgewertet, ohne Antwort an den Agenten.
  quiz: quizType,
  // API-Vergleich (Ticket 54): im Rahmen ein Compose-Baum aus dem Vergleich mit Migrationsweg und einem Hinweis.
  api: apiType,
  // Fragerunde mit Empfehlungen (Ticket 15): geführte Ansicht und Übersicht auf demselben Entwurf (`grilling-round.ts`).
  grilling: grillingType,
  // Bericht (Ticket 30): Befunde mit Beleg oder Lücke, nur informativ, ohne Antwort.
  report: reportType,
  // Datenmodell und Migrationsvorschlag (Ticket 55): im Rahmen ein Compose-Baum aus Spalte, Datentyp und Pflicht.
  database: databaseType,
  // Ausfallstrategien (Ticket 56): im Rahmen ein Compose-Baum aus Strategie mit Zeitachse, Wiederholungen und Pause.
  failure: failureType,
  // Änderungsfolgen (Ticket 58): Abhängigkeitsmodell, Ausgangspunkt und erreichbare Prüfbereiche.
  impact: impactType,
  // Rechtevorschläge pro Rolle (Ticket 57): im Rahmen ein Compose-Baum aus der Matrix und der Begründung.
  access: accessType,
  // Architekturentscheidung (Ticket 53): Einzelwahl mit Nachteil, Begründung und Wiedervorlage, Modellstand im Rahmen.
  adr: adrType,
  // Eigene Komponente (Ticket 60): eine Definition aus define_component, als flacher Compose-Baum ohne Zusatzcode.
  component: componentType
} as const satisfies Readonly<Record<string, AnyQuickType>>

/** Der Name eines registrierten Kurztyps, etwa für den Baustein im App-Rahmen (Ticket 11). */
export type QuickTypeName = keyof typeof QUICK_TYPES

/** Die registrierten Kurztypen in fester Reihenfolge. */
export const QUICK_TYPE_NAMES: readonly QuickTypeName[] = Object.values(QUICK_TYPES).map((quick) => quick.type)

/** Der Kurztyp zu `content.type`; `undefined`, wenn keiner registriert ist. */
export function quickTypeOf(type: string): AnyQuickType | undefined {
  return Object.values<AnyQuickType>(QUICK_TYPES).find((quick) => quick.type === type)
}
