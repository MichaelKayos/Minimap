import { graphTexts } from './graph'
export const pages = ['funktion', 'ecs', 'graph', 'nachweise'] as const
export type StudioPage = (typeof pages)[number]
export function studioTexts(language: string) {
  const label = (de: string, en: string) => (language === 'en' ? en : de)
  return {
    graph: graphTexts(language),
    systems: label('Idee entwickeln', 'Develop idea'),
    workflowTitle: label('Workflows', 'Workflows'),
    workflowSummary: label('10 Bereiche · 56 Tickets · BPMN-Canvas', '10 areas · 56 tickets · BPMN canvas'),
    open: label('Im Studio öffnen', 'Open in Studio'),
    title: label('Markierungen wiederfinden', 'Recover annotations'),
    summary: label('3 Funktionen · 1 Sichtprüfung offen', '3 functions · 1 visual check pending'),
    map: label('Projektkarte', 'Project map'),
    functions: label('Funktionen', 'Functions'),
    views: {
      funktion: label('Verhalten', 'Behavior'),
      ecs: label('Aufbau', 'Structure'),
      graph: label('Regelgraph', 'Rule graph'),
      nachweise: label('Prüfnachweise', 'Evidence')
    },
    actions: [
      label('Kandidaten bewerten', 'Score candidates'),
      label('Ziel zuordnen', 'Match target'),
      label('Marker anzeigen', 'Display marker')
    ],
    cases: {
      unique: label('Eindeutiger Treffer', 'Clear match'),
      similar: label('Ähnliche Treffer', 'Similar scores'),
      confirmed: label('Bestätigtes Ziel', 'Confirmed target'),
      collision: label('Doppelte Zuordnung', 'Duplicate match'),
      hidden: label('Verborgenes Ziel', 'Hidden target')
    },
    reason: {
      confirmed: label(
        'Die bestätigte Zuordnung gilt weiter. Genau ein Element hat denselben Abdruck.',
        'Exactly one element still matches the confirmed fingerprint.'
      ),
      collision: label(
        'Zwei Ziele derselben Rückmeldung treffen dasselbe Element. Beide werden mehrdeutig.',
        'Two targets in one note match the same element. Both become ambiguous.'
      ),
      hidden: label(
        'Das Ziel wurde gefunden. Ohne sichtbare Fläche erhält es keinen Marker.',
        'The target was found. Without a visible area it gets no marker.'
      )
    },
    words: {
      attached: label('Zugeordnet', 'Matched'),
      hidden: label('Verborgen', 'Hidden'),
      suggested: label('Vorschlag', 'Suggested'),
      ambiguous: label('Mehrdeutig', 'Ambiguous'),
      missing: label('Ziel fehlt', 'Missing'),
      unsupported: label('Nicht unterstützt', 'Unsupported')
    },
    example: label('Beispielfall', 'Example'),
    next: label('Zweiter Treffer', 'Runner-up'),
    gap: label('Abstand', 'Gap'),
    threshold: label('Mindestabstand', 'Minimum gap'),
    visible: label('Marker sichtbar', 'Marker visible'),
    absent: label('Kein Marker', 'No marker'),
    draft: label('Modellvorschlag', 'Proposed model'),
    entity: label('Objekt', 'Object'),
    component: label('Eigenschaften', 'Properties'),
    system: label('Aktion', 'Action'),
    entities: [label('Seitenziel', 'Page target'), label('Rückmeldung', 'Note'), label('Markierung', 'Annotation')],
    fields: [
      label('Rolle, Name und Schlüssel', 'Role, name and key'),
      label('Treffer und Zuordnungsstatus', 'Matches and status'),
      label('Sichtbarkeit und Position', 'Visibility and position')
    ],
    descriptions: [
      label(
        'Elemente derselben Art und Träger des Schlüssels werden bewertet. Die fünf besten bleiben in der Auswahl.',
        'Score elements of the same kind and key holders. Keep the best five.'
      ),
      label(
        'Ein gültiger Schlüssel, mindestens 90 Punkte und 30 Punkte Vorsprung erlauben die automatische Zuordnung. Bestätigte Ziele und doppelte Treffer werden gesondert geprüft.',
        'A valid key, 90 points and a lead of 30 allow automatic matching. Confirmed and duplicate matches have separate checks.'
      ),
      label(
        'Pro Rückmeldung erscheint höchstens ein Marker am ersten sichtbaren, automatisch zugeordneten Ziel.',
        'Each note has at most one marker on its first visible, matched target.'
      )
    ],
    evidence: label('Letzter lokaler Testlauf', 'Last local test run'),
    check: label('Bestanden', 'Passed'),
    pending: label('Offen', 'Pending'),
    manual: label(
      'Position nach Neuladen im laufenden Studio prüfen',
      'Check the marker position after reloading in Studio'
    ),
    source: label('Quellcode', 'Source'),
    test: label('Test öffnen', 'Open test'),
    result: label('Ergebnis', 'Result'),
    input: label('Eingang', 'Input'),
    output: label('Ausgang', 'Output'),
    testCase: label('Test zum Beispielfall', 'Example test'),
    ticket: label('Ticket 19', 'Ticket 19'),
    samples: label('Beispieldaten', 'Sample data'),
    fixture: label('Bewertung vorgegeben', 'Preset scores'),
    proofs: [
      label(
        'Ein unverändertes Element mit eindeutigem Schlüssel erreicht 100 Punkte.',
        'An unchanged element with a unique key scores 100.'
      ),
      label(
        'Zwei Ziele einer Rückmeldung am selben Element werden beide mehrdeutig.',
        'Two targets in one note matching the same element are both ambiguous.'
      ),
      label(
        'Nur das erste automatisch gefundene, sichtbare Ziel erhält einen Marker.',
        'Only the first visible automatic match gets a marker.'
      )
    ],
    identities: [
      label(
        'Der Schlüssel identifiziert ein Ziel innerhalb der Seite. Das Beispiel verwendet die Route /kunden.',
        'The key identifies a target on the page. The example uses /kunden.'
      ),
      label(
        'Eine Rückmeldung kann mehrere Ziele haben. Die Gruppenprüfung gilt innerhalb einer Rückmeldung.',
        'A note may have multiple targets. Duplicate matches are checked within one note.'
      ),
      label(
        'Die Position wird für das aktuelle Dokument neu ermittelt. Beim Neuladen bleibt die Rückmeldung erhalten.',
        'The position is recalculated for this document. The note survives a reload.'
      )
    ]
  }
}
export type StudioTexts = ReturnType<typeof studioTexts>
