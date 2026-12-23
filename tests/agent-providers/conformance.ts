import { assert, describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { createProviderRegistry } from '@src/main/providers'
import type { ProviderInstance } from '@src/main/ports/provider-instance'
import { absolutePath } from '@src/shared/brands'
import { providerOffer } from '@src/shared/sessions/provider-offer'
import { instanceId } from '@src/shared/sessions/provider-target'

type Factory = (terminalAvailable: boolean) => ProviderInstance

function register(instance: ProviderInstance) {
  const registry = createProviderRegistry()
  expect(registry.register(instance)).toEqual({ value: true })
  return { registry, id: v.parse(instanceId, instance.instanceId) }
}

/** Die Fabrik liefert je Test eine eigene Instanz mit denselben Modulen. */
export function providerConformance(name: string, create: Factory) {
  const instance = create(true)
  if (instance.terminal?.strategy === 'direct') directConformance(name, create)
  if (instance.native) nativeConformance(name, create)
}

/** Die Probe darf keinen Prozess starten. Auch launch liefert nur den Befehl für den PTY-Port. */
export function directConformance(name: string, create: Factory) {
  function setup(available: boolean) {
    const instance = create(available)
    const terminal = instance.terminal
    assert(terminal?.strategy === 'direct')
    vi.spyOn(terminal, 'launch')
    const { registry, id } = register(instance)
    const target = { instanceId: id, kind: 'terminal' } as const
    return { registry, target, terminal, native: instance.native }
  }

  describe(name, () => {
    it('bietet den Direktstart unter derselben Identität ohne Auftrag an', async () => {
      const { registry, target, terminal } = setup(true)
      expect(registry.targets()).toContainEqual(target)
      const reply = v.parse(providerOffer, await registry.offer(target))
      expect(reply).toMatchObject({ value: { target, state: 'ready', actions: ['start'], options: { profiles: [] } } })
      expect(terminal.launch).not.toHaveBeenCalled()
    })

    it('bestätigt jedes gemeldete Modell mit seinen Aufwänden und sperrt fremde Werte', async () => {
      const { registry, target, terminal } = setup(true)
      const reply = await registry.offer(target)
      assert('value' in reply)
      for (const { id: model, efforts } of reply.value.options.models) {
        for (const options of [{ model }, ...efforts.map((effort) => ({ model, effort }))]) {
          expect(await registry.offer({ ...target, options })).toEqual(reply)
          expect(await terminal.launch(absolutePath('/projekt'), options)).toHaveProperty('value')
        }
        const options = { model, effort: 'fremd' }
        expect(await registry.offer({ ...target, options })).toEqual({ reason: 'invalid-options' })
        expect(await terminal.launch(absolutePath('/projekt'), options)).toHaveProperty('reason')
      }
      expect(await registry.offer({ ...target, options: { model: 'fremd' } })).toEqual({ reason: 'invalid-options' })
    })

    it('liefert für den Start nur einen PTY-Befehl ohne Attach-ID', async () => {
      const { terminal } = setup(true)
      const reply = await terminal.launch(absolutePath('/projekt'), {})
      expect(reply).toEqual({
        value: {
          file: expect.stringMatching(/\S/),
          args: expect.any(Array),
          env: expect.any(Object),
          startMarker: expect.toSatisfy((value: unknown) => value === null || typeof value === 'string')
        }
      })
    })

    it('meldet den Ausfall bei der Probe und beim Start ohne Erfolgsdaten', async () => {
      const { registry, target, terminal, native } = setup(false)
      expect(await registry.offer(target)).toEqual({ reason: 'unavailable' })
      expect(terminal.launch).not.toHaveBeenCalled()
      expect(await terminal.launch(absolutePath('/projekt'), {})).toEqual({ reason: 'unavailable' })
      if (native) {
        const chat = { ...target, kind: 'native' } as const
        expect(await registry.offer(chat)).toMatchObject({ value: { target: chat, state: 'ready' } })
      }
    })
  })
}

function nativeConformance(name: string, create: Factory) {
  function setup() {
    const instance = create(true)
    const { native, terminal } = instance
    assert(native)
    const { registry, id } = register(instance)
    const target = { instanceId: id, kind: 'native' } as const
    return { registry, target, native, terminal }
  }

  describe(name + ' · Chat', () => {
    it('prüft den Chat ohne Anmeldung, Öffnen oder Auftrag', async () => {
      const { registry, target, native } = setup()
      const signIn = vi.spyOn(native, 'signIn')
      const open = vi.spyOn(native, 'open')
      const start = vi.spyOn(native, 'start')
      expect(registry.targets()).toContainEqual(target)
      const reply = v.parse(providerOffer, await registry.offer(target))
      expect(reply).toMatchObject({ value: { target, state: 'ready', actions: ['start'] } })
      expect(signIn).not.toHaveBeenCalled()
      expect(open).not.toHaveBeenCalled()
      expect(start).not.toHaveBeenCalled()
    })

    it('bestätigt die gemeldeten Modelle, Aufwände und zulässigen Profile', async () => {
      const { registry, target, native } = setup()
      const capabilities = await native.capabilities()
      assert('value' in capabilities)
      const { models, profiles, features } = capabilities.value
      const reply = await registry.offer(target)
      assert('value' in reply)
      expect(reply.value.options.models).toEqual(models)
      for (const profile of profiles) {
        // Ohne Shell (Ollama, ollama-integration/06) braucht die Einzelfreigabe keine Befehlsfreigabe.
        const commands = features['command-approval']
        const allowed =
          profile === 'read-only' ||
          ((commands === 'confirmed' || commands === 'unsupported') && features['file-approval'] === 'confirmed')
        expect(reply.value.options.profiles.includes(profile)).toBe(allowed)
        for (const { id: model, efforts } of models) {
          for (const effort of [null, ...efforts, 'fremd']) {
            const result = await registry.offer({ ...target, options: { model, effort, profile } })
            expect(result).toEqual(allowed && effort !== 'fremd' ? reply : { reason: 'invalid-options' })
          }
        }
      }
    })

    it('meldet den Ausfall des Chats und lässt das vorhandene Terminal verfügbar', async () => {
      const { registry, target, native, terminal } = setup()
      vi.spyOn(native, 'capabilities').mockResolvedValue({ reason: 'connection-lost' })
      expect(await registry.offer(target)).toEqual({ reason: 'connection-lost' })
      if (terminal?.strategy === 'direct') {
        const cli = { ...target, kind: 'terminal' } as const
        expect(await registry.offer(cli)).toMatchObject({ value: { target: cli, state: 'ready' } })
        expect(await terminal.launch(absolutePath('/projekt'), {})).toHaveProperty('value')
      }
    })
  })
}
