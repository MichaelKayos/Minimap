import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { workflow } from '../../../../src/shared/contract/workflow'
import { createAppData } from '../../../../src/main/adapters/app-data'
import { createBoardPreferences, type BoardPreferencesStore } from '../../../../src/main/workflow/preferences'

let userData: string
const sent: { channel: string; value: unknown }[] = []

/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }

const settingsFile = (): string => join(userData, 'settings.json')
const stored = async (): Promise<Record<string, unknown>> => JSON.parse(await readFile(settingsFile(), 'utf8'))

/** Ein frischer Prozess: Der Zwischenspeicher ist leer, `settings.json` bleibt. */
async function start(): Promise<BoardPreferencesStore> {
  return createBoardPreferences({
    appData: createAppData((name) => `${userData}/${name}`),
    broadcast: (entry, value) => void sent.push({ channel: entry.channel, value }),
    log
  })
}

beforeEach(async () => {
  userData = await mkdtemp(join(tmpdir(), 'minimap-preferences-'))
  sent.length = 0
})
afterEach(() => rm(userData, { recursive: true, force: true }))

describe('Board-Einstellungen in settings.json (workflow-board/39)', () => {
  it('gilt ohne Datei die Vorgabe: Board, alle Tickets, keine gemerkte Wahl', async () => {
    const { boardPreferences } = await start()
    expect(boardPreferences()).toEqual({
      openOnly: false,
      layout: 'board',
      ticketSession: undefined,
      bugSession: undefined
    })
  })

  it('merkt „Danach Session starten“ je Dialog und liest es nach einem Neustart', async () => {
    const first = await start()
    first.setBoardPreferences({ ticketSession: true })
    first.setBoardPreferences({ bugSession: false })
    expect(await stored()).toMatchObject({ workflowTicketSession: true, workflowBugSession: false })

    const restarted = await start()
    expect(restarted.boardPreferences()).toMatchObject({ ticketSession: true, bugSession: false })
    restarted.setBoardPreferences({ ticketSession: false })
    expect(await stored()).toMatchObject({ workflowTicketSession: false, workflowBugSession: false })
  })

  it('merkt nichts, wenn nichts gewählt wurde (Abbrechen) und schreibt keine Datei', async () => {
    const { boardPreferences, setBoardPreferences } = await start()
    setBoardPreferences({})
    setBoardPreferences({ ticketSession: undefined, bugSession: undefined })
    expect(boardPreferences().ticketSession).toBeUndefined()
    await expect(readFile(settingsFile())).rejects.toMatchObject({ code: 'ENOENT' })
    expect(sent).toEqual([])
  })

  it('schreibt eine unveränderte Wahl nicht noch einmal und meldet sie nicht', async () => {
    const { setBoardPreferences } = await start()
    setBoardPreferences({ ticketSession: true })
    sent.length = 0
    setBoardPreferences({ ticketSession: true })
    expect(sent).toEqual([])
  })

  it('schreibt die Datei je Änderung einmal, auch wenn mehrere Einträge zusammen kommen', async () => {
    const appData = createAppData((name) => `${userData}/${name}`)
    const writes = vi.spyOn(appData, 'update')
    const setKey = vi.spyOn(appData, 'setKey')
    const { setBoardPreferences } = createBoardPreferences({ appData, broadcast: () => undefined, log })
    setBoardPreferences({ openOnly: true, layout: 'list', ticketSession: true, bugSession: false })
    expect(writes).toHaveBeenCalledTimes(1)
    expect(setKey).not.toHaveBeenCalled()
    expect(await stored()).toEqual({
      version: 1,
      workflowOpenOnly: true,
      workflowLayout: 'list',
      workflowTicketSession: true,
      workflowBugSession: false
    })
    // Ohne Änderung kein Schreiben.
    setBoardPreferences({ openOnly: true })
    expect(writes).toHaveBeenCalledTimes(1)
  })

  it('lässt andere Einstellungen in der Datei stehen', async () => {
    await writeFile(settingsFile(), JSON.stringify({ language: 'en', workflowLayout: 'list' }))
    const { boardPreferences, setBoardPreferences } = await start()
    expect(boardPreferences().layout).toBe('list')
    setBoardPreferences({ openOnly: true })
    expect(await stored()).toEqual({
      version: 1,
      language: 'en',
      workflowLayout: 'list',
      workflowOpenOnly: true
    })
  })

  it('sagt jedem Fenster den neuen Stand', async () => {
    const { setBoardPreferences } = await start()
    setBoardPreferences({ bugSession: true })
    expect(sent).toEqual([
      {
        channel: workflow.preferencesChanged.channel,
        value: { openOnly: false, layout: 'board', ticketSession: undefined, bugSession: true }
      }
    ])
  })

  it('ignoriert Werte falschen Typs in der Datei und eine kaputte Datei', async () => {
    await writeFile(
      settingsFile(),
      JSON.stringify({ workflowTicketSession: 'ja', workflowLayout: 'raster', workflowOpenOnly: 1 })
    )
    expect((await start()).boardPreferences()).toEqual({
      openOnly: false,
      layout: 'board',
      ticketSession: undefined,
      bugSession: undefined
    })
    await writeFile(settingsFile(), '{kaputt')
    expect((await start()).boardPreferences().layout).toBe('board')
  })

  it('behält die Wahl bis zum Beenden, auch wenn das Schreiben scheitert', async () => {
    // Ein Ordner statt der Datei: Lesen und Schreiben scheitern.
    await rm(userData, { recursive: true })
    await writeFile(userData, 'keine Ordner')
    const { boardPreferences, setBoardPreferences } = await start()
    setBoardPreferences({ ticketSession: true })
    expect(boardPreferences().ticketSession).toBe(true)
    await rm(userData)
  })
})
