/**
 * Der Platz für den Hash der Leitlinien einer Fassung (erweiterungen/31): Ohne Angebot der Assistenten hat eine
 * Fassung keinen Hash; mit dem Angebot liest das Studio ihn dort, und zurückgenommen wieder keinen.
 */
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createIdeaGuidance } from '@src/main/ipc/plugins/design-studio/guidance'
import { memoryFiles } from '@tests/fakes/memory-files'

const root = absolutePath('/projekt')
const files = memoryFiles({})

describe('Hash der Leitlinien aus den Assistenten (erweiterungen/31)', () => {
  it('ohne Angebot null, mit Angebot der Hash, zurückgenommen wieder null', async () => {
    const guidance = createIdeaGuidance()
    expect(await guidance.of(files, root, 'idee.html', 'marke')).toBeNull()
    const offer = guidance.offer(async (_files, _root, path, designSystem) => `${path}:${designSystem}`)
    expect(await guidance.of(files, root, 'idee.html', 'marke')).toBe('idee.html:marke')
    offer.dispose()
    expect(await guidance.of(files, root, 'idee.html', 'marke')).toBeNull()
  })
})
