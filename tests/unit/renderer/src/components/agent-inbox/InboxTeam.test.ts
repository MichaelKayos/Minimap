import { afterEach, describe, it, expect, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { message, snapshot } from '@tests/fakes/inbox-snapshot'
import { useInboxStore } from '@src/renderer/src/stores/inbox'
import { contact, deadEnds, teamCommand, teamConfirmsSave } from '@src/renderer/src/agent-inbox/team'
import InboxTeamDialog from '@src/renderer/src/components/agent-inbox/InboxTeamDialog.vue'

let mounted: VueWrapper | undefined
afterEach(() => mounted?.unmount())

function show(mode: 'team' | 'matrix', full?: string) {
  const data = snapshot([message(1)])
  for (const profile of data.profiles) if (profile.id === full) profile.capabilityProfile = 'full'
  const saveProfile = vi.fn().mockResolvedValue({ ok: true, id: 'reviewer' })
  const previewProfile = vi
    .fn()
    .mockResolvedValue({ ok: true, id: 'reviewer', markdown: '---', approval: 'a'.repeat(64) })
  const openProfile = vi.fn().mockImplementation(async ({ id }) => ({
    ok: true,
    version: 'v1',
    profile: data.profiles.find((p) => p.id === id)
  }))
  const { wrapper, pinia } = mountWithApp(InboxTeamDialog, {
    props: { mode },
    attach: true,
    api: { inbox: { saveProfile, previewProfile, openProfile } }
  })
  mounted = wrapper
  useInboxStore(pinia).snapshot = data
  return { wrapper, saveProfile, previewProfile }
}
describe('Team und Kontakte', () => {
  it('erkennt Kreise ohne Ausgang und unbekannte Kontakte', () => {
    const roster = [
      { id: 'one', targets: ['agent:two'] },
      { id: 'two', targets: ['agent:one'] },
      { id: 'third', targets: ['agent:missing'] }
    ]
    expect([...deadEnds(roster)]).toEqual(['one', 'two', 'third'])
    roster[0]!.targets.push('human:owner')
    expect([...deadEnds(roster)]).toEqual(['third'])
  })
  it('bietet vier Varianten, lässt Rollen ändern und schreibt erst nach Freigabe', async () => {
    const { wrapper, saveProfile, previewProfile } = show('team')
    await flushPromises()
    expect(wrapper.findAll('[name=team] option')).toHaveLength(4)
    await wrapper.get('[name=team]').setValue('development')
    await wrapper.get('[data-member=implementer] input[type=text]').setValue('Umsetzung')
    expect(wrapper.find('[data-member=implementer] [value="agent:implementer"]').exists()).toBe(false)
    await wrapper.get('[data-team-review]').trigger('click')
    await flushPromises()
    expect(previewProfile).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'implementer', fields: expect.objectContaining({ name: 'Umsetzung' }) })
    )
    expect(saveProfile).not.toHaveBeenCalled()
    await wrapper.get('[data-team-apply]').trigger('click')
    await flushPromises()
    expect(saveProfile).toHaveBeenCalledWith(expect.objectContaining({ approval: 'a'.repeat(64) }))
  })
  it('wartet mit „Übernehmen“ auf „Bestätigen“, sobald ein geprüfter Befehl `full` speichert (cli-aufrufe/41)', () => {
    const data = snapshot([message(1)])
    const members = data.profiles.map(contact)
    const commands = members.map((row) => teamCommand(row, members, 'v1'))
    expect(teamConfirmsSave(commands)).toBe(false)
    commands[0]!.fields.capabilityProfile = 'full'
    expect(teamConfirmsSave(commands)).toBe(true)
    commands[0]!.fields.provider = 'mailbox'
    expect(teamConfirmsSave(commands)).toBe(false)
  })
  it('speichert einen Agenten, der schon `full` hat, erst nach „Bestätigen“ an Ort und Stelle', async () => {
    const { wrapper, saveProfile } = show('matrix', 'architekt')
    await flushPromises()
    await wrapper.get('[data-member=architekt] [value="agent:tester"]').setValue(false)
    await wrapper.get('[data-team-review]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-team-apply]').trigger('click')
    await flushPromises()
    const group = wrapper.get('.full-confirmation')
    expect(group.get('.state').text()).toBe('Bestätigung offen')
    expect(document.activeElement).toBe(group.get('.confirm').element)
    // Wie in den übrigen Fußleisten: die ganze Breite, Knöpfe in voller Größe (Live-Prüfung).
    expect(group.classes()).toContain('full')
    expect(group.find('button.small').exists()).toBe(false)
    await group.get('.cancel').trigger('click')
    await flushPromises()
    expect(saveProfile).not.toHaveBeenCalled()
    expect(wrapper.find('.full-confirmation').exists()).toBe(false)
    await wrapper.get('[data-team-apply]').trigger('click')
    await flushPromises()
    await wrapper.get('.full-confirmation .confirm').trigger('click')
    await flushPromises()
    expect(saveProfile).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: 'architekt', fields: expect.objectContaining({ capabilityProfile: 'full' }) })
    )
  })
  it('speichert Änderungen nur am betroffenen Profil und lässt die eigene Adresse aus', async () => {
    const { wrapper, saveProfile } = show('matrix')
    await flushPromises()
    const row = wrapper.get('[data-member=architekt]')
    expect(row.find('[value="agent:architekt"]').exists()).toBe(false)
    await row.get('[value="agent:tester"]').setValue(false)
    await wrapper.get('[data-team-review]').trigger('click')
    await flushPromises()
    expect(saveProfile).not.toHaveBeenCalled()
    await wrapper.get('[data-team-apply]').trigger('click')
    await flushPromises()
    expect(saveProfile).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: 'edit', id: 'architekt', version: 'v1' })
    )
  })
})
