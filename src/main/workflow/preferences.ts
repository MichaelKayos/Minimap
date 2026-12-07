/**
 * Wie der Nutzer Boards sieht: „Nur offene“ und Board oder Liste, dazu die
 * letzte Wahl „Danach gleich eine Session starten“ in „Neues Ticket“ und
 * „Neuer Bug“ (workflow-board/39). Gilt für alle Boards und Fenster und bleibt
 * über einen Neustart, in `settings.json`.
 */
import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { workflow } from '../../shared/contract/workflow'
import type { BoardPreferences } from '../../shared/workflow/model'
import { publish } from '../ipc/publish'
import { asObject, readJsonFile, writeJsonFile } from '../json-file'
import { logError } from '../logger'

const KEYS = {
  openOnly: 'workflowOpenOnly',
  layout: 'workflowLayout',
  ticketSession: 'workflowTicketSession',
  bugSession: 'workflowBugSession'
} as const
const settingsFilePath = (): string => join(app.getPath('userData'), 'settings.json')

let current: BoardPreferences | undefined

export function boardPreferences(): BoardPreferences {
  if (!current) {
    let stored: Record<string, unknown> = {}
    try {
      stored = asObject(readJsonFile(settingsFilePath()))
    } catch (error) {
      logError('workflow.preferences.read', error)
    }
    const choice = (value: unknown): boolean | undefined => (typeof value === 'boolean' ? value : undefined)
    current = {
      openOnly: stored[KEYS.openOnly] === true,
      layout: stored[KEYS.layout] === 'list' ? 'list' : 'board',
      ticketSession: choice(stored[KEYS.ticketSession]),
      bugSession: choice(stored[KEYS.bugSession])
    }
  }
  return current
}

/** Merkt sich die Wahl und sagt es allen Fenstern. */
export function setBoardPreferences(change: { [K in keyof BoardPreferences]?: BoardPreferences[K] | undefined }): void {
  const before = boardPreferences()
  const next: BoardPreferences = {
    openOnly: change.openOnly ?? before.openOnly,
    layout: change.layout ?? before.layout,
    ticketSession: change.ticketSession ?? before.ticketSession,
    bugSession: change.bugSession ?? before.bugSession
  }
  const keys = Object.keys(KEYS) as (keyof typeof KEYS)[]
  if (keys.every((key) => next[key] === before[key])) return
  current = next
  try {
    // Andere Einstellungen in der Datei bleiben. Eine Wahl, die es noch nicht gibt, kommt nicht in die Datei.
    const stored = Object.fromEntries(keys.filter((key) => next[key] !== undefined).map((key) => [KEYS[key], next[key]]))
    writeJsonFile(settingsFilePath(), { ...asObject(readJsonFile(settingsFilePath())), ...stored })
  } catch (error) {
    // Bis zum Beenden gilt die Wahl trotzdem.
    logError('workflow.preferences.write', error)
  }
  for (const window of BrowserWindow.getAllWindows()) publish(window.webContents, workflow.preferencesChanged, next)
}
