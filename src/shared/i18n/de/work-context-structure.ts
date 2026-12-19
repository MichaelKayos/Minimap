/** Arbeitsstände (M15, Ticket 54): Vorlagen, Abschnitte, Rechte, Freigaben und Aufgaben. */
export const workContextStructure = {
  template: 'Vorlage',
  templates: {
    feature: 'Feature-Entwicklung',
    bugfix: 'Bugfix',
    architecture: 'Architekturentscheidung',
    research: 'Recherche',
    release: 'Release-Vorbereitung',
    free: 'Freies Vorhaben'
  },
  goal: 'Ziel und Beschreibung',
  /** Die Namen der elf Abschnittsarten; ein eigener Name ersetzt sie nur in der Darstellung. */
  kinds: {
    goal: 'Ziel und Beschreibung',
    requirements: 'Anforderungen',
    decisions: 'Entscheidungen und Begründungen',
    architecture: 'Architektur',
    'done-tasks': 'Erledigte Aufgaben',
    'open-tasks': 'Offene Aufgaben',
    blockers: 'Blocker und Risiken',
    discarded: 'Verworfene Ansätze',
    files: 'Relevante Dateien und Verknüpfungen',
    tests: 'Tests und Prüfergebnisse',
    'next-steps': 'Nächste Schritte'
  },
  views: { label: 'Ansicht', content: 'Inhalt', structure: 'Struktur', rights: 'Freigaben' },
  structure: {
    name: (section: string) => `Name · ${section}`,
    up: (section: string) => `${section} nach oben`,
    down: (section: string) => `${section} nach unten`,
    hide: 'Ausblenden',
    show: 'Einblenden',
    hidden: 'Ausgeblendet',
    shown: 'Sichtbar',
    own: 'Eigener Abschnitt',
    addSection: 'Abschnitt hinzufügen',
    newSection: 'Name des Abschnitts',
    add: 'Hinzufügen',
    addEntry: (section: string) => `Eintrag in ${section}`,
    noEntry: 'Noch kein Eintrag'
  },
  rights: {
    sections: 'Abschnitte',
    roles: { private: 'Privat', read: 'Nur lesen', suggest: 'Vorschlagen', edit: 'Bearbeiten' },
    role: (section: string) => `Agentenzugriff · ${section}`,
    confirm: 'Bestätigung',
    base: 'Grundkontext',
    export: 'Markdown',
    grants: 'Freigaben',
    sessions: 'Sessionfreigaben',
    durable: 'Dauerhaft lesen',
    none: 'Keine Freigabe',
    revoke: 'Widerrufen',
    revokeFor: (who: string) => `Freigabe für ${who} widerrufen`,
    last: 'Dauerhaft lesen erlauben',
    lastFor: (who: string) => `${who} dauerhaft lesen lassen`,
    states: { active: 'Aktiv', revoked: 'Widerrufen' },
    uses: { target: 'Schreibziel', source: 'Wissensquelle' },
    session: (session: string) => `Session ${session}`
  },
  tasks: {
    title: 'Aufgaben',
    none: 'Noch keine Aufgaben',
    progress: (done: number, total: number) => `${done} von ${total} erledigt`,
    add: 'Aufgabe anlegen',
    description: 'Beschreibung',
    priority: 'Priorität',
    noPriority: 'Keine',
    priorityName: (priority: number) => `P${priority}`,
    done: (task: string) => `Erledigt · ${task}`,
    blockers: (count: number) => (count === 1 ? '1 Blocker' : `${count} Blocker`),
    tests: (count: number) => (count === 1 ? '1 Prüfergebnis' : `${count} Prüfergebnisse`),
    cancel: 'Abbrechen'
  }
}
