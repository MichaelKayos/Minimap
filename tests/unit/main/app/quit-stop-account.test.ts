import { expect, it, vi } from 'vitest'
import { claudeCli } from '@src/main/adapters/claude-cli'
import { claudeProvider } from '@src/main/adapters/claude-provider'
import { jsonAccountBindings } from '@src/main/adapters/app-data/account-bindings'
import { accountSessions } from '@src/main/app/account-sessions'
import { sessionParts } from '@src/main/app/session-parts'
import { noPrograms } from '@src/main/cli-calls'
import { fakeClaudeData } from '@tests/fakes/claude-data'
import { memoryAppData } from '@tests/fakes/app-data'
import { cliCallsOn } from '@tests/fakes/cli-calls'
import { deferred } from '@tests/support/deferred'
import { setup } from '../quit/quit-stop-fixture'

it('startet nach Widerruf in der Programmwahl keinen Stopp und meldet keine beendete Session', async () => {
  const entered = deferred<void>()
  const release = deferred<void>()
  const runClaude = vi.fn(async () => ({ stdout: '', stderr: '', exitCode: 0 }))
  const calls = cliCallsOn({ runClaude }, undefined, {
    ...noPrograms,
    chosen: () => '/bin/claude',
    async locate() {
      entered.resolve()
      await release.promise
      return { file: '/bin/claude' }
    }
  })
  const { data } = fakeClaudeData()
  const { sessions } = claudeProvider(calls, claudeCli(calls), data)
  const accounts = accountSessions(
    sessions,
    {
      ids: () => [],
      agentOf: () => undefined,
      folderOf: () => undefined,
      onChanged: () => ({ dispose: () => {} })
    },
    jsonAccountBindings(memoryAppData().appData)
  )
  const target = setup(false, sessionParts(accounts, data).cli)
  const quit = target.quit()
  await entered.promise
  target.revoke()
  release.resolve()
  expect(await quit).toBe(false)
  expect(runClaude).not.toHaveBeenCalled()
  await expect(target.stopSession.mock.results[0]!.value).resolves.toEqual({ ok: true, stopped: false })
})
