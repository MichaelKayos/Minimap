import { describe, expect, it } from 'vitest'
import { single, split, type Content } from '@src/renderer/src/frame/layout'
import { resolveWith, storable, toStored } from '@src/renderer/src/frame/layout-memory'
import { gitRemoteBranchesOf } from '@src/renderer/src/frame/content-queries'
import { paneFacts } from '@src/renderer/src/frame/pane-announcement'
import { paneShowing } from '@src/renderer/src/frame/pane-showing'

const remoteContent: Content = { kind: 'gitRemoteBranches' }
const none = () => ({ title: '', status: '' })

describe('Feld-Inhalt gitRemoteBranches (git-integration/11)', () => {
  it('wird nicht im Layout gespeichert, bleibt aber im laufenden Stand erhalten', () => {
    expect(storable(remoteContent)).toBe(false)
    expect(gitRemoteBranchesOf(remoteContent)).toBe(true)
    expect(gitRemoteBranchesOf({ kind: 'file', path: 'a.md' })).toBe(false)

    const only = single('p1', remoteContent)
    expect(toStored(only)).toBeUndefined()

    const mixed = split(single('p1', { kind: 'file', path: 'a.md' }), 'p1', 'right', 'p2', remoteContent)
    expect(toStored(mixed)).toEqual({ root: { kind: 'pane', content: { kind: 'file', path: 'a.md' } }, active: 0 })

    const resolve = resolveWith([], () => false)
    expect(resolve(remoteContent)).toEqual(remoteContent)
  })

  it('findet ein schon offenes Feld und nennt seinen Titel', () => {
    const layout = split(single('p1', { kind: 'file', path: 'a.md' }), 'p1', 'right', 'p2', remoteContent)
    expect(paneShowing(layout, remoteContent)?.id).toBe('p2')
    expect(paneFacts(remoteContent, { session: none, shell: none, worktree: () => '' }, 'leer')).toEqual({
      title: 'Remote-Branches',
      status: ''
    })
  })
})
