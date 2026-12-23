/** Texte: siehe ../index.ts. Abschnitt `setup`: „Projekt einrichten …“ (setup-onboarding/01). */
import type { SetupAction, SetupFailure, SetupRootProblem } from '../../setup/model'

const failures: Record<Exclude<SetupFailure, 'error'>, string> = {
  outside: 'Der Pfad führt über einen Verweis aus dem Ordner hinaus.',
  changed: 'Die Datei hat sich inzwischen geändert.',
  exists: 'Die Datei ist inzwischen entstanden.'
}

const rootProblems: Record<SetupRootProblem, string> = {
  invalid: 'Der Pfad ist ungültig. Erlaubt ist ein relativer Pfad im Ordner, etwa .scratch oder docs/tickets.',
  outside: 'Der Pfad führt aus dem Ordner hinaus.',
  unsupported: 'Der Pfad enthält einen Namen, den Windows nicht erlaubt.',
  'not-folder': 'Der Pfad ist eine Datei, kein Ordner.',
  unreadable: 'Der Ordner lässt sich nicht lesen.'
}

const actions: Record<SetupAction, string> = {
  create: 'wird angelegt',
  section: 'bekommt den Minimap-Abschnitt',
  skip: 'ist da, bleibt unverändert',
  done: 'schon angelegt (früherer Versuch)'
}

const entries = (count: number): string => (count === 1 ? '1 Eintrag' : `${count} Einträge`)

export const setup = {
  hint: {
    text: 'Dieser Ordner ist nicht für Agenten eingerichtet.',
    action: 'Projekt einrichten …',
    dismiss: 'Hinweis für diesen Ordner ausblenden'
  },
  dialog: {
    title: 'Projekt einrichten',
    intro: (name: string) =>
      `Minimap legt in ${name} die Dateien an, die Agenten für die Arbeit brauchen. Was schon da ist, bleibt unverändert.`,
    root: 'Ticket-Ordner',
    rootHint: 'Relativer Pfad im Ordner, etwa .scratch. Fehlt er, wird er angelegt.',
    rootLocked: 'Festgelegt in .minimap/workflow.json.',
    rootProblem: (problem: SetupRootProblem) => rootProblems[problem],
    language: 'Sprache der Dateien',
    languageHint: 'Gilt für alles, was angelegt wird. Die Sprache der App bleibt.',
    files: 'Was geschieht',
    // Die Liste nach Zweck (Gestaltung nach setup-onboarding/02): je Gruppe ein Name und wozu sie dient.
    groups: {
      agents: {
        title: 'Anweisungen für Agenten',
        hint: 'Wie Agenten hier arbeiten: Tickets, Status-Wörter, Begriffe und Entscheidungen.'
      },
      tickets: { title: 'Tickets', hint: 'Der Ordner, den das Board liest; ist er leer, dazu ein erstes Feature.' },
      board: {
        title: 'Board und Vorlagen',
        hint: 'Spalten, Zuordnung der Status und Startvorlagen für Sessions, im Repository geteilt.'
      }
    },
    groupCount: (created: number, extended: number) =>
      [created ? `${created} neu` : '', extended ? `${extended} ergänzt` : ''].filter(Boolean).join(' · '),
    templates: (count: number) => (count === 1 ? '1 Startvorlage für Sessions' : `${count} Startvorlagen für Sessions`),
    unchanged: (count: number) => `${entries(count)} schon da, ohne Änderung`,
    action: (action: SetupAction) => actions[action],
    checking: 'Wird geprüft …',
    configured: 'Dieser Ordner ist schon eingerichtet: Es gibt .minimap/setup.json.',
    newer:
      'Dieser Ordner wurde mit einer neueren Version von Minimap eingerichtet. Minimap lässt .minimap/setup.json unverändert.',
    submit: 'Einrichten',
    submitAndStart: 'Einrichten und Session starten',
    ticketsSkill: 'Skill minimap-tickets für Agenten anlegen',
    skillPresent: 'schon da',
    skillAgent: { claude: 'Claude Code', agents: 'Codex · Gemini · weitere' },
    later: 'Später über „Datei“ → „Projekt einrichten …“ oder den Hinweis oben.',
    running: 'Wird eingerichtet …',
    cancel: 'Abbrechen',
    close: 'Schließen',
    done: (count: number) => `Eingerichtet. Angelegt oder ergänzt: ${entries(count)}.`,
    failed: (path: string, reason: SetupFailure, message?: string) =>
      `Die Einrichtung ist ${path ? `bei ${path} ` : ''}gescheitert: ${reason === 'error' ? (message ?? 'unbekannter Fehler') : failures[reason]}`,
    createdBefore: 'Bis dahin angelegt:',
    nothingCreated: 'Es wurde nichts angelegt.',
    retry: 'Ein neuer Versuch setzt fort, ohne etwas zu überschreiben.',
    loadFailed: 'Der Ordner ließ sich nicht prüfen.',
    startSession: 'Danach eine Einrichtungs-Session starten',
    startSessionHint:
      'Claude fragt dich nach Ziel, Befehlen und Begriffen des Projekts, füllt die angelegten Dateien damit aus und prüft, ob alles zum Board passt.',
    sessionName: 'Einrichtung',
    sessionFailed: (message: string) =>
      `Der Ordner ist eingerichtet, aber die Einrichtungs-Session ließ sich nicht starten: ${message}`
  }
}
