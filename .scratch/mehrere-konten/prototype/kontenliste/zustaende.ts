/**
 * Zustände und Randfälle des Clickdummys mehrere-konten/05. Ein Zustand setzt die Konten neu (`seed`) und stellt nach,
 * was ein Nutzer bis dorthin geklickt hätte. Die Randfälle lesen `daten.ts` beim Setzen; sie brauchen keine eigenen
 * Antworten des Transports.
 */
import type { EdgeCase } from '@clickdummy/kit'
import { accounts, seed, signIn, startAdding, startRemove, startRename, submitAdd, type Seed } from './daten'

export interface Scene {
  view: 'settings' | 'start'
  seed: Seed
  /** Was nach dem Setzen geklickt wäre. */
  then?: () => void
}

const scenes: Record<string, Scene> = {
  liste: { view: 'settings', seed: 'base' },
  zustaende: { view: 'settings', seed: 'all-states' },
  hinzufuegen: {
    view: 'settings',
    seed: 'base',
    then: () => {
      startAdding()
      accounts.ui.draftName = 'Labor'
    }
  },
  'ordner-anlegen': {
    view: 'settings',
    seed: 'base',
    then: () => {
      startAdding()
      accounts.ui.draftName = 'Labor'
      accounts.ui.draftFolder = '~/.claude-labor'
      submitAdd()
    }
  },
  umbenennen: { view: 'settings', seed: 'base', then: () => startRename('kunde') },
  'name-vergeben': {
    view: 'settings',
    seed: 'base',
    then: () => {
      startRename('kunde')
      accounts.ui.editName = 'privat'
    }
  },
  entfernen: { view: 'settings', seed: 'base', then: () => startRemove('kunde') },
  'entfernen-abgelehnt': { view: 'settings', seed: 'base', then: () => startRemove('arbeit') },
  anmelden: { view: 'settings', seed: 'all-states', then: () => signIn('alt') },
  startdialog: { view: 'start', seed: 'base' },
  'startdialog-limit': {
    view: 'start',
    seed: 'base',
    then: () => {
      accounts.defaults.folder = 'kunde'
    }
  }
}

/** Zustände mit ihrer Beschriftung im Panel; der erste gilt ohne Hash. */
export const states: Record<string, string> = {
  liste: 'Einstellungen › Anbieter › Konten',
  zustaende: 'Alle fünf Kontozustände',
  hinzufuegen: 'Konto hinzufügen',
  'ordner-anlegen': 'Hinzufügen: Ordner fehlt',
  umbenennen: 'Umbenennen „Kunde“',
  'name-vergeben': 'Umbenennen: Name vergeben',
  entfernen: 'Entfernen „Kunde“',
  'entfernen-abgelehnt': 'Entfernen „Arbeit“ abgelehnt',
  anmelden: 'Anmelden „Alt“ (Terminal)',
  startdialog: 'Startdialog mit Kontowahl',
  'startdialog-limit': 'Startdialog: Standardkonto am Limit'
}

export const sceneOf = (name: string): Scene => scenes[name] ?? scenes['liste']!

/** Setzt die Konten der Szene und stellt ihre Klicks nach. */
export function applyScene(scene: Scene): void {
  seed(scene.seed)
  scene.then?.()
}

export const edgeCases: Record<string, EdgeCase> = {
  'ein-konto': { label: 'Nur ein Claude-Konto' },
  'lange-namen': { label: 'Lange Namen und Ordner' },
  'ohne-kontingent': { label: 'Ohne Kontingentdaten' }
}


/** Wie man durchklickt; steht im Panel „Prototyp“, nicht in der App. */
export const hint =
  'Einstellungen › Anbieter › Konten ist der neue dritte Unterpunkt in der Gliederung. „Anmelden …“ steht für das ' +
  'Minimap-Terminal mit dem Anmeldebefehl; nach zwei Sekunden gilt das Konto als angemeldet. Den Startdialog öffnet ' +
  '„Neue Session“ oder der Zustand im Panel; die Kontowahl erscheint bei Claude Code.'
