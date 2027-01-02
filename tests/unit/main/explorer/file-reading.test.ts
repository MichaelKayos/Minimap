/** Die gespeicherte Prüfung und die einmalige Bildfreigabe gehören dem Besitzer (dateien/93). */
import { expect, it, vi } from 'vitest'
import { absolutePath, entryPath } from '@src/shared/brands'
import { createFileReading } from '@src/main/explorer/file-reading'
import { memoryFiles } from '../../../fakes/memory-files'

const root = absolutePath('/projekt')
const path = entryPath('A.md')
const address = 'https://bilder.example/a.jpg'

function setup() {
  const files = memoryFiles({ 'A.md': 'Datei' })
  const baseHash = files.hash.sha1OfBytes(new TextEncoder().encode('Datei'))
  const readDraft = vi.fn(() => ({ draft: { text: 'Entwurf', revision: '1', baseHash } }))
  const imageNetwork = vi.fn(async () => ({ data: Uint8Array.of(255, 216, 255), mimeType: 'image/jpeg' }))
  const read = createFileReading({
    files,
    host: 'linux',
    editor: { readDraft, confirmations: () => undefined },
    imageNetwork,
    rules: () => ({})
  })
  return {
    owner: read(root, { kind: 'owner' }),
    agent: read(root, { kind: 'external' }),
    hash: files.hash.sha256OfText,
    readDraft,
    imageNetwork
  }
}

it('prüft für Agenten den Dateitext und liest nie den lokalen Entwurf', async () => {
  const { owner, agent, hash, readDraft } = setup()
  const draft = { path, version: hash('Entwurf') }
  expect(await agent.reviewSource(draft)).toBeNull()
  expect(await agent.reviewSource({ path, version: hash('Datei') })).toBe('Datei')
  expect(readDraft).not.toHaveBeenCalled()
  expect(await owner.reviewSource(draft)).toBe('Entwurf')
})

it('lässt nur den Besitzer einmalig ein Bild freigeben', async () => {
  const { owner, agent, imageNetwork } = setup()
  expect(await agent.externalImage({ address, once: true })).toEqual({ reason: 'human-only' })
  expect(await agent.externalImage({ address, once: false })).toEqual({ reason: 'approval' })
  expect(imageNetwork).not.toHaveBeenCalled()
  expect(await owner.externalImage({ address, once: true })).toMatchObject({ mimeType: 'image/jpeg' })
  expect(imageNetwork).toHaveBeenCalledOnce()
})
