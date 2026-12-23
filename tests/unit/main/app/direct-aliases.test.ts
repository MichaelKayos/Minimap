import { jsonDirectBindings } from '@src/main/adapters/app-data/direct-bindings'
import { it, expect } from 'vitest'
import { memoryAppData } from '@tests/fakes/app-data'
import { sid } from '@tests/fakes/session-id'
import { createSessionOwnership } from '@src/main/providers'
import { directAliases } from '@src/main/app/direct-aliases'

it('behält Verweise nach dem Neustart und sperrt beide IDs für weitere Schreiber', () => {
  const { appData } = memoryAppData()
  const ownership = createSessionOwnership()
  const local = sid('minimap')
  const remote = sid('conversation')
  const lease = ownership.reserve(local)!
  const aliases = directAliases(jsonDirectBindings(appData), ownership)
  expect(aliases.forInstance('gemini').bind(local, remote)).toBe(true)
  expect(ownership.reserve(remote)).toBeUndefined()
  expect(aliases.forInstance('gemini').bind(local, sid('other'))).toBe(false)
  expect(aliases.forInstance('gemini').bind(sid('other'), remote)).toBe(false)
  expect(aliases.forInstance('other').local(remote)).toBe(remote)
  lease.release(true)
  const next = createSessionOwnership()
  const restored = directAliases(jsonDirectBindings(appData), next)
  expect(restored.isAlias(remote)).toBe(true)
  expect(restored.providerOf(local)).toBe('gemini')
  expect(restored.forInstance('gemini').local(remote)).toBe(local)
  expect(restored.forInstance('gemini').remote(local)).toBe(remote)
  expect(next.reserve(remote)).toBeDefined()
  expect(next.reserve(local)).toBeUndefined()
})

it('übernimmt kein anderweitig reserviertes Gespräch', () => {
  const { appData } = memoryAppData()
  const ownership = createSessionOwnership()
  const id = sid('busy')
  ownership.reserve(id)
  const aliases = directAliases(jsonDirectBindings(appData), ownership)
  expect(aliases.forInstance('gemini').bind(sid('new'), id)).toBe(false)
  expect(aliases.isAlias(id)).toBe(false)
})

it('veröffentlicht nach einem konkurrierenden Eintrag keine falsche Zuordnung', () => {
  const { appData } = memoryAppData()
  const profile = jsonDirectBindings(appData)
  const first = directAliases(profile, createSessionOwnership())
  const second = directAliases(profile, createSessionOwnership())
  const remote = sid('thread')
  const owner = sid('eins')
  expect(first.forInstance('gemini').bind(owner, remote)).toBe(true)
  expect(second.forInstance('gemini').bind(sid('zwei'), remote)).toBe(false)
  expect(second.isAlias(remote)).toBe(false)
  expect(directAliases(profile, createSessionOwnership()).forInstance('gemini').local(remote)).toBe(owner)
})
