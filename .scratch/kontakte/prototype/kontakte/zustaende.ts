/**
 * Zustände und Randfälle des Clickdummys kontakte/01. Ein Zustand sagt, welche Seite vorn liegt (Inbox mit Reiter
 * Kontakte, Chat, Einstellungen), welches Profil gilt, ob es eine Zuordnung zum Ich-Kontakt gibt und welcher Dialog
 * offen ist. Die Kontakte wählen Randfall und `#last` (`contactsFor`).
 */
import type { EdgeCase } from '@clickdummy/kit'
import { contacts, loadContacts, longNames, myProfile, newcomer, SELF } from './daten'
import type { ContactEntry, MyProfile } from './kontakte'

export const states: Record<string, string> = {
  liste: 'Inbox › Kontakte',
  suche: 'Kontakte: Suche „rev“',
  'karte-person': 'Karte: Person mit Agent',
  'karte-agent': 'Karte: Agent',
  'karte-fehlerhaft': 'Karte: fehlerhafte Datei',
  anlegen: 'Kontakt anlegen',
  bearbeiten: 'Kontakt bearbeiten',
  loeschen: 'Kontakt löschen',
  profil: 'Einstellungen › Mein Profil, verknüpft',
  'profil-neu': 'Mein Profil ohne Kontakt',
  vorschau: 'Vorschau vor dem Anlegen',
  'das-bin-ich': 'Passender Kontakt: Das bin ich',
  abweichung: 'Profil weicht vom Kontakt ab',
  'abweichung-vorschau': 'Vorschau vor dem Aktualisieren',
  chat: 'Inbox: Chat mit Ich-Kontakt',
  'chat-karte': 'Chat: Karte aus Erwähnung',
  'chat-beantwortet': 'Chat: Mara hat geantwortet'
}

/** Der Zustand, in dem Mara im Chat geantwortet hat; ihre Zustellung ist nicht mehr offen. */
export const ANSWERED = 'chat-beantwortet'

/** Was ein Zustand zeigt. */
export interface Scene {
  page: 'contacts' | 'chat' | 'settings'
  profile: MyProfile
  /** Die Zuordnung dieses Rechners zum Ich-Kontakt. */
  self: string | null
  query?: string
  card?: string
  edit?: string | 'new'
  remove?: string
  preview?: 'create' | 'update'
}

const linked = { profile: myProfile, self: SELF }
const changed: MyProfile = { ...myProfile, role: 'Product Owner und Abnahme' }

export const scenes: Record<string, Scene> = {
  liste: { page: 'contacts', ...linked },
  suche: { page: 'contacts', ...linked, query: 'rev' },
  'karte-person': { page: 'contacts', ...linked, card: 'mara-schulz' },
  'karte-agent': { page: 'contacts', ...linked, card: 'assistent' },
  'karte-fehlerhaft': { page: 'contacts', ...linked, card: 'tom-weber' },
  anlegen: { page: 'contacts', ...linked, edit: 'new' },
  bearbeiten: { page: 'contacts', ...linked, edit: 'jonas-berg' },
  loeschen: { page: 'contacts', ...linked, card: 'jonas-berg', remove: 'jonas-berg' },
  profil: { page: 'settings', ...linked },
  'profil-neu': { page: 'settings', profile: newcomer, self: null },
  vorschau: { page: 'settings', profile: newcomer, self: null, preview: 'create' },
  'das-bin-ich': { page: 'settings', profile: myProfile, self: null },
  abweichung: { page: 'settings', profile: changed, self: SELF },
  'abweichung-vorschau': { page: 'settings', profile: changed, self: SELF, preview: 'update' },
  chat: { page: 'chat', ...linked },
  'chat-karte': { page: 'chat', ...linked, card: 'jonas-berg' },
  [ANSWERED]: { page: 'chat', ...linked }
}

export const edgeCases: Record<string, EdgeCase> = {
  leer: { label: 'Keine Kontakte im Projekt' },
  'ohne-ich': { label: 'Keine Zuordnung zum Ich-Kontakt auf diesem Rechner' },
  'lange-namen': { label: 'Sehr langer Name, Rolle und E-Mail' }
}

/** Die Kontakte für Randfall und Lastdaten. */
export function contactsFor(isOn: (edgeCase: string) => boolean, withLoad: boolean): ContactEntry[] {
  if (isOn('leer')) return []
  if (isOn('lange-namen')) return longNames
  return withLoad ? loadContacts : contacts
}

export const hint =
  'Kontakte stehen als Reiter „Kontakte“ auf der Inbox-Seite; „Mein Profil“ ist eine eigene Gruppe der Einstellungen. ' +
  'Die Zeile über der Liste filtert nach fehlerhaft, verwaist oder doppelt. ' +
  'Im Chat öffnen Absender, „an … · offen“ und die Erwähnung @Jonas Berg die Kontaktkarte; offen bleibt die ' +
  'Zustellung, bis Mara antwortet (#chat-beantwortet). ' +
  'Anlegen, Speichern, Löschen und „Das bin ich“ schreiben nichts, stehen aber im Protokoll (Kanäle sind Vorschläge).'
