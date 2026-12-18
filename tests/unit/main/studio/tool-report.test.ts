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
import { messagesFor } from '@src/shared/i18n'
import type { HandoffRecord } from '@src/shared/studio/handoff'
import { sid } from '@tests/fakes/session-id'

const de = messagesFor('de').studio.handoff.document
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
