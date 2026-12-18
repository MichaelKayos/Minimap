import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  filterSessionsByCwd,
  listGeminiSessions,
  parseConversationsList
} from '@src/main/adapters/gemini-provider/conversations'
import { parseHistoryJsonl } from '@src/main/adapters/gemini-provider/history'
import { sid } from '@tests/fakes/session-id'

const REALISTIC_CONVERSATIONS_OUTPUT = [
  'Saved conversations: 3 (total 15.0 MB)',
  '',
  'ID                                    SIZE    MODIFIED          STATUS  TITLE',
  '4e9e6c67-2817-46bd-9cc8-7cd790ea6cae  8.5 MB  2026-12-13 22:56  idle    Continue Git Integration Implementation',
  '64643091-2b49-4644-861c-1253304bdb1b  3.8 MB  2026-12-13 22:42  idle    (untitled)',
  '4b8bd2e2-ffdc-450c-b141-053dd203c54b  2.7 MB  2026-12-14 14:27  active  Implement Gemini Integration Feature',
  'kaputte zeile ohne spalten'
].join('\n')

describe('gemini-provider history & conversations', () => {
  const tempDirs: string[] = []

  afterEach(async () => {
    await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
  })

  it('parst history.jsonl und überspringt defekte Zeilen ohne Ausnahme', () => {
    const content = [
      JSON.stringify({
        display: 'Erster Prompt für Session A',
        timestamp: 1797254672234,
        workspace: '/Users/dev/Projekte/Alpha',
        conversationId: '4b8bd2e2-ffdc-450c-b141-053dd203c54b'
      }),
      '{kaputtes json',
      JSON.stringify({ display: 12345, workspace: null }),
      JSON.stringify({
        display: 'Zweiter Prompt für Session A',
        timestamp: 1797254999000,
        workspace: '/Users/dev/Projekte/Alpha',
        conversationId: '4b8bd2e2-ffdc-450c-b141-053dd203c54b'
      }),
      JSON.stringify({
        display: 'Prompt ohne ID',
        timestamp: 1797254000000,
        workspace: '/Users/dev/Projekte/Beta'
      })
    ].join('\n')

    const parsed = parseHistoryJsonl(content)
    const entry = parsed.get(sid('4b8bd2e2-ffdc-450c-b141-053dd203c54b'))
    expect(parsed.size).toBe(1)
    expect(entry).toEqual({
      conversationId: sid('4b8bd2e2-ffdc-450c-b141-053dd203c54b'),
      cwd: '/Users/dev/Projekte/Alpha',
      firstPrompt: 'Erster Prompt für Session A',
      firstTimestamp: 1797254672234,
      lastTimestamp: 1797254999000
    })
  })

  it('parst agy conversations list inkl. (untitled) und Status', () => {
    const entries = parseConversationsList(REALISTIC_CONVERSATIONS_OUTPUT)
    expect(entries.size).toBe(3)
    expect(entries.get(sid('4e9e6c67-2817-46bd-9cc8-7cd790ea6cae'))).toMatchObject({
      sessionId: sid('4e9e6c67-2817-46bd-9cc8-7cd790ea6cae'),
      status: 'idle',
      title: 'Continue Git Integration Implementation'
    })
    expect(entries.get(sid('64643091-2b49-4644-861c-1253304bdb1b'))?.title).toBeUndefined()
    expect(entries.get(sid('4b8bd2e2-ffdc-450c-b141-053dd203c54b'))?.status).toBe('active')
  })

  it('kombiniert history.jsonl, conversations list und brain-Ordner zu LocatedSession[] mit providerId gemini', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'minimap-agy-conv-'))
    tempDirs.push(dir)

    const idA = '4b8bd2e2-ffdc-450c-b141-053dd203c54b'
    const idB = '64643091-2b49-4644-861c-1253304bdb1b'
    const idNoCwd = '4e9e6c67-2817-46bd-9cc8-7cd790ea6cae'

    await writeFile(
      join(dir, 'history.jsonl'),
      [
        JSON.stringify({
          display: 'Fallback-Prompt B',
          timestamp: 1797200000000,
          workspace: '/Users/dev/Projekte/Alpha',
          conversationId: idB
        }),
        JSON.stringify({
          display: 'Erster Prompt A',
          timestamp: 1797254672234,
          workspace: '/Users/dev/Projekte/Alpha',
          conversationId: idA
        }),
        'nicht-valides-json'
      ].join('\n')
    )

    const transcriptDir = join(dir, 'brain', idA, '.system_generated', 'logs')
    await mkdir(transcriptDir, { recursive: true })
    await writeFile(join(transcriptDir, 'transcript.jsonl'), '')

    const sessions = await listGeminiSessions(dir, async () => REALISTIC_CONVERSATIONS_OUTPUT)
    // idNoCwd hat keinen Arbeitsordner (cwd) und wird daher nicht als LocatedSession gelistet
    expect(sessions.map((item) => item.sessionId)).not.toContain(sid(idNoCwd))
    expect(sessions).toHaveLength(2)

    const sessionA = sessions.find((item) => item.sessionId === sid(idA))
    expect(sessionA).toMatchObject({
      sessionId: sid(idA),
      providerId: 'gemini',
      cwd: '/Users/dev/Projekte/Alpha',
      summary: 'Implement Gemini Integration Feature'
    })

    const sessionB = sessions.find((item) => item.sessionId === sid(idB))
    expect(sessionB).toMatchObject({
      sessionId: sid(idB),
      providerId: 'gemini',
      cwd: '/Users/dev/Projekte/Alpha',
      summary: 'Fallback-Prompt B'
    })
  })

  it('filtert Sessions per cwdMatches plattformgerecht (macOS und Windows)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'minimap-agy-cwd-'))
    tempDirs.push(dir)

    await writeFile(
      join(dir, 'history.jsonl'),
      [
        JSON.stringify({
          display: 'Win-Session',
          timestamp: 1797200000000,
          workspace: 'C:\\Users\\Dev\\Repo\\Sub',
          conversationId: '11111111-1111-4111-8111-111111111111'
        }),
        JSON.stringify({
          display: 'Andere-Session',
          timestamp: 1797200000000,
          workspace: 'D:\\Other\\Repo',
          conversationId: '22222222-2222-4222-8222-222222222222'
        })
      ].join('\n')
    )

    const sessions = await listGeminiSessions(dir)
    const matched = filterSessionsByCwd(sessions, 'c:/users/dev/repo', 'win32')
    expect(matched).toHaveLength(1)
    expect(matched[0]?.sessionId).toBe(sid('11111111-1111-4111-8111-111111111111'))
  })
})
