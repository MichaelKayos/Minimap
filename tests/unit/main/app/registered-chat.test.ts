/** Chats weiterer Konten (mehrere-konten/04): Ihr Anbieter kommt erst zur Laufzeit und kann wieder gehen. */
import { expect, it } from 'vitest'
import { parse } from 'valibot'
import { createProviderRegistry } from '@src/main/providers'
import { registeredChat } from '@src/main/app/provider-registry'
import { providerId } from '@src/shared/sessions/native-values'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'

const further = 'claude:8d5f3b8e-6a3c-4f43-9d0b-0f6f8f5a1c11'

it('nimmt ein später eingetragenes Konto an und lehnt es nach dem Entfernen ab', () => {
  const registry = createProviderRegistry()
  registry.register({ instanceId: 'codex', native: fakeNativeProvider('complete', 'codex') })
  const chat = registeredChat(registry, 'codex', () => true)
  const use = { instanceId: further, kind: 'native' as const }
  expect(chat.later(further)).toBeUndefined()
  expect(chat.allows('/repo', use)).toBe(false)
  const native = fakeNativeProvider('complete', further)
  registry.register({ instanceId: further, native })
  expect(chat.later(further)).toBe(native)
  expect(chat.others).not.toContain(native)
  expect(chat.allows('/repo', use)).toBe(true)
  registry.unregister(further)
  expect(chat.allows('/repo', use)).toBe(false)
  // Ein fester Anbieter kommt nie auf diesem Weg.
  expect(chat.later(parse(providerId, 'codex'))).toBeUndefined()
})
