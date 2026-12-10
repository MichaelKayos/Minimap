import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { feature, snapshot, ticket } from '@tests/unit/builders'
import type { DialogPreset } from '@src/renderer/src/sessions/dialog-preset'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import NewSessionDialog from '@src/renderer/src/components/dialogs/NewSessionDialog.vue'

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const features = [feature({ id: 'alpha', title: 'Alpha' }), feature({ id: 'beta', title: 'Beta' })]
const tickets = [
  ticket({ feature: 'alpha', number: '01', title: 'Erstes', path: '.scratch/alpha/issues/01-erstes.md' }),
  ticket({ feature: 'beta', number: '02', title: 'Zweites', path: '.scratch/beta/issues/02-zweites.md' })
]

/** Der Dialog mit einem Board aus zwei Features; `withBoard: false` ohne Feature. */
async function mountDialog(preset?: DialogPreset, withBoard = true) {
  const { wrapper, pinia } = mountWithApp(NewSessionDialog, {
    props: { preset },
    attach: true,
    api: {
      newSession: {
        form: () => Promise.resolve({ choices: { folder: '' } }),
        folders: () => Promise.resolve({ folders: ['src'], truncated: false }),
        claudeDefaults: () => Promise.resolve({}),
        resetChoices: () => Promise.resolve()
      },
      app: { environment: () => Promise.resolve({ name: 'Projekt' }) as never }
    }
  })
  mounted = wrapper
  useWorkflowStateStore(pinia).snapshot = snapshot(withBoard ? { features, tickets } : { features: [] })
  await flushPromises()
  return wrapper
}

const linkField = (wrapper: VueWrapper) => wrapper.find('input[aria-label="Verknüpfen mit"]')

async function start(wrapper: VueWrapper) {
  await wrapper.get('button.start').trigger('click')
  return wrapper.emitted('start')
}

describe('NewSessionDialog: Verknüpfen mit (sessions/60)', () => {
  it('zeigt das Feld ohne Ticket-Vorgabe, nicht ohne laufendes Feature und nicht mit Ticket', async () => {
    expect(linkField(await mountDialog()).exists()).toBe(true)
    mounted!.unmount()
    expect(linkField(await mountDialog(undefined, false)).exists()).toBe(false)
    mounted!.unmount()
    const ticketPreset: DialogPreset = {
      name: '',
      prompt: '',
      ticket: { path: tickets[0]!.path, label: '#01', defaultMove: false, alreadyLinked: false }
    }
    expect(linkField(await mountDialog(ticketPreset)).exists()).toBe(false)
  })

  it('startet ohne Wahl ohne Verknüpfung', async () => {
    const wrapper = await mountDialog()
    expect((linkField(wrapper).element as HTMLInputElement).placeholder).toBe('Nichts')
    expect((await start(wrapper))![0]![1]).toBeUndefined()
  })

  it('zeigt die Liste nach Feature gruppiert und verknüpft mit dem gewählten Ticket ohne Spaltenwechsel', async () => {
    const wrapper = await mountDialog()
    const field = linkField(wrapper)
    await field.trigger('focus')
    await field.trigger('click')
    const options = wrapper.findAll('[role="option"]')
    expect(options.map((option) => option.text())).toEqual([
      'Alpha',
      expect.stringContaining('#01'),
      'Beta',
      expect.stringContaining('#02')
    ])
    expect(options.map((option) => option.classes('feature'))).toEqual([true, false, true, false])
    expect(wrapper.findAll('.group')).toHaveLength(0)
    await field.setValue('#02')
    await field.trigger('keydown', { key: 'Enter' })
    expect((field.element as HTMLInputElement).value).toBe('Beta #02 Zweites')
    expect((await start(wrapper))![0]![1]).toEqual({ path: '.scratch/beta/issues/02-zweites.md' })
  })

  it('verknüpft mit dem Feature per Klick auf seine Zeile', async () => {
    const wrapper = await mountDialog()
    await linkField(wrapper).trigger('focus')
    await linkField(wrapper).trigger('click')
    await wrapper.get('#link-hit-0').trigger('click')
    expect((linkField(wrapper).element as HTMLInputElement).value).toBe('Alpha')
    expect((await start(wrapper))![0]![1]).toEqual({ feature: 'alpha' })
  })

  it('übernimmt das Feature aus dem Board, und „Verknüpfung entfernen“ startet ohne', async () => {
    const wrapper = await mountDialog({ name: '', prompt: '', link: { feature: 'beta' } })
    expect((linkField(wrapper).element as HTMLInputElement).value).toBe('Beta')
    await wrapper.get('button[aria-label="Verknüpfung entfernen"]').trigger('click')
    expect((await start(wrapper))![0]![1]).toBeUndefined()
  })

  it('schließt mit Esc nur die Liste, nicht den Dialog', async () => {
    const wrapper = await mountDialog()
    const field = linkField(wrapper)
    await field.trigger('focus')
    await field.trigger('click')
    const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    field.element.dispatchEvent(esc)
    await flushPromises()
    expect(esc.defaultPrevented).toBe(true)
    expect(wrapper.find('#link-hits').exists()).toBe(false)
    expect(wrapper.emitted('cancel')).toBeUndefined()
  })

  it('startet nicht, solange getippter Text nichts trifft', async () => {
    const wrapper = await mountDialog()
    const field = linkField(wrapper)
    await field.trigger('focus')
    await field.setValue('gibt es nicht')
    expect(await start(wrapper)).toBeUndefined()
    expect(field.attributes('aria-invalid')).toBe('true')
  })
})
