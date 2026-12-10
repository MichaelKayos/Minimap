import { describe, expect, it, vi } from 'vitest'
import { gitCliOn } from '../../../../../src/main/adapters/git-cli/git-cli'

describe('gitCliOn', () => {
  const ok = { stdout: '', stderr: '', exitCode: 0 }

  it('status liest nur, ohne den Index zu sperren (ADR 0017)', async () => {
    const runGit = vi.fn(async () => ok)
    await gitCliOn({ runGit }).status('/repo')
    expect(runGit).toHaveBeenCalledWith(['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '-z'], {
      cwd: '/repo',
      timeoutMs: expect.any(Number)
    })
  })

  it('version ohne Ordner', async () => {
    const runGit = vi.fn(async () => ok)
    await gitCliOn({ runGit }).version()
    expect(runGit).toHaveBeenCalledWith(['--version'], { timeoutMs: expect.any(Number) })
  })
})
