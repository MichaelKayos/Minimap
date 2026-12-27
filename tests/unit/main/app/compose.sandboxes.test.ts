// sandbox-projekt/09: Beenden mit Sandbox-Projekten durch den ganzen Zusammenbau, mit echten Ordnern im Temp-Ordner.
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createAppData } from '@src/main/adapters/app-data'
import { readMarkdownDraft, writeMarkdownDraft } from '@src/main/adapters/app-data/markdown-drafts'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { compose } from '@src/main/app/compose'
import { absolutePath } from '@src/shared/brands'
import { CLEAN_STATE, fakeSandboxGit } from '@tests/fakes/sandbox-git'
import { asContents, createFakeWebContents } from '@tests/unit/fake-window'
import { fakeShell, parts, run, settle, started, useComposeFolder } from './compose-fakes'

useComposeFolder()

const PAGE = { id: 'fenster', pageId: 1 }

async function withSandbox(files: number, { alone = true } = {}) {
  const target = fakeShell()
  const own = parts(process.platform as 'win32')
  const git = fakeSandboxGit({ state: { ...CLEAN_STATE, files } })
  const state = vi.fn(async (...given: Parameters<typeof git.state>) => {
    started.order.push('git.stand')
    return git.state(...given)
  })
  const pty = own.pty()
  const beginQuit = vi.fn(() => void started.order.push('terminals.trennen'))
  const composed = compose(
    {
      ...own,
      files: environmentFiles,
      sandbox: { ...own.sandbox, git: { ...git, state }, lock: () => ({ acquire: () => alone, dispose: vi.fn() }) },
      pty: vi.fn(() => ({ ...pty, beginQuit }))
    },
    target.shell
  )
  await settle()
  // Das Fenster zur neuen Sandbox gibt es hier nicht; der Ordner und sein Eintrag in der Liste zählen.
  await Promise.resolve(target.invoke('sandbox.create', PAGE)).catch(() => {})
  const root = join(run.folder, 'Sandboxes')
  const [name] = readdirSync(root).filter((one) => !one.startsWith('.'))
  started.order.length = 0
  return { ...target, own, git, composed, path: join(root, name!) }
}

// Länger als die Fristen von `waitFor` darin zusammen.
describe('Beenden mit Sandbox-Projekten im Zusammenbau', { timeout: 20_000 }, () => {
  it('ohne Fenster hält keine Frage an; Unverändertes geht nach dem Trennen der Terminals und vor dem Rest', async () => {
    const { emit, spy, path } = await withSandbox(0)
    const asked = vi.fn()
    const waits = vi.fn()
    emit('before-quit', { preventDefault: asked })
    emit('will-quit', { preventDefault: waits })
    expect(asked).not.toHaveBeenCalled()
    expect(waits).toHaveBeenCalledOnce()
    await vi.waitFor(() => expect(spy.quit).toHaveBeenCalledOnce(), { timeout: 9_000 })
    expect(existsSync(path)).toBe(false)
    const { order } = started
    expect(order.indexOf('terminals.trennen')).toBe(0)
    expect(order.indexOf('git.stand')).toBeGreaterThan(0)
    expect(order.indexOf('pty.ende')).toBeGreaterThan(order.lastIndexOf('git.stand'))
  })

  it('mit bereitem Fenster, auch der Startseite, hält das Beenden an und sieht nach; ohne Änderungen fragt nichts', async () => {
    const { emit, spy, composed } = await withSandbox(0)
    started.pages = [asContents(createFakeWebContents())]
    const asked = vi.fn()
    emit('before-quit', { preventDefault: asked })
    expect(asked).toHaveBeenCalledOnce()
    await vi.waitFor(() => expect(spy.quit).toHaveBeenCalledOnce(), { timeout: 9_000 })
    expect(started.order).toContain('git.stand')
    composed.dispose()
  })

  it.each(['will-quit', 'session-end'] as const)('ohne Frage bleibt Geändertes (%s)', async (event) => {
    const { emit, spy, path } = await withSandbox(2)
    emit(event, { preventDefault: vi.fn() })
    await vi.waitFor(() => expect(spy.quit).toHaveBeenCalledOnce(), { timeout: 9_000 })
    expect(started.order).toContain('git.stand')
    expect(existsSync(path)).toBe(true)
  })

  it('Text, den nur Minimap hält, bleibt samt Sandbox, auch über das Aufräumen des nächsten Starts', async () => {
    const { emit, spy, own, git, path } = await withSandbox(0)
    const data = createAppData((name) => absolutePath(join(run.folder, name)))
    const draft = { path: 'notiz.md', expected: null, draft: { text: 'Gedanke', baseHash: null } }
    expect(writeMarkdownDraft(data, absolutePath(path), draft)).toHaveProperty('revision')
    emit('will-quit', { preventDefault: vi.fn() })
    await vi.waitFor(() => expect(spy.quit).toHaveBeenCalledOnce(), { timeout: 9_000 })
    expect(existsSync(path)).toBe(true)
    started.order.length = 0
    const next = fakeShell()
    const composed = compose({ ...own, files: environmentFiles, sandbox: { ...own.sandbox, git } }, next.shell)
    const listed = async () => await next.invoke('sandbox.orphans', PAGE)
    await vi.waitFor(async () => expect(await listed()).toMatchObject([{ path }]), { timeout: 5_000 })
    expect(existsSync(path)).toBe(true)
    expect(readMarkdownDraft(data, absolutePath(path), 'notiz.md')).toMatchObject({ draft: { text: 'Gedanke' } })
    composed.dispose()
  })

  it('hält eine andere Instanz die Sperre, fragt und löscht das Beenden nichts', async () => {
    const { emit, spy, path } = await withSandbox(0, { alone: false })
    started.pages = [asContents(createFakeWebContents())]
    emit('before-quit', { preventDefault: vi.fn() })
    emit('will-quit', { preventDefault: vi.fn() })
    await settle()
    expect(started.order).not.toContain('git.stand')
    expect(existsSync(path)).toBe(true)
    expect(spy.quit.mock.calls.length).toBeLessThanOrEqual(1)
  })

  it('ein begonnenes Aufräumen endet, bevor das Beenden selbst löscht', async () => {
    const { composed, own, git, path } = await withSandbox(0)
    composed.dispose()
    // Der nächste Lauf findet sie unverändert; sein stilles Löschen hängt beim Umbenennen.
    let release = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    const { folders } = own.sandbox
    const move = vi.fn(async (...given: Parameters<typeof folders.move>) => {
      await held
      return folders.move(...given)
    })
    const next = fakeShell()
    const pty = own.pty()
    const beginQuit = vi.fn(() => void started.order.push('terminals.trennen'))
    compose(
      {
        ...own,
        files: environmentFiles,
        sandbox: { ...own.sandbox, git, folders: { ...folders, move } },
        pty: vi.fn(() => ({ ...pty, beginQuit }))
      },
      next.shell
    )
    await vi.waitFor(() => expect(move).toHaveBeenCalled(), { timeout: 5_000 })
    started.order.length = 0
    next.emit('will-quit', { preventDefault: vi.fn() })
    await settle()
    expect(started.order).not.toContain('terminals.trennen')
    release()
    await vi.waitFor(() => expect(next.spy.quit).toHaveBeenCalledOnce(), { timeout: 9_000 })
    expect(started.order).toContain('terminals.trennen')
    expect(existsSync(path)).toBe(false)
  })

  it('Alle Fenster zu löscht nichts, solange die App weiterläuft', async () => {
    const { emit, path, composed } = await withSandbox(0)
    emit('window-all-closed')
    await settle()
    expect(existsSync(path)).toBe(true)
    composed.dispose()
  })
})
