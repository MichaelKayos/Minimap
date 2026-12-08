// Das Lesemodell (Kacheln und Startseite) aus einem Ordner mit Beispieldateien,
// ohne das Agent SDK: Die Liste der Sessions kommt aus dem Test.
import { join, resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { claudeData, type LocatedSession } from '../adapters/claude-data'
import type { ActivityWatch } from './activity'
import { overviewOf, sessionsOf } from './session-list'

vi.mock('@anthropic-ai/claude-agent-sdk', () => ({}))

const home = join(import.meta.dirname, 'fixtures', 'claude-home')
const environment = resolve('/demo')
const drafted = 'aaaaaaaa-0000-4000-8000-000000000001'
const archived = 'bbbbbbbb-0000-4000-8000-000000000002'

const listed: LocatedSession[] = [
  { sessionId: drafted, cwd: environment, summary: 'Entwurf', createdAt: 1, lastModified: 1 },
  { sessionId: archived, cwd: environment, summary: 'Alt', createdAt: 2, lastModified: 2 },
  { sessionId: 'cccccccc-0000-4000-8000-000000000003', cwd: resolve('/anderswo'), summary: 'Fremd', lastModified: 3 }
]

const ended = {
  inBackground: () => [],
  firstStartOf: () => undefined,
  activityOf: () => ({ status: 'ended', location: 'nowhere' })
} as unknown as ActivityWatch

async function readModel() {
  const data = claudeData(
    {
      claudeDir: () => home,
      desktopSessionsDirs: () => [join(home, 'desktop')],
      managedSettingsDir: () => join(home, 'managed'),
      readsLocalSettingsAtRepositoryRoot: false
    },
    { error: vi.fn() },
    { listSessions: async () => listed, renameSession: vi.fn() }
  )
  const all = await data.listSessions()
  const transcripts = await data.watchTranscripts(vi.fn())
  const desktop = await data.watchDesktopArchive(vi.fn())
  return { all, transcripts, desktop }
}

describe('Lesemodell aus Beispieldateien', () => {
  it('zeigt die Sessions der Umgebung mit Model, letzter Nachricht und Subagents', async () => {
    const { all, transcripts, desktop } = await readModel()

    const sessions = await sessionsOf(environment, all, transcripts, desktop, ended)

    expect(sessions.map((session) => session.id)).toEqual([drafted, archived])
    expect(sessions[0]).toMatchObject({
      title: 'Entwurf',
      model: 'claude-opus-5-5',
      lastMessage: 'Ich habe die Datei gelesen. Der Test ist grün.',
      archived: false,
      // Aus dem `entrypoint` des Transkripts: Kachel, Kopfzeile und Umschalter zeigen sie.
      origin: 'app',
      subagents: [{ id: 'p1', name: 'Prüfer', status: 'finished' }]
    })
    // Das Archiv der Desktop-App genügt.
    expect(sessions[1]).toMatchObject({ title: 'Alt', archived: true })
  })

  it('zählt auf der Startseite nur, was nicht archiviert ist', async () => {
    const { all, transcripts, desktop } = await readModel()

    expect(await overviewOf(environment, all, transcripts, desktop, ended)).toEqual({ count: 1, status: 'ended' })
  })
})
