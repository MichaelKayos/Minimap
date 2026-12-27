import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { providerId } from '@src/shared/sessions/native-values'
import type { NativeAgentProvider } from '@src/main/ports/native-agent-provider'
import { nativeFolderCatalog } from '@src/main/sessions/native-folder-catalog'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'

const root = absolutePath('/repo')
const claude = parse(providerId, 'claude')
const codex = parse(providerId, 'codex')

function catalog(options: { permitted?: boolean; claudeSkills?: boolean } = {}) {
  const projectSkills = vi.fn(async () => ({ value: ['review'], versions: [{ id: 'review', version: 'v1' }] }))
  const first: NativeAgentProvider = {
    ...fakeNativeProvider('complete', 'claude'),
    ...(options.claudeSkills === false ? {} : { projectSkills })
  }
  const second = fakeNativeProvider('complete', 'codex')
  const providers = [first, second]
  const list = vi.fn(async () => [{ kind: 'file' as const, name: 'README.md' }])
  const tested = nativeFolderCatalog(
    (id) => providers.find((item) => item.id === id),
    () => providers,
    () => () => options.permitted ?? true,
    { list, readText: vi.fn() }
  )
  return { tested, projectSkills, list }
}

describe('nativeFolderCatalog', () => {
  it('listet die Dateien im Ordner der Umgebung ohne Session', async () => {
    const { tested, list } = catalog()
    expect(await tested.folderFiles(root, claude)).toEqual({ value: ['README.md'] })
    expect(list).toHaveBeenCalledWith(root, '')
  })

  it('liefert die Skills des Projekts mit ihren Versionen', async () => {
    const { tested, projectSkills } = catalog()
    expect(await tested.folderSkills(root, claude)).toEqual({
      value: ['review'],
      versions: [{ id: 'review', version: 'v1' }]
    })
    expect(projectSkills).toHaveBeenCalledWith(root)
  })

  it('nimmt die Skills des Projekts eines anderen Anbieters, wenn der gewählte ohne Session keine kennt', async () => {
    const { tested, projectSkills } = catalog()
    expect(await tested.folderSkills(root, codex)).toEqual(expect.objectContaining({ value: ['review'] }))
    expect(projectSkills).toHaveBeenCalledWith(root)
  })

  it('meldet fehlende Quelle, fremden Anbieter und fehlende Freigabe als Grund', async () => {
    expect(await catalog({ claudeSkills: false }).tested.folderSkills(root, codex)).toEqual({ reason: 'unsupported' })
    expect(await catalog().tested.folderFiles(root, parse(providerId, 'other'))).toEqual({ reason: 'unsupported' })
    const blocked = catalog({ permitted: false })
    expect(await blocked.tested.folderFiles(root, claude)).toEqual({ reason: 'permission-required' })
    expect(await blocked.tested.folderSkills(root, claude)).toEqual({ reason: 'permission-required' })
    expect(blocked.list).not.toHaveBeenCalled()
    expect(blocked.projectSkills).not.toHaveBeenCalled()
  })
})
