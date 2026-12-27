/**
 * Einstellungen › Ordner (ADR 0038): `ENVIRONMENT.md` mit Stand als Wort; Anlegen und Speichern schreiben erst nach
 * der Bestätigung im Diff, gegen den gelesenen Stand. Ohne Klick geht kein `environmentFile.save` hinaus.
 */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { absolutePath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import type { EnvironmentFileState } from '@src/shared/environment-file/model'
import { lineDiff } from '@src/shared/util/line-diff'
import SettingsEnvironmentFile from '@src/renderer/src/components/environment-file/SettingsEnvironmentFile.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'

const VALID = {
  state: 'valid',
  fields: {
    name: 'Nordlicht',
    docs: { product: 'PRODUCT.md' },
    backlog: '.scratch',
    whiteboards: null,
    setup: ['npm install']
  },
  invalid: [],
  version: 'v1'
} satisfies EnvironmentFileState

async function section(state: EnvironmentFileState) {
  const api = createFakeApi()
  api.answer(contract.environmentFile.proposal, () => ({ ...VALID.fields, name: 'nordlicht' }))
  api.answer(contract.environmentFile.preview, () => ({ diff: lineDiff('', 'name: x\n') }))
  api.answer(contract.environmentFile.save, () => ({ ok: true }))
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'nordlicht', path: absolutePath('/code/nordlicht') }
  const mounted = mountWithApp(SettingsEnvironmentFile, { api, pinia, attach: true })
  await flushPromises()
  api.emit('environmentFile.state', { revision: 1, state })
  await flushPromises()
  return mounted
}

describe('Einstellungen › Ordner › ENVIRONMENT.md', () => {
  it('beobachtet beim Erscheinen und zeigt den Stand als Wort', async () => {
    const { wrapper, api } = await section({ state: 'invalid', problem: 'no-head', version: 'v1' })
    expect(api.environmentFile.watch).toHaveBeenCalledTimes(1)
    expect(wrapper.get('[data-state]').text()).toBe('ungültig: ohne Frontmatter')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('ein älterer Stand zählt nicht', async () => {
    const { wrapper, api } = await section(VALID)
    api.emit('environmentFile.state', { revision: 1, state: { state: 'missing' } })
    await flushPromises()
    expect(wrapper.get('[data-state]').text()).toBe('gültig')
  })

  it('fehlt die Datei: Anlegen zeigt den Diff mit dem Vorschlag und schreibt erst nach Bestätigung', async () => {
    const { wrapper, api } = await section({ state: 'missing' })
    await wrapper.get('.settings-line button').trigger('click')
    await flushPromises()
    expect(api.environmentFile.preview).toHaveBeenCalledWith({
      fields: { ...VALID.fields, name: 'nordlicht' },
      version: null
    })
    expect(api.environmentFile.save).not.toHaveBeenCalled()
    await wrapper.get('.mcp-diff-dialog .actions .button:not(.quiet)').trigger('click')
    await flushPromises()
    expect(api.environmentFile.save).toHaveBeenCalledWith({
      fields: { ...VALID.fields, name: 'nordlicht' },
      version: null
    })
  })

  it('Speichern geht gegen den gelesenen Stand; Verwerfen stellt die Felder wieder her', async () => {
    const { wrapper, api } = await section(VALID)
    const name = wrapper.get<HTMLInputElement>('input[name="name"]')
    expect(name.element.value).toBe('Nordlicht')
    await name.setValue('Polarlicht')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.environmentFile.preview).toHaveBeenCalledWith({
      fields: { ...VALID.fields, name: 'Polarlicht' },
      version: 'v1'
    })
    await wrapper.get('.mcp-diff-dialog .actions .button.quiet').trigger('click')
    await flushPromises()
    expect(api.environmentFile.save).not.toHaveBeenCalled()
    await wrapper.get('.actions .button.quiet').trigger('click')
    expect(name.element.value).toBe('Nordlicht')
  })

  it('der Speicherort der Whiteboards steht unter dem Backlog; ein ungültiger heißt so', async () => {
    const { wrapper, api } = await section({ ...VALID, invalid: ['whiteboards'] })
    const names = wrapper.findAll('input').map((input) => input.attributes('name'))
    expect(names.slice(0, 3)).toEqual(['name', 'backlog', 'whiteboards'])
    expect(wrapper.text()).toContain('Whiteboards (ungültig)')
    await wrapper.get('input[name="whiteboards"]').setValue('docs/Skizzen')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.environmentFile.preview).toHaveBeenCalledWith({
      fields: { ...VALID.fields, whiteboards: 'docs/Skizzen' },
      version: 'v1'
    })
  })

  it('ein neuer Stand von außen ersetzt einen geänderten Entwurf nicht', async () => {
    const { wrapper, api } = await section(VALID)
    await wrapper.get('input[name="backlog"]').setValue('tickets')
    api.emit('environmentFile.state', {
      revision: 2,
      state: { ...VALID, fields: { ...VALID.fields, name: 'Anders' }, version: 'v2' }
    })
    await flushPromises()
    expect(wrapper.get<HTMLInputElement>('input[name="backlog"]').element.value).toBe('tickets')
    expect(wrapper.get<HTMLInputElement>('input[name="name"]').element.value).toBe('Nordlicht')
  })

  it('ein geänderter Entwurf speichert gegen seinen eigenen Stand, nicht gegen einen neueren von außen', async () => {
    const { wrapper, api } = await section(VALID)
    await wrapper.get('input[name="backlog"]').setValue('tickets')
    api.emit('environmentFile.state', {
      revision: 2,
      state: { ...VALID, fields: { ...VALID.fields, name: 'Anders' }, version: 'v2' }
    })
    await flushPromises()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.environmentFile.preview).toHaveBeenCalledWith({
      fields: { ...VALID.fields, backlog: 'tickets' },
      version: 'v1'
    })
  })

  it('ein Stand, der dem Entwurf entspricht, wird sein neuer Stand (nach dem eigenen Speichern)', async () => {
    const { wrapper, api } = await section(VALID)
    await wrapper.get('input[name="backlog"]').setValue('tickets')
    api.emit('environmentFile.state', {
      revision: 2,
      state: { ...VALID, fields: { ...VALID.fields, backlog: 'tickets' }, version: 'v2' }
    })
    await flushPromises()
    await wrapper.get('input[name="name"]').setValue('Polarlicht')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.environmentFile.preview).toHaveBeenLastCalledWith({
      fields: { ...VALID.fields, backlog: 'tickets', name: 'Polarlicht' },
      version: 'v2'
    })
  })

  it('beim Verschwinden meldet der Abschnitt die Beobachtung ab', async () => {
    const { wrapper, api } = await section(VALID)
    wrapper.unmount()
    expect(api.environmentFile.unwatch).toHaveBeenCalledTimes(1)
  })

  it('ohne offenen Ordner nur das Wort', async () => {
    const api = createFakeApi()
    const pinia = createPinia()
    setActivePinia(pinia)
    const { wrapper } = mountWithApp(SettingsEnvironmentFile, { api, pinia })
    await flushPromises()
    expect(wrapper.text()).toBe('Kein Ordner offen')
  })
})
