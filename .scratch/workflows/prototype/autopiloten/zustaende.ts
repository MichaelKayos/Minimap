import type { EdgeCase } from '@clickdummy/kit'

export const states = {
  leer: 'Noch kein Autopilot',
  uebersicht: 'Übersicht mit drei Autopiloten',
  einrichten: 'Aus Vorlage einrichten',
  ereignis: 'Ereignis wählen',
  eigener: 'Eigener Workflow',
  vorschlag: 'Vorschlag eines Agenten',
  stapel: 'Stapel des Rechners',
  fastlane: 'Fastlane läuft, andere Arbeit ruht'
}

export const edgeCases: Record<string, EdgeCase> = {
  offline: { label: 'GitHub nicht erreichbar' },
  abgemeldet: { label: 'Nicht bei GitHub angemeldet' }
}

export const hint =
  'Vorlage wählen, Auslöser ansehen oder tauschen, einschalten. Klick auf einen Autopiloten öffnet seine Einstellungen.'
