/**
 * Der Zugriff der Agenten-API im Fenster (agenten-zugriff/17, Clickdummy 04): die leise Anfrage, das Wort in der
 * Statusleiste, die Liste mit „Beenden“ und der Abschnitt *Zugriff* der Gruppe „MCP-Server“.
 */
export const agentAccess = {
  /** Die Stufen (GLOSSARY: Zugriff). */
  levels: { view: 'Ansicht', see: 'Sehen', control: 'Steuern' },
  /** Was ein Aufrufer gerade tut, als Wort in Statusleiste und Liste. */
  doing: {
    view: (name: string) => `${name} liest mit`,
    see: (name: string) => `${name} sieht mit`,
    control: (name: string) => `${name} steuert`
  },
  /** Mehr Zugriffe, als die Statusleiste nennt. */
  more: (count: number) => `+${count}`,
  /** Offene Anfragen in der Statusleiste. */
  asking: (name: string) => `${name} fragt an`,
  askingMany: (count: number) => `${count} Anfragen`,
  request: {
    title: 'Zugriff erteilen',
    caller: 'Aufrufer',
    folder: 'Ordner',
    requested: 'Angefragt',
    level: 'Stufe',
    term: 'Frist',
    grant: 'Erteilen',
    decline: 'Ablehnen',
    ofCount: (index: number, count: number) => `${index} von ${count}`
  },
  /** Der Vorschlag einer Aktion, wenn der Nutzer gerade arbeitet (agenten-zugriff/10, E5). */
  suggestion: {
    wants: (name: string, target: string) => `${name} möchte öffnen: ${target}`,
    ticket: 'Ticket',
    open: 'Öffnen',
    dismiss: 'Verwerfen'
  },
  terms: { '15m': '15 Min.', '1h': '1 Std.', app: 'Bis zum Beenden' },
  /** Restzeit eines Zugriffs. */
  left: (minutes: number) => (minutes >= 60 ? `noch ${Math.round(minutes / 60)} Std.` : `noch ${minutes} Min.`),
  untilQuit: 'bis zum Beenden',
  preGranted: 'vorab erteilt',
  list: {
    title: 'Zugriff',
    end: 'Beenden',
    endAll: 'Alle beenden',
    none: 'Kein Zugriff',
    settings: 'Einstellungen'
  },
  settings: {
    section: 'Zugriff',
    active: 'Aktiv',
    pregrant: 'Vorab erteilt',
    agents: 'Minimap-Agenten',
    clients: 'Clients',
    off: 'Aus',
    none: 'Keine Agenten oder Clients'
  }
}
