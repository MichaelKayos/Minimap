import { callRefusals } from './call-refusals'
import { personaMessages } from './studio-personas'
import { insight } from './studio-insight'
import { interviewMessages } from './studio-interview'

/**
 * Die Texte der Assistenten des Studios: Interviews, Personas, Ideen und Recherche-Pool (erweiterungen/30). Eigener
 * Schlüssel, damit sie mit ihrer Kern-Erweiterung (erweiterungen/31) ziehen können.
 */
export const studioAssistants = {
  /** Der Name der Kern-Erweiterung in der Liste der Erweiterungen (erweiterungen/31). */
  title: 'Assistenten des Studios',
  /** Rückfrage vor dem Beenden oder Abschalten (erweiterungen/31): Züge der Interviews und Ideen, die noch laufen. */
  closing: (count: number) =>
    count === 1 ? '1 Zug eines Assistenten wird abgebrochen.' : `${count} Züge der Assistenten werden abgebrochen.`,
  ...interviewMessages,
  insight,
  ideaConsent: {
    generate: 'Clickdummy erstellen?',
    both: 'Clickdummy und Recherche starten?',
    detail:
      'Der KI-Anbieter erhält die Idee und bei Änderungen den gewählten Entwurf mit Feedback. Er darf Projektdateien lesen. Pro Aufgabe startet eine eigene Sitzung. Es können Kosten entstehen. Minimap speichert Idee, Feedback und HTML unter .minimap/studio/ideas/ und öffnet die Seite im Studio.',
    allow: 'Einmal erlauben',
    cancel: 'Abbrechen'
  },
  ...personaMessages,
  pool: {
    missingPersona: 'Profil fehlt',
    entry: 'Research',
    heading: 'Research-Pool',
    back: 'Zurück',
    local: 'Notizen bleiben lokal auf diesem Gerät und gehören nur zu diesem Projektordner.',
    empty: 'Noch keine Notizen',
    add: 'Notiz anlegen',
    kind: 'Art',
    kinds: { interview: 'Interview', observation: 'Beobachtung' },
    source: 'Quelle oder Fallkürzel',
    text: 'Wortlaut',
    save: 'Speichern',
    cancel: 'Abbrechen',
    list: 'Zurück zur Liste',
    filter: 'Zuordnung',
    all: 'Alle Notizen',
    unassigned: 'Ohne Persona',
    count: (n: number) => (n === 1 ? '1 Notiz' : `${n} Notizen`),
    unassignedCount: (n: number) => `${n} ohne Persona`,
    identifier: 'Kennung',
    loading: 'Notizen werden geladen …',
    saving: 'Wird gespeichert …',
    retry: 'Erneut versuchen',
    readError: 'Lesen fehlgeschlagen',
    writeError: 'Speichern fehlgeschlagen',
    error: {
      corrupt: 'Die Sammlung ist beschädigt.',
      newer: 'Die Sammlung benötigt eine neuere Version von Minimap.',
      unavailable: 'Der Research-Pool ist nicht verfügbar.',
      failed: 'Bitte versuche es erneut.'
    }
  },
  ideas: {
    heading: 'Idee ausprobieren',
    close: 'Zurück zu Prototypen',
    idea: 'Deine Idee',
    placeholder: 'Was soll jemand ausprobieren können?',
    feedback: 'Was soll sich ändern?',
    next: 'Nächste Version erstellen',
    create: 'Clickdummy erstellen',
    fresh: 'Neue Idee',
    retry: 'Erneut versuchen',
    cancel: 'Abbrechen',
    running: 'Entwurf entsteht …',
    waiting: 'Warte auf Freigabe …',
    history: 'Verlauf',
    research: 'Parallel recherchieren',
    sources: 'KI-Analyse von Idee, README.md und PRODUCT.md',
    off: 'Recherche aus',
    add: 'Ins Feedback übernehmen',
    stop: 'Recherche abbrechen',
    status: {
      done: 'Recherche abgeschlossen',
      running: 'Recherche läuft',
      cancelled: 'Recherche abgebrochen',
      failed: 'Recherche fehlgeschlagen'
    },
    error: {
      auth: 'Anmeldung erforderlich',
      denied: 'Nicht freigegeben',
      cancelled: 'Abgebrochen',
      failed: 'Erstellung fehlgeschlagen',
      storage: 'Speichern fehlgeschlagen',
      busy: 'Ein Entwurf wird bereits erstellt',
      missing: 'Ausgangsversion fehlt',
      sensitive: 'Vertrauliche Angaben entfernen',
      invalid: 'Ungültiger Entwurf oder ungültige Eingabe',
      ...callRefusals,
      unavailable: 'Modell nicht verfügbar',
      'design-system-too-large': 'Designsystem zu groß',
      'design-system-invalid': 'Designsystem: Tokens ungültig'
    },
    prototype: (n: number, idea: string) => `v${n} · ${idea.replace(/\s+/gu, ' ')}`,
    version: (n: number) => `Version ${n}`,
    change: (from: number, to: number) => `v${from} → v${to}`,
    historyFailed: 'Verlauf nicht verfügbar'
  }
}

export type StudioAssistantsMessages = typeof studioAssistants
