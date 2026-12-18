import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { claudeData } from '@src/main/adapters/claude-data'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { sid } from '@tests/fakes/session-id'

/**
 * Das echte Agent SDK schreibt den Titel einer beendeten Session, in einem
 * eigenen `CLAUDE_CONFIG_DIR`. Es braucht dafür weder Netz noch `claude`.
 */
// Echter Pfad: Das SDK löst Kurznamen (Windows) auf und suchte sonst im falschen Ordner.
const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'minimap-rename-')))
const configDir = join(root, 'claude')
const project = join(root, 'projekt')
const sessionId = sid('00000000-0000-4000-8000-000000000003')
let previousConfigDir: string | undefined
let transcript: string

beforeAll(() => {
  previousConfigDir = process.env['CLAUDE_CONFIG_DIR']
  process.env['CLAUDE_CONFIG_DIR'] = configDir
  mkdirSync(project, { recursive: true })
  const folder = join(configDir, 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'))
  mkdirSync(folder, { recursive: true })
  transcript = join(folder, `${sessionId}.jsonl`)
  const origin = { sessionId, cwd: project, timestamp: new Date().toISOString() }
  const lines = [
    { ...origin, type: 'user', message: { role: 'user', content: 'Bitte lies die Datei.' } },
    {
      ...origin,
      type: 'assistant',
      message: { role: 'assistant', model: 'm', content: [{ type: 'text', text: 'Gelesen.' }] }
    },
    { type: 'custom-title', sessionId, customTitle: 'Startseite entwerfen' }
  ]
  writeFileSync(transcript, `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`)
})

afterAll(() => {
  if (previousConfigDir === undefined) delete process.env['CLAUDE_CONFIG_DIR']
  else process.env['CLAUDE_CONFIG_DIR'] = previousConfigDir
  rmSync(root, { recursive: true, force: true })
})

describe('Beendete Session umbenennen über das Agent SDK', () => {
  it('schreibt den neuen Titel als Zeile ins Transkript, ohne das Bisherige anzufassen', async () => {
    const data = claudeData(
      { claudeDir: () => configDir, desktopSessionsDirs: () => [] } as unknown as Parameters<typeof claudeData>[0],
      { error: () => {}, warn: () => {}, info: () => {}, debug: () => {} },
      fakeFileWatcher()
    )
    const before = readFileSync(transcript, 'utf8')

    await data.renameSession(sessionId, 'Startseite fertig', project)

    const after = readFileSync(transcript, 'utf8')
    expect(after.startsWith(before)).toBe(true)
    expect(after).toContain('"customTitle":"Startseite fertig"')
  })
})
