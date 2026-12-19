import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { APP_FILES } from '@src/main/ports/app-data'
import { createEpicSessions } from '@src/main/workflow/epic-sessions'
import { failingAppData, fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { sid, sids } from '@tests/fakes/session-id'
import { absolutePath } from '@src/shared/brands'

const alpha = absolutePath('/projekte/alpha')
const beta = absolutePath('/projekte/beta')

describe('Sessions an Epics in den App-Daten', () => {
  it('ohne Datei sind keine Sessions verknüpft', () => {
    expect(createEpicSessions(memoryAppData().appData).of(alpha)).toEqual({})
  })

  it('merkt eine Session je Umgebung und Epic und liest sie wieder', () => {
    const { appData, files } = memoryAppData()
    const links = createEpicSessions(appData)
    expect(links.link(alpha, 'kosten', sid('s1'))).toEqual({ kind: 'saved' })
    expect(links.link(alpha, 'kosten', sid('s2'))).toEqual({ kind: 'saved' })
    expect(links.link(beta, 'kosten', sid('s3'))).toEqual({ kind: 'saved' })
    expect(links.of(alpha)).toEqual({ kosten: sids('s1', 's2') })
    expect(links.of(beta)).toEqual({ kosten: sids('s3') })
    expect(files.get(APP_FILES.epicSessions)).toEqual({ [alpha]: { kosten: ['s1', 's2'] }, [beta]: { kosten: ['s3'] } })
  })

  it('eine schon verknüpfte Session schreibt nichts neu', () => {
    const { appData } = memoryAppData({ [APP_FILES.epicSessions]: { [alpha]: { kosten: ['s1'] } } })
    expect(createEpicSessions(appData).link(alpha, 'kosten', sid('s1'))).toEqual({ kind: 'saved' })
    expect(appData.update).toHaveBeenCalledOnce()
    expect(createEpicSessions(appData).of(alpha)).toEqual({ kosten: sids('s1') })
  })

  it('eine ungültige Liste fällt auf leer zurück', () => {
    const { appData } = memoryAppData({ [APP_FILES.epicSessions]: { [alpha]: ['s1'] } })
    expect(createEpicSessions(appData).of(alpha)).toEqual({})
  })

  it('nicht lesbar heißt keine Sessions; scheitert das Schreiben, sagt das Ergebnis es', () => {
    const broken = failingAppData({ read: new Error('EBUSY'), write: new Error('ENOSPC') })
    expect(createEpicSessions(broken).of(alpha)).toEqual({})
    expect(createEpicSessions(broken).link(alpha, 'kosten', sid('s1'))).toEqual({ kind: 'failed' })
  })

  it('eine kaputte oder neuere Datei liest als leer, ohne Wurf', () => {
    for (const reason of ['corrupt', 'unsupported-version'] as const)
      expect(createEpicSessions(fakeAppData({ readChecked: () => ({ ok: false, reason }) })).of(alpha)).toEqual({})
  })

  describe('mit dem echten Adapter', () => {
    const folder = mkdtempSync(join(tmpdir(), 'minimap-epic-sessions-'))
    afterAll(() => rmSync(folder, { recursive: true, force: true }))
    const data = createAppData((name) => join(folder, name))

    it('schreibt versioniert und liest eine kaputte Datei als leer', () => {
      const file = join(folder, 'epic-sessions.json')
      writeFileSync(file, '{nicht json')
      expect(createEpicSessions(data).of(alpha)).toEqual({})
      expect(createEpicSessions(data).link(alpha, 'kosten', sid('s1'))).toEqual({ kind: 'saved' })
      const written: unknown = JSON.parse(readFileSync(file, 'utf8'))
      expect(written).toMatchObject({ version: expect.any(Number), [alpha]: { kosten: ['s1'] } })
      expect(createEpicSessions(data).of(alpha)).toEqual({ kosten: sids('s1') })
    })
  })
})
