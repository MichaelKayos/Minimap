import { documentWords } from '@tests/support/studio-document'
/**
 * `report_result` im Hauptprozess (design-studio/24): Was mit der Auftragsdatei
 * nicht geht, kommt als eigener Grund zurück, nicht als `invalid`; der Agent soll
 * nur bei `busy` noch einmal melden.
 */
import { describe, expect, it, vi } from 'vitest'
import { reportResult, type ReportFiles } from '@src/main/studio/tool-report'
import type { UpdateResult } from '@src/main/ports/environment-files'
import type { AbsolutePath } from '@src/shared/brands'
import type { Refused } from '@src/shared/file-problem'
import type { HandoffRecord } from '@src/shared/studio/handoff'
import { sid } from '@tests/fakes/session-id'

const de = documentWords('de')
const env = 'C:\\projekt' as AbsolutePath
const session = sid('11111111-1111-4111-8111-111111111111')
const task = 'ho-01m9j8wh4r6m9wcn36'
const note = 'an-01m9j631vryj1tbam6'
const record: HandoffRecord = {
  id: task,
  prototype: 'pr-01m9fh5nt0garhjtdh',
  session,
  notes: [note],
  state: 'sent',
  path: `.minimap/studio/handoffs/${task}.md`,
  where: 'window',
  updatedAt: '2026-12-12T10:00:00.000Z'
}

type Read = Awaited<ReturnType<ReportFiles['readText']>>

function report(read: Read, written: UpdateResult | Refused) {
  const update = vi.fn(async () => written)
  const files: ReportFiles = { readText: async () => read, update }
  const parts = {
    files,
    journal: { of: () => [record] },
    words: () => ({ write: de, known: [de] }),
    log: { error() {} }
  }
  const answer = reportResult(parts, { environment: env, root: env, session }, { task, feedback: note, change: 'x' })
  return { answer, update }
}

const text = { text: '# Auftrag\n', version: 'v1' }

describe('report_result: Gründe der Auftragsdatei (design-studio/24, S10)', () => {
  it('Auftragsdatei fehlt: gone, nicht invalid', async () => {
    expect(await report({ reason: 'missing' }, { reason: 'failed' }).answer).toEqual({ reason: 'gone' })
    expect(await report({ reason: 'not-a-file' }, { reason: 'failed' }).answer).toEqual({ reason: 'gone' })
  })

  it('Datei ändert sich bei jedem Versuch: busy nach drei Versuchen', async () => {
    const { answer, update } = report(text, { reason: 'changed' })
    expect(await answer).toEqual({ reason: 'busy' })
    expect(update).toHaveBeenCalledTimes(3)
    expect(await report(text, { reason: 'locked' }).answer).toEqual({ reason: 'busy' })
  })

  it('Schreiben scheitert: failed; unlesbare Datei ebenso', async () => {
    expect(await report(text, { reason: 'denied' }).answer).toEqual({ reason: 'failed' })
    expect(await report({ reason: 'not-text' }, { reason: 'failed' }).answer).toEqual({ reason: 'failed' })
  })

  it('Datei während des Schreibens entfernt: gone', async () => {
    expect(await report(text, { reason: 'missing' }).answer).toEqual({ reason: 'gone' })
  })
})

describe('report_result: Prüfnachweis je Fassung (agent-driven-interactions/63)', () => {
  const evidence = {
    finding: { kind: 'visible' as const, role: 'button', name: 'Speichern' },
    passed: true,
    origin: 'docs/a.html',
    at: '2026-12-12T10:00:00.000Z',
    viewport: { width: 390, height: 844 }
  }

  async function answer(checks: HandoffRecord['checks'], checked: number | undefined) {
    const files: ReportFiles = { readText: async () => text, update: async () => ({ version: 'v2' }) as never }
    const parts = {
      files,
      journal: { of: () => [{ ...record, checks }] },
      words: () => ({ write: de, known: [de] }),
      log: { error() {} },
      checkedVersion: () => checked
    }
    const grant = { id: 'g1', environment: env, root: env, session }
    return reportResult(parts, grant, { task, feedback: note, change: 'x' })
  }

  it('nennt die geprüfte Fassung und zählt nur ihre Belege; ältere bürgen nicht für die neue', async () => {
    const old = { ...evidence, version: 1 }
    const fresh = { ...evidence, version: 2 }
    expect(await answer([old], 2)).toMatchObject({ result: { check: 'unchecked', version: 2, passed: 0, failed: 0 } })
    expect(await answer([old, fresh, fresh], 2)).toMatchObject({
      result: { check: 'checked', version: 2, passed: 2, failed: 0 }
    })
  })

  it('ein gescheiterter Beleg derselben Fassung lässt sie „nicht geprüft“; ein Beleg ohne Fassung zählt nie', async () => {
    const fresh = { ...evidence, version: 2 }
    const failing = { ...fresh, passed: false }
    expect(await answer([fresh, failing], 2)).toMatchObject({
      result: { check: 'unchecked', version: 2, passed: 1, failed: 1 }
    })
    expect(await answer([evidence], 1)).toMatchObject({ result: { check: 'unchecked', passed: 0, failed: 0 } })
  })

  it('ohne Fassung bleibt es beim bisherigen „nicht geprüft“', async () => {
    expect(await answer([evidence], undefined)).toMatchObject({ result: { check: 'unchecked' } })
  })
})
