/** Der Haken für den Standard-Skill `minimap-tickets` in „Projekt einrichten …“ (setup-onboarding/07). */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { de } from '@src/shared/i18n/de'
import type { SetupPlan, SetupPlanItem } from '@src/shared/setup/model'
import SetupDialog from '@src/renderer/src/components/setup/SetupDialog.vue'

const base: SetupPlanItem[] = [
  { path: 'AGENTS.md', kind: 'content', action: 'create' },
  { path: '.scratch', kind: 'folder', action: 'create' }
]
const skill: SetupPlanItem[] = [
  { path: '.claude/skills/minimap-tickets', kind: 'skill', action: 'create' },
  { path: '.agents/skills/minimap-tickets', kind: 'skill', action: 'skip' }
]
const plan = (input: { ticketsSkill?: boolean | undefined }): SetupPlan => ({
  kind: 'ready',
  root: '.scratch',
  rootLocked: false,
  agentFile: 'AGENTS.md',
  items: input.ticketsSkill ? [...base, ...skill] : base
})

async function mountDialog() {
  const mounted = mountWithApp(SetupDialog, {
    props: { environmentName: 'Ostlicht' },
    attach: true,
    api: {
      setup: {
        plan: (input) => Promise.resolve(plan(input)),
        run: () => Promise.resolve({ kind: 'done', created: [], initPrompt: '' })
      }
    }
  })
  await flushPromises()
  return mounted
}

describe('SetupDialog: Standard-Skill minimap-tickets', () => {
  it('ist nicht vorbelegt und schickt ohne Haken nichts dafür mit', async () => {
    const { wrapper, api } = await mountDialog()
    const box = wrapper.get<HTMLInputElement>('.tickets-skill input[type="checkbox"]')
    expect(box.element.checked).toBe(false)
    expect(wrapper.get('.tickets-skill label').text()).toBe(de.setup.dialog.ticketsSkill)
    expect(wrapper.find('.tickets-skill ul.plan').exists()).toBe(false)
    expect(wrapper.find('.tickets-skill .group-count').exists()).toBe(false)
    expect(api.setup.plan).toHaveBeenCalledWith({ language: 'de' })
    await wrapper.get('.session-choice input').setValue(false)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.setup.run).toHaveBeenCalledWith({ root: '.scratch', language: 'de' })
    wrapper.unmount()
  })

  it('zeigt mit Haken die Ordner des Skills und schickt den Haken beim Einrichten mit', async () => {
    const { wrapper, api } = await mountDialog()
    await wrapper.get('.tickets-skill input[type="checkbox"]').setValue(true)
    await flushPromises()
    expect(api.setup.plan).toHaveBeenLastCalledWith({ root: '.scratch', language: 'de', ticketsSkill: true })
    expect(wrapper.findAll('.tickets-skill ul.plan > li').map((row) => row.text())).toEqual([
      '.claude/skills/minimap-tickets/Claude Codewird angelegt',
      '.agents/skills/minimap-tickets/Codex · Gemini · weitereist da, bleibt unverändert'
    ])
    expect(wrapper.get('.tickets-skill .group-count').text()).toBe('1 neu')
    // Die Ordner stehen nur beim Haken, nicht in den Gruppen darüber.
    expect(wrapper.find('.plan-groups').text()).not.toContain('minimap-tickets')
    await wrapper.get('.session-choice input').setValue(false)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.setup.run).toHaveBeenCalledWith({ root: '.scratch', language: 'de', ticketsSkill: true })
    wrapper.unmount()
  })

  it('nimmt den Haken wieder heraus und plant ohne die Ordner', async () => {
    const { wrapper, api } = await mountDialog()
    const box = wrapper.get('.tickets-skill input[type="checkbox"]')
    await box.setValue(true)
    await flushPromises()
    await box.setValue(false)
    await flushPromises()
    expect(api.setup.plan).toHaveBeenLastCalledWith({ root: '.scratch', language: 'de' })
    expect(wrapper.find('.tickets-skill ul.plan').exists()).toBe(false)
    wrapper.unmount()
  })
})
