/**
 * Zustände und Randfälle des Clickdummys Sandbox-Projekt (sandbox-projekt/01). Die Liste der Startseite ist Entwurf und
 * kommt aus daten.ts, nicht aus dem falschen Transport; darum ändern die Randfälle nur, was der Entwurf liest.
 */
import type { EdgeCase } from '@clickdummy/kit'

export const states: Record<string, string> = {
  start: 'Startseite mit offenem Sandbox-Projekt',
  leer: 'Startseite ohne Ordner',
  verwaist: 'Start nach Absturz: verwaiste Sandbox-Projekte',
  loeschen: 'Verwaiste Sandbox löschen (Rückfrage)',
  beenden: 'Beenden mit zwei Sandbox-Projekten'
}

const none = (): void => undefined

export const edgeCases: Record<string, EdgeCase> = {
  aussen: { label: 'Session außerhalb von Minimap in der Sandbox', data: none },
  'lange-namen': { label: 'Sehr lange Namen und Pfade', data: none }
}

export const hint =
  '„Sandbox-Projekt“ legt ein neues an (Protokoll zeigt, was geschrieben würde). Im Zustand „beenden“ wählt jede Zeile ' +
  'Löschen oder Behalten; Behalten fragt beim Beenden nach dem Ort (hier ein erfundener Pfad). #last: viele Ordner.'
