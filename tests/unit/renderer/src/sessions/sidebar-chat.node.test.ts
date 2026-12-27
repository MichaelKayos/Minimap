import { describe, expect, it } from 'vitest'
import { targets } from '@src/shared/provider-settings'
import { draftTarget, rootFolder } from '@src/renderer/src/sessions/sidebar-chat'

describe('draftTarget', () => {
  it('nimmt den zuletzt gewählten nativen Anbieter', () => {
    expect(draftTarget(targets.chat, [])).toEqual(targets.chat)
  })

  it('nimmt Claude, wenn zuletzt ein Terminal gewählt war', () => {
    expect(draftTarget(targets.direct, [])).toEqual(targets.claudeChat)
    expect(draftTarget(null, [])).toEqual(targets.claudeChat)
  })

  it('übergeht einen abgeschalteten Anbieter', () => {
    expect(draftTarget(targets.claudeChat, [targets.claudeChat.instanceId])).toEqual(targets.chat)
  })
})

describe('rootFolder', () => {
  const folders = [
    { key: 'wt', path: '/repo.worktrees/x' },
    { key: 'root', path: '/repo' }
  ]

  it('wählt den Ordner der Umgebung, nicht einen Worktree', () => {
    expect(rootFolder(folders, '/repo')?.key).toBe('root')
  })

  it('nimmt sonst den ersten Ordner', () => {
    expect(rootFolder(folders, undefined)?.key).toBe('wt')
    expect(rootFolder([], '/repo')).toBeUndefined()
  })
})
