/** Bearbeitung des C4-Modells im Baustein `architecture` (agent-driven-interactions/51): Vorschlag, Formulare, Gründe. */
import type { C4EditRule } from '../../interactions/c4/edit'
import type { C4Rule } from '../../interactions/c4/model'
import type { C4AdoptReason } from '../../interactions/c4/proposal'

export const interactionC4Editor = {
  edit: 'Bearbeiten',
  close: 'Bearbeitung schließen',
  editor: 'Modell bearbeiten',
  /** Der Stand des Vorschlags als Wort. */
  status: { draft: 'Entwurf', stale: 'Veraltet', unchanged: 'Unverändert' },
  against: (version: number) => `Gegen Fassung ${version}`,
  edits: (count: number) => (count === 1 ? '1 Änderung' : `${count} Änderungen`),
  affected: 'Betroffene Sichten',
  adopt: 'Übernehmen',
  discard: 'Verwerfen',
  rebase: 'Neu abgleichen',
  adopted: (version: number) => `Fassung ${version} übernommen`,
  tabs: {
    element: 'Element',
    relation: 'Beziehung',
    view: 'Sicht',
    derive: 'Ableiten',
    json: 'JSON',
    fresh: 'Neues Modell'
  },
  pick: 'Eintrag',
  newEntry: 'Neu',
  none: 'Ohne',
  id: 'ID',
  kind: 'Art',
  label: 'Name',
  description: 'Aufgabe',
  parent: 'Grenze',
  technology: 'Technik',
  ref: 'Instanz von',
  source: 'Beleg',
  from: 'Von',
  to: 'Nach',
  action: 'Aktion',
  protocol: 'Protokoll',
  title: 'Titel',
  viewKind: 'Sicht',
  scope: 'Geltungsbereich',
  environment: 'Umgebung',
  members: 'Elemente',
  steps: 'Verbindungen',
  addStep: 'Anfügen',
  stepUp: (step: number) => `Schritt ${step} nach oben`,
  stepDown: (step: number) => `Schritt ${step} nach unten`,
  removeStep: (step: number) => `Schritt ${step} entfernen`,
  apply: 'Anwenden',
  remove: 'Entfernen',
  derived: 'Ausschnitt',
  derivedOption: (title: string, count: number) => `${title} · ${count} Elemente`,
  derivedTitle: (kind: string, label: string) => `${kind} · ${label}`,
  noDerived: 'Keine ableitbare Sicht',
  createView: 'Sicht anlegen',
  json: 'Modell als JSON',
  importJson: 'Importieren',
  freshModel: 'Neues Modell beginnen',
  /** Die Texte eines neuen Modells: Person, System, Verbindung und Kontextsicht. */
  start: {
    title: 'Mein System',
    person: 'Nutzer',
    personTask: 'Verwendet das System.',
    system: 'Anwendung',
    systemTask: 'Erfüllt die Aufgabe.',
    action: 'verwendet',
    protocol: 'UI',
    view: 'Systemkontext'
  },
  /** Ein abgewiesener Schritt: Wort der Regel und Stelle. */
  refusal: (word: string, path: string) => (path ? `${word} · ${path}` : word),
  rules: {
    form: 'Ungültige Form',
    too_large: 'Zu groß',
    duplicate_id: 'Doppelte ID',
    unknown_parent: 'Unbekannte Grenze',
    wrong_level: 'Falsche Ebene',
    parent_cycle: 'Grenzen im Kreis',
    missing_technology: 'Technik fehlt',
    invalid_source: 'Ungültiger Beleg',
    instance_ref: 'Ungültige Instanz',
    unknown_endpoint: 'Unbekanntes Ende',
    wrong_scope: 'Falscher Geltungsbereich',
    missing_environment: 'Umgebung fehlt',
    duplicate_member: 'Element doppelt',
    unknown_member: 'Unbekanntes Element',
    member_kind: 'Art passt nicht zur Sicht',
    outside_boundary: 'Außerhalb der Grenze',
    outside_environment: 'Außerhalb der Umgebung',
    missing_focus: 'Zentrales Element fehlt',
    empty_flow: 'Ablauf ohne Schritt',
    unknown_relation: 'Unbekannte Beziehung',
    hidden_link_end: 'Ende nicht sichtbar',
    repeated_link: 'Beziehung doppelt',
    referenced: 'Noch verwendet',
    unknown_target: 'Unbekannte ID',
    unknown_step: 'Unbekannter Schritt'
  } satisfies Record<C4Rule | C4EditRule, string>,
  /** Gründe der Übernahme im Hauptprozess. */
  reasons: {
    conflict: 'Veraltet',
    closed: 'Beendet',
    expired: 'Abgelaufen',
    unsupported: 'Nicht möglich',
    invalid_input: 'Ungültig',
    other: 'Fehlgeschlagen'
  } satisfies Record<C4AdoptReason, string>
}

export type InteractionC4EditorMessages = typeof interactionC4Editor
