import { describe, expect, it } from 'vitest'
import type { DialogPreset } from '@src/renderer/src/sessions/dialog-preset'
import { designSystemRequest, type DesignSystemStart } from '@src/renderer/src/studio/design-system-start'
import { designSystems } from '@src/shared/i18n/de/studio-design-systems'
import { mountDialog, type Mounted } from './new-session-dialog-fakes'

const id = 'ds-01m9kz00000000000a'

function presetFor(from: DesignSystemStart['from'], name: string): DialogPreset {
  const start = { id, from }
  return {
    name,
    prompt: designSystemRequest(start, name, '', designSystems.start),
    prototype: 'pr-01m9kz00000000000a',
    createPrototype: true,
    designSystem: start
  }
}

const nameField = (wrapper: Mounted) => wrapper.get('input[type="text"]')
const request = (wrapper: Mounted) => wrapper.findAll('textarea').at(-1)!
const edited = (wrapper: Mounted) => wrapper.find('[data-request-edited]')

describe('Neue Session für ein Designsystem (design-systems/06, D8, D21)', () => {
  it('„Aus Beschreibung“: Name zuerst im Fokus, Beschreibung und Startauftrag, der beiden folgt', async () => {
    const { wrapper } = await mountDialog(presetFor('describe', 'Neues Designsystem'))
    expect(wrapper.text()).toContain('Designsystem aus Beschreibung')
    expect(nameField(wrapper).attributes('autofocus')).toBeDefined()
    expect(request(wrapper).attributes('autofocus')).toBeUndefined()
    expect(wrapper.text()).toContain('Startauftrag')
    expect(edited(wrapper).exists()).toBe(false)

    await nameField(wrapper).setValue('Abendmodus')
    await wrapper.get('[data-design-description]').setValue('Dunkel und ruhig.')
    const text = (request(wrapper).element as HTMLTextAreaElement).value
    expect(text).toContain('„Abendmodus“')
    expect(text).toContain(`.minimap/studio/design-systems/${id}/DESIGN.md`)
    expect(text.endsWith('Dunkel und ruhig.')).toBe(true)
    expect(edited(wrapper).exists()).toBe(false)
    wrapper.unmount()
  })

  it('von Hand geändert heißt der Auftrag „angepasst“ und folgt nicht mehr', async () => {
    const { wrapper } = await mountDialog(presetFor('derive', 'Projektstil'))
    expect(wrapper.text()).toContain('Designsystem aus dem Projekt')
    expect(wrapper.find('[data-design-description]').exists()).toBe(false)
    await request(wrapper).setValue('Mein eigener Auftrag')
    expect(edited(wrapper).text()).toBe('angepasst')
    await nameField(wrapper).setValue('Anders')
    expect((request(wrapper).element as HTMLTextAreaElement).value).toBe('Mein eigener Auftrag')
    wrapper.unmount()
  })
})
