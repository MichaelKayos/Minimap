import { expect, it, vi } from 'vitest'
import { createPluginService } from '@src/main/ipc/plugins/plugin-service'

it('unterscheidet gleichnamige Instanzen, ignoriert fremde Starts und vergisst einen beendeten Lauf', () => {
  const change = vi.fn()
  const { reports, read } = createPluginService(change, vi.fn())
  const a = { id: 'tool', key: 'tool.a' }
  const b = { id: 'tool', key: 'tool.b' }
  reports.activated(a.key)
  expect(read.lifecycle(a.key)).toBe('registered')
  reports.parts([a, b])
  reports.activated(a.key)
  reports.activated(a.key)
  reports.parts([b, a])
  expect(read.lifecycle(a.key)).toBe('active')
  expect(read.lifecycle(b.key)).toBe('ready')
  expect(change.mock.calls).toEqual([
    [a, 'ready'],
    [b, 'ready'],
    [a, 'active']
  ])
  reports.parts([b])
  reports.activated(a.key)
  expect(change).toHaveBeenLastCalledWith(a, 'registered')
  reports.parts([a, b])
  expect(read.lifecycle(a.key)).toBe('ready')
})

it('gleicht den Host nur bei geänderter Verfügbarkeit der Kern-Erweiterungen ab', () => {
  const refresh = vi.fn()
  const { reports, read } = createPluginService(vi.fn(), refresh)
  reports.core(['git', 'worktrees'])
  reports.core(['git', 'worktrees'])
  reports.core(['git'])
  expect(refresh).toHaveBeenCalledTimes(2)
  expect(read.core()).toEqual(['git'])
})

it('meldet den erfolgreichen Kernstart genau einmal ohne den Nutzer-Host neu zu starten', () => {
  const refresh = vi.fn()
  const notify = vi.fn()
  const { reports, read } = createPluginService(vi.fn(), refresh, notify)
  reports.core(['git'])
  expect(read.coreLifecycle()).toEqual([{ id: 'git', lifecycle: 'ready' }])
  reports.core(['git'], new Set(['git']))
  reports.core(['git'], new Set(['git']))
  expect(notify).toHaveBeenLastCalledWith([{ id: 'git', lifecycle: 'active' }])
  expect(notify).toHaveBeenCalledTimes(2)
  expect(refresh).toHaveBeenCalledOnce()
  reports.core([], new Set(), new Map([['git', 'load-failed']]))
  expect(read.coreFailures().get('git')).toBe('load-failed')
  expect(read.coreLifecycle()).toEqual([])
})
