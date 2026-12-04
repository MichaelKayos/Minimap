import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { WebContents } from 'electron'
import { describe, expect, it, vi } from 'vitest'
import { useLanguage } from '../shared/i18n/current'
import { claudeCli } from './adapters/claude-cli'
import { resumeSession, type ResumeDependencies } from './resume'

vi.mock('./terminals', () => ({ isAttached: () => false }))

function dependencies(cwd: string): ResumeDependencies {
  return {
    cli: claudeCli({ runClaude: vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 })) }),
    whereabouts: vi.fn(async () => ({ running: false })),
    cwdInEnvironment: vi.fn(async () => cwd),
    sessionIdOf: vi.fn(async () => undefined),
    continuationOf: vi.fn(async () => undefined)
  } as unknown as ResumeDependencies
}

const owner = { isDestroyed: () => false } as WebContents

describe('Fortsetzen ohne Arbeitsordner', () => {
  it('meldet „gone“ mit dem Text aus dem Katalog (Feinschliff 17)', async () => {
    const missing = join(tmpdir(), 'minimap-gibt-es-nicht-17')
    const result = await resumeSession(dependencies(missing), '/umgebung', 'fehlender-ordner', owner)
    expect(result).toEqual({
      outcome: 'failed',
      failure: { kind: 'gone', message: `Der Arbeitsordner „${missing}“ fehlt.` }
    })
  })

  it('spricht Englisch, wenn die App Englisch spricht', async () => {
    const missing = join(tmpdir(), 'minimap-missing-17')
    useLanguage('en')
    try {
      const result = await resumeSession(dependencies(missing), '/umgebung', 'missing-folder', owner)
      expect(result).toEqual({
        outcome: 'failed',
        failure: { kind: 'gone', message: `The working folder "${missing}" is missing.` }
      })
    } finally {
      useLanguage('de')
    }
  })
})
