// sandbox-projekt/09: was in einer Sandbox läuft, gezählt für die Rückfrage beim Beenden.
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { AbsolutePath } from '@src/shared/brands'
import type { AttachId } from '@src/shared/claude/claude-cli'
import { sid } from '@tests/fakes/session-id'
import { agent, deletionIn, never, tempPlace } from './deletion.testutil'

let root: AbsolutePath
let clean: () => Promise<void>
beforeEach(async () => ({ root, clean } = await tempPlace()))
afterEach(() => clean())

describe('Was in einer Sandbox läuft', () => {
  it('zählt gelistete eigene Sessions und was dort sonst läuft; ein offenes Fenster allein ist nichts', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.open = true
    expect(await target.workOf(path, never())).toEqual({ sessions: 0, terminals: 0 })
    target.work.started.add('aaaa1111')
    target.work.agents = [
      agent(path),
      agent(join(`${path}.worktrees`, 'ast'), { sessionId: sid('s2') }),
      agent(join(root, 'anderswo'), { sessionId: sid('s3'), attachId: 'bbbb2222' as AttachId })
    ]
    target.work.running = { sessions: 1, terminals: 2 }
    expect(await target.workOf(path, never())).toEqual({ sessions: 3, terminals: 2 })
    expect(target.work.stopped).toEqual([])
  })

  it('nennt Fremdes fremd: eine fremde Session, eine unlesbare Liste, einen Prozess von anderswo', async () => {
    const target = deletionIn(root)
    const path = await target.sandbox()
    target.work.agents = [agent(path)]
    expect(await target.workOf(path, never())).toBe('foreign')
    Object.assign(target.work, { agents: [], unreadable: true })
    expect(await target.workOf(path, never())).toBe('foreign')
    Object.assign(target.work, { unreadable: false, elsewhere: true })
    expect(await target.workOf(path, never())).toBe('foreign')
  })

  it('weiß nach Ablauf der Zeit nichts, statt es fremd zu nennen', async () => {
    const target = deletionIn(root)
    expect(await target.workOf(await target.sandbox(), AbortSignal.abort())).toBe('unknown')
  })
})
