/**
 * `answer: 'frame'` im Interaktionsspeicher (agent-driven-interactions/20): Das Feld einer Seite, deren Option der
 * Rahmen wählt, bleibt beim Speichern, im Verlauf und nach dem Neuladen erhalten. Die Migration aus Format 1 setzt
 * es nie: Eine alte Frage bleibt eine, deren Option ihr Gast wählt.
 */
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { createInteractionStore } from '@src/main/adapters/app-data/interaction-store'
import { EMPTY_VIEW } from '@src/shared/interactions/checkpoint'
import { answersInFrame } from '@src/shared/interactions/custom-page'
import { openInteraction, readCreateRequest } from '@src/shared/interactions/interaction'
import { ENV, iid, T0 } from '@tests/interaction-store/conformance'
import { sid } from '@tests/fakes/session-id'

const FIXTURE = join(process.cwd(), 'fixtures/agent-driven-interactions/speicher/format-1.json')

let folder = ''
const storeOver = () =>
  createInteractionStore(
    createAppData((name) => join(folder, name), { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }),
    () => T0
  )

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'minimap-frame-answer-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

/** Ein Studio-Stand zur Entscheidung, wie ihn der Austausch anlegt. */
function stand() {
  const request = readCreateRequest({
    requestKey: 'studio-k1',
    level: 'custom',
    content: {
      type: 'custom',
      html: '<h1>Studio</h1>',
      answer: 'frame',
      question: {
        id: 'stand',
        options: [
          { id: 'adopt', label: 'Übernehmen' },
          { id: 'discard', label: 'Verwerfen' }
        ]
      }
    }
  })
  if ('reason' in request) throw new Error(String(request.reason))
  const owner = { environmentId: ENV, principal: 'claude', sessionId: sid('session-a') }
  const opened = openInteraction(iid('i7'), owner, request)
  if ('reason' in opened) throw new Error(String(opened.reason))
  return opened
}

describe('Antwort im Rahmen im Speicher', () => {
  it('bleibt beim Speichern, im Verlauf und nach dem Neuladen erhalten', () => {
    expect(storeOver().save(ENV, { interaction: stand(), view: EMPTY_VIEW, base: 0 })).not.toHaveProperty('reason')
    const loaded = storeOver().load(ENV)
    if ('reason' in loaded) throw new Error(loaded.reason)
    const restored = loaded.interactions[0]!.interaction
    expect(restored.content).toMatchObject({ answer: 'frame' })
    expect(answersInFrame(restored)).toBe(true)
    const versions = storeOver().versions(ENV, iid('i7'))
    expect('reason' in versions ? versions : versions[0]?.content).toMatchObject({ answer: 'frame' })
  })

  it('wird von der Migration aus Format 1 nie gesetzt', () => {
    copyFileSync(FIXTURE, join(folder, 'interactions.json'))
    const loaded = storeOver().load(ENV)
    if ('reason' in loaded) throw new Error(loaded.reason)
    expect(loaded.interactions.length).toBeGreaterThan(0)
    for (const { interaction } of loaded.interactions) {
      expect(interaction.content).not.toHaveProperty('answer')
      const versions = storeOver().versions(ENV, interaction.id)
      for (const version of 'reason' in versions ? [] : versions) expect(version.content).not.toHaveProperty('answer')
    }
  })
})
