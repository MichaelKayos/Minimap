/** Die Seite „Systemmonitor“ (systemmonitor/01): Prozesse mit CPU, Speicher und Art als Wort, nur zum Ansehen. */
export const systemMonitor = {
  /** Der Eintrag im Menü „Diagnose“ (erweiterungen/04: im eigenen Katalog). */
  menu: 'Systemmonitor',
  title: 'Systemmonitor',
  intro:
    'Die Prozesse von Minimap und seinen Terminals, alle 2 s neu, solange diese Seite sichtbar ist. Nur zum Ansehen.',
  caption: 'Prozesse von Minimap',
  /** Der Name der Fläche, die mit den Pfeiltasten rollt. */
  region: 'Tabelle der Prozesse',
  waiting: 'Messe …',
  columns: {
    process: 'Prozess',
    kind: 'Art',
    pid: 'PID',
    cpu: 'CPU',
    memory: 'Speicher',
    history: 'Verlauf 60 s'
  },
  kinds: {
    main: 'Hauptprozess',
    window: 'Fenster',
    gpu: 'GPU',
    helper: 'Hilfsprozess',
    worker: 'Worker'
  },
  /** Die Terminals je Ordner (systemmonitor/02). */
  terminals: {
    title: 'Terminals',
    caption: 'Prozesse in den Terminals von Minimap, je Ordner',
    none: 'Kein Terminal offen.',
    /** Das Fenster des Terminals zeigt keine Umgebung. */
    noFolder: 'Ohne Ordner',
    /** Die Prozesse ließen sich nicht feststellen. */
    unknown: 'Prozesse nicht verfügbar',
    /** Im Terminal läuft nichts außer ihm selbst. */
    empty: 'Kein Prozess darin',
    /** Ein Wert, den das System nicht nennt, etwa unter Windows. */
    unavailable: 'nicht verfügbar',
    show: 'Zeigen',
    /** Der Name des Knopfs für Screenreader. */
    showLabel: (name: string) => `${name} zeigen`
  },
  terminalKinds: {
    shell: 'Shell',
    attach: 'Agent angehängt',
    direct: 'Agent direkt',
    start: 'Start-Terminal'
  },
  /**
   * Die Zeile „Claude Code“ (systemmonitor/03): nicht von Minimap, nur eine
   * Schätzung, nie je Session.
   */
  claudeCode: {
    title: 'Nicht von Minimap',
    caption: 'Prozesse außerhalb von Minimap, geschätzt',
    name: 'Claude Code (Hintergrunddienst)',
    kind: 'nicht von Minimap',
    /** Ein Wert als Schätzung; er ist schon formatiert. */
    estimate: (value: string) => `etwa ${value}`,
    /** Woraus die Schätzung stammt. */
    basis: (count: number) =>
      count === 1
        ? 'Geschätzt aus 1 Prozess namens claude außerhalb von Minimap.'
        : `Geschätzt aus ${count} Prozessen namens claude außerhalb von Minimap.`,
    none: 'nicht gefunden',
    /** Minimap kann die Prozesse des Systems nicht lesen, etwa unter Windows. */
    unavailable: 'nicht verfügbar'
  },
  /** Die Summe oben; die Werte sind schon formatiert. */
  total: (cpu: string, memory: string) => `Zusammen: ${cpu} CPU, ${memory} Speicher`,
  /** Was ein Screenreader statt der Linie hört. */
  history: (peak: string) => `CPU in den letzten 60 s, höchstens ${peak}`
}

export type SystemMonitorMessages = typeof systemMonitor
