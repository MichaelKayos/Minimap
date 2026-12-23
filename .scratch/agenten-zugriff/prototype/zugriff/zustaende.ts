/**
 * Zustände und Randfälle des Clickdummys agenten-zugriff/04. Jeder Zustand ist eine Szene (zugriff.ts): offene
 * Anfragen, erteilte Zugriffe, ein Vorschlag, dazu der Ort im Fenster. Die Namen der Aufrufer sind erfunden; der
 * Ordner ist die Umgebung der Beispieldaten.
 */
import type { EdgeCase } from '@clickdummy/kit'
import type { Scene } from './zugriff'

export const states: Record<string, string> = {
  anfrage: '1 Anfrage: Codex möchte sehen',
  status: 'Statusleiste: Codex sieht mit',
  liste: 'Liste mit Beenden (Klick auf das Wort)',
  einstellungen: 'Einstellungen › MCP-Server › Zugriff',
  vorschlag: 'Vorschlag „Öffnen“ bei Fokus in einem Feld',
  'kein-zugriff': 'Kein Zugriff, keine Anfrage'
}

export const scenes: Record<string, Scene> = {
  anfrage: { requests: [['Codex', 'client', 'see', 2]], grants: [] },
  status: { requests: [], grants: [['Codex', 'client', 'see', 12]] },
  liste: {
    requests: [],
    grants: [
      ['Minimap', 'agent', 'control', 48],
      ['Codex', 'client', 'see', 12],
      ['Claude Code (Terminal)', 'client', 'view', undefined]
    ]
  },
  vorschlag: {
    requests: [],
    grants: [['Codex', 'client', 'control', 40]],
    suggestion: { caller: 'Codex', target: '' }
  },
  'kein-zugriff': { requests: [], grants: [] }
}
scenes['einstellungen'] = scenes['liste']!

/** Weitere Anfragen im Randfall `mehrere-anfragen`. */
export const moreRequests: Scene['requests'] = [
  ['Claude Code (Terminal)', 'client', 'control', 1],
  ['Minimap', 'agent', 'control', 0]
]

export const edgeCases: Record<string, EdgeCase> = {
  'mehrere-anfragen': { label: 'Drei Anfragen zugleich' },
  'lange-namen': { label: 'Sehr langer Name des Clients' },
  rahmen: { label: 'Rahmen um das Fenster beim Steuern' }
}

export const hint =
  'Anfrage: Frist wählen, „Erteilen“ oder „Ablehnen“; danach steht das Wort in der Statusleiste. ' +
  'Ein Klick auf das Wort öffnet die Liste mit „Beenden“. „Vorschlag“ setzt den Fokus in den Composer ' +
  'der rechten Seitenleiste; „Öffnen“ wechselt zum Feature Backlog. Lastdaten: zwölf Zugriffe.'
