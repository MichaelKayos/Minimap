/**
 * Die Vertrauensfrage im Fenster (erweiterungen/11, Q7): Beim Öffnen eines Ordners mit Erweiterungen, denen nicht
 * vertraut wird, fragt das Fenster einmal; nach „Nicht starten“ nicht wieder für denselben Inhalt, nach einer Änderung
 * schon. „Vertrauen und starten“ vertraut genau den Hashes, nach denen gefragt wurde. Zurücknehmen fragt nicht sofort.
 */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { useExtensionTrustStore } from '@src/renderer/src/stores/extension-trust'
import { fakeApi } from '../../../api-module'

const manifest = (id: string) => ({
  id,
  name: id,
  version: '1.0.0',
  minAppVersion: '0.1.0',
  renderer: 'dist/renderer.js',
  messages: { en: {} }
})

const hashA = 'a'.repeat(64)
const hashB = 'b'.repeat(64)
type State = { kind: 'ready' } | { kind: 'untrusted'; change?: 'new' | 'changed' }
type Listed = { id: string; state: State; hash: string }
let listed: Listed[]
let api: ReturnType<typeof fakeApi>

const folder = (id: string, hash: string, state: State = { kind: 'untrusted' }): Listed => ({ id, state, hash })

beforeEach(() => {
  setActivePinia(createPinia())
  api = fakeApi()
  listed = [folder('team', hashA), folder('linter', hashB)]
  api.answer(contract.userExtensions.list, () =>
    listed.map((one) => ({ place: 'folder' as const, manifest: manifest(one.id), ...one }))
  )
  api.answer(contract.userExtensions.trust, () => ({ saved: true }))
  api.answer(contract.userExtensions.revokeTrust, () => ({ saved: true }))
})

describe('useExtensionTrustStore (erweiterungen/11)', () => {
  it('fragt beim Öffnen nach allen, denen nicht vertraut wird, ohne Marke beim ersten Mal', async () => {
    const trust = useExtensionTrustStore()
    await trust.openFolder()
    expect(trust.asking).toBe(true)
    expect(trust.waiting('de').map(({ id, change }) => ({ id, change }))).toEqual([
      { id: 'team', change: undefined },
      { id: 'linter', change: undefined }
    ])
  })

  it('ohne Erweiterungen, die warten, fragt es nicht', async () => {
    listed = [folder('team', hashA, { kind: 'ready' })]
    const trust = useExtensionTrustStore()
    await trust.openFolder()
    expect(trust.asking).toBe(false)
  })

  it('„Vertrauen und starten“ vertraut genau den gefragten Hashes und liest die Liste neu', async () => {
    const trust = useExtensionTrustStore()
    await trust.openFolder()
    listed = [folder('team', hashA, { kind: 'ready' }), folder('linter', hashB, { kind: 'ready' })]
    await trust.answer(true)
    expect(api.userExtensions.trust).toHaveBeenCalledWith({ hashes: { team: hashA, linter: hashB } })
    expect(trust.asking).toBe(false)
    expect(trust.waiting('de')).toEqual([])
  })

  it('„Nicht starten“: kein Vertrauen, beim nächsten Öffnen nicht wieder; nach einer Änderung schon, mit Marke', async () => {
    const trust = useExtensionTrustStore()
    await trust.openFolder()
    await trust.answer(false)
    expect(api.userExtensions.trust).not.toHaveBeenCalled()
    expect(trust.asking).toBe(false)
    await trust.openFolder()
    expect(trust.asking).toBe(false)
    listed = [folder('team', hashB, { kind: 'untrusted', change: 'changed' }), folder('linter', hashB)]
    await trust.openFolder()
    expect(trust.asking).toBe(true)
    expect(trust.waiting('de').find(({ id }) => id === 'team')?.change).toBe('changed')
  })

  it('der Knopf „Vertrauen…“ fragt auch nach einem Nein', async () => {
    const trust = useExtensionTrustStore()
    await trust.openFolder()
    await trust.answer(false)
    trust.ask()
    expect(trust.asking).toBe(true)
  })

  it('Zurücknehmen: liest neu und fragt nicht sofort wieder', async () => {
    listed = [folder('team', hashA, { kind: 'ready' })]
    const trust = useExtensionTrustStore()
    await trust.openFolder()
    listed = [folder('team', hashA)]
    await trust.revoke()
    expect(api.userExtensions.revokeTrust).toHaveBeenCalledOnce()
    expect(trust.waiting('de').map(({ id }) => id)).toEqual(['team'])
    await trust.openFolder()
    expect(trust.asking).toBe(false)
  })
})
