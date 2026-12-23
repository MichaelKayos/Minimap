import { execFileSync } from 'node:child_process'
import { expect, it, vi } from 'vitest'
import { readAutopilotConfig } from '@src/shared/autopilot/config'
import { absolutePath } from '@src/shared/brands'
import { autopilotLocks } from '@src/main/adapters/app-data/autopilot-locks'
import { nodeGitFiles } from '@src/main/adapters/node-files/git-files'
import { composeHeadless } from '@src/main/app/compose'
import { fakeShell, parts, run, started, useComposeFolder } from './compose-fakes'

useComposeFolder()

it('startet den Wächter im Git-Ordner ohne Fenster und lehnt den zweiten Einstieg ab', async () => {
  execFileSync('git', ['init', '-q', run.folder])
  const request = {
    root: absolutePath(run.folder),
    config: readAutopilotConfig({}),
    changed: vi.fn(),
    ready: vi.fn(),
    failed: vi.fn()
  }
  const start = () =>
    composeHeadless({ ...parts(), gitFiles: nodeGitFiles, autopilotLocks }, fakeShell().shell, request)
  const first = start()
  try {
    await vi.waitFor(() => expect(request.ready).toHaveBeenCalledOnce(), { timeout: 5000 })
    expect(request.failed).not.toHaveBeenCalled()
    expect(started.order).not.toContain('fenster.start')
    const second = start()
    second.dispose()
    expect(request.failed).toHaveBeenCalledWith('locked')
    await vi.waitFor(() => expect(request.changed).toHaveBeenCalled(), { timeout: 5000 })
  } finally {
    first.dispose()
  }
})
