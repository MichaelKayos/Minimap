/**
 * Die neuen Texte des Zugriffs (agenten-zugriff/04), de und en. Beim Bau (Ticket 17) ziehen sie in den Katalog
 * (`src/shared/i18n/<sprache>/agent-access.ts`, Schlüssel `agentAccess`).
 */
import { useClickdummy } from '@clickdummy/kit'
import type { Level, Term } from './zugriff'

const de = {
  /** Die Stufen (GLOSSARY: Zugriff). */
  levels: { view: 'Ansicht', see: 'Sehen', control: 'Steuern' } satisfies Record<Level, string>,
  /** Was ein Aufrufer gerade tut, als Wort in Statusleiste und Liste. */
  doing: {
    view: (name: string) => `${name} liest mit`,
    see: (name: string) => `${name} sieht mit`,
    control: (name: string) => `${name} steuert`
  } satisfies Record<Level, (name: string) => string>,
  /** Mehr Zugriffe, als die Statusleiste nennt. */
  more: (count: number) => `+${count}`,
  /** Offene Anfragen in der Statusleiste. */
  asking: (name: string) => `${name} fragt an`,
  askingMany: (count: number) => `${count} Anfragen`,
  request: {
    title: 'Zugriff erteilen',
    caller: 'Aufrufer',
    folder: 'Ordner',
    connected: 'Verbunden',
    level: 'Stufe',
    term: 'Frist',
    grant: 'Erteilen',
    decline: 'Ablehnen',
    ofCount: (index: number, count: number) => `${index} von ${count}`
  },
  terms: { '15m': '15 Min.', '1h': '1 Std.', app: 'Bis zum Beenden' } satisfies Record<Term, string>,
  /** Restzeit eines Zugriffs. */
  left: (minutes: number) => (minutes >= 60 ? `noch ${Math.round(minutes / 60)} Std.` : `noch ${minutes} Min.`),
  untilQuit: 'bis zum Beenden',
  list: {
    title: 'Zugriff',
    end: 'Beenden',
    endAll: 'Alle beenden',
    none: 'Kein Zugriff',
    settings: 'Einstellungen'
  },
  /** Abschnitt in der Gruppe „MCP-Server“ der Einstellungen. */
  settings: {
    section: 'Zugriff',
    active: 'Aktiv',
    pregrant: 'Vorab erteilt',
    agents: 'Minimap-Agenten',
    clients: 'Clients',
    off: 'Aus'
  },
  suggestion: {
    wants: (name: string, target: string) => `${name} möchte öffnen: ${target}`,
    open: 'Öffnen',
    dismiss: 'Verwerfen'
  }
}

const en: typeof de = {
  levels: { view: 'View', see: 'See', control: 'Control' },
  doing: {
    view: (name) => `${name} is reading`,
    see: (name) => `${name} is watching`,
    control: (name) => `${name} is in control`
  },
  more: (count) => `+${count}`,
  asking: (name) => `${name} is asking`,
  askingMany: (count) => `${count} requests`,
  request: {
    title: 'Grant access',
    caller: 'Caller',
    folder: 'Folder',
    connected: 'Connected',
    level: 'Level',
    term: 'For',
    grant: 'Grant',
    decline: 'Decline',
    ofCount: (index, count) => `${index} of ${count}`
  },
  terms: { '15m': '15 min', '1h': '1 hour', app: 'Until quit' },
  left: (minutes) => (minutes >= 60 ? `${Math.round(minutes / 60)} h left` : `${minutes} min left`),
  untilQuit: 'until quit',
  list: {
    title: 'Access',
    end: 'End',
    endAll: 'End all',
    none: 'No access',
    settings: 'Settings'
  },
  settings: {
    section: 'Access',
    active: 'Active',
    pregrant: 'Granted in advance',
    agents: 'Minimap agents',
    clients: 'Clients',
    off: 'Off'
  },
  suggestion: {
    wants: (name, target) => `${name} wants to open: ${target}`,
    open: 'Open',
    dismiss: 'Dismiss'
  }
}

export type AccessTexts = typeof de

export function accessTexts(): AccessTexts {
  return useClickdummy().language === 'en' ? en : de
}
