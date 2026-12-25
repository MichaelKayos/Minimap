/**
 * Block „Profile“ im Teil „Aufruf“ (cli-aufrufe/31): Abbildung je Profil des Wegs, Ändern und Zurücksetzen sofort mit
 * Vorschau, keine Rückfrage vor einer Lockerung (Q36), die Wahl „Profil“ auf jedem Weg mit Abbildung (Q37), Modi aus
 * der Abbildung, feste Profile zugeklappt (Q41), `claude.background` fest (Q28) und Ollama nur lesend; gegen den
 * falschen Hauptprozess aus `shared/cli-calls` (`provider-call.testutil.ts`).
 */
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { OLLAMA_TABLE } from '@src/shared/cli-calls/profile-overrides'
import { previewProfiles } from '@src/shared/cli-calls/profile-preview'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import ProviderCallProfiles from '@src/renderer/src/components/settings/ProviderCallProfiles.vue'
import ProviderCallSection from '@src/renderer/src/components/settings/ProviderCallSection.vue'
import { fakeCallsMain } from './provider-call.testutil'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function section(initial: Record<string, PathOverrides> = {}, language: 'de' | 'en' = 'de') {
  const world = fakeCallsMain(initial)
  const result = mountWithApp(ProviderCallSection, { language, api: world.api })
  mounted = result.wrapper
  await flushPromises()
  return { ...result, paths: world.paths }
}

type Wrapper = Awaited<ReturnType<typeof section>>['wrapper']

async function choose(wrapper: Wrapper, selector: string, value: string): Promise<void> {
  await wrapper.get<HTMLSelectElement>(selector).setValue(value)
  await flushPromises()
}

const profile = (wrapper: Wrapper, id: string) => wrapper.get(`.call-profile[data-profile="${id}"]`)
const row = (wrapper: Wrapper, id: string, entry: string) =>
  profile(wrapper, id).get(`[data-entry="${entry}"]:not([data-shell])`)
const shellRow = (wrapper: Wrapper, id: string, entry: string) =>
  profile(wrapper, id).get(`[data-entry="${entry}"][data-shell]`)
const words = (wrapper: Wrapper, id: string) => profile(wrapper, id).get('summary').text()
const line = (wrapper: Wrapper) => wrapper.get('.call-line').text()

describe('Profile im Teil „Aufruf“ (cli-aufrufe/31)', () => {
  it('zeigt je Profil des Wegs seine Abbildung; feste zu, einstellbare offen, full mit Warnung (Q41)', async () => {
    const { wrapper } = await section()
    const shown = wrapper.findAll<HTMLDetailsElement>('.call-profile')
    expect(shown.map((item) => item.attributes('data-profile'))).toEqual(['read-only', 'approval', 'workspace', 'full'])
    expect(shown.map((item) => item.element.open)).toEqual([false, true, true, true])
    expect(words(wrapper, 'read-only')).toContain('fest')
    expect(words(wrapper, 'approval')).toContain('Vorgabe')
    expect(words(wrapper, 'full')).toContain('ohne jede Rückfrage')
    expect(shellRow(wrapper, 'approval', 'permissions-ask').text()).toContain('mit Shell')
    expect(shellRow(wrapper, 'approval', 'permissions-ask').get('input').element.value).toBe('["Edit","Write","Bash"]')
    // Q47: `--tools` prüft der `init`, die Zeile ist fest.
    expect(row(wrapper, 'approval', 'tools').text()).toContain('--tools')
    expect(row(wrapper, 'approval', 'tools').text()).toContain('fest')
    expect(row(wrapper, 'approval', 'tools').find('input').exists()).toBe(false)
  })

  it('speichert eine Lockerung sofort ohne Rückfrage, nur mit der Zeile der Folge (Q36)', async () => {
    const { wrapper, api, paths } = await section()
    await choose(wrapper, 'select[name=call-profile]', 'workspace')
    expect(line(wrapper)).toContain('--permission-mode acceptEdits')
    await choose(wrapper, '[data-profile="workspace"] [data-entry="permission-mode"] select', 'bypassPermissions')
    expect(api.cliCalls.setOverride).toHaveBeenCalledWith({
      path: 'claude.chat',
      change: { part: 'profile', profile: 'workspace', entry: 'permission-mode', value: { value: 'bypassPermissions' } }
    })
    expect(paths['claude.chat']?.profiles?.workspace).toEqual({ 'permission-mode': { value: 'bypassPermissions' } })
    expect(wrapper.find('.settings-confirm').exists()).toBe(false)
    expect(row(wrapper, 'workspace', 'permission-mode').get('[data-loosens]').text()).toBe('weniger Rückfragen')
    expect(row(wrapper, 'workspace', 'permission-mode').text()).toContain('geändert')
    expect(words(wrapper, 'workspace')).toContain('geändert · 1')
    // Die Vorschau mit dem Profil zeigt sofort den Aufruf, den der nächste Chat nimmt.
    expect(line(wrapper)).toContain('--permission-mode bypassPermissions')
  })

  it('setzt je Wert, je Profil und alle Profile zurück; die Vorschau folgt', async () => {
    const changed = { 'disallowed-tools': { value: 'Bash,Edit' }, 'permission-mode': { value: 'plan' } }
    const { wrapper, api, paths } = await section({
      'claude.chat': { profiles: { approval: changed, workspace: { 'permission-mode': { value: 'auto' } } } }
    })
    await choose(wrapper, 'select[name=call-profile]', 'approval')
    expect(line(wrapper)).toContain('--disallowedTools Bash,Edit')
    await row(wrapper, 'approval', 'disallowed-tools').findAll('button').at(-1)!.trigger('click')
    await flushPromises()
    expect(api.cliCalls.resetOverride).toHaveBeenCalledWith({
      scope: 'profile-entry',
      path: 'claude.chat',
      profile: 'approval',
      entry: 'disallowed-tools'
    })
    expect(line(wrapper)).toContain('--disallowedTools Bash')
    expect(line(wrapper)).not.toContain('Bash,Edit')
    await profile(wrapper, 'approval').get('[data-action=reset-profile]').trigger('click')
    await flushPromises()
    expect(paths['claude.chat']?.profiles?.approval).toBeUndefined()
    expect(words(wrapper, 'approval')).toContain('Vorgabe')
    await wrapper.get('[data-action=reset-profiles]').trigger('click')
    await flushPromises()
    expect(api.cliCalls.resetOverride).toHaveBeenLastCalledWith({ scope: 'profiles', path: 'claude.chat' })
    expect(wrapper.find('[data-action=reset-profiles]').exists()).toBe(false)
  })

  it('setzt einen Wert gleich der Vorgabe zurück statt ihn zu speichern', async () => {
    const { wrapper, paths } = await section({
      'claude.chat': { profiles: { workspace: { 'disallowed-tools': 'absent' } } }
    })
    expect(row(wrapper, 'workspace', 'disallowed-tools').text()).toContain('entfernt')
    await row(wrapper, 'workspace', 'disallowed-tools').findAll('button').at(-1)!.trigger('click')
    await flushPromises()
    expect(row(wrapper, 'workspace', 'disallowed-tools').text()).toContain('Vorgabe')
    const type = async (value: string) => {
      await row(wrapper, 'workspace', 'disallowed-tools').get('input').setValue(value)
      await flushPromises()
    }
    await type('Bash,Edit')
    expect(row(wrapper, 'workspace', 'disallowed-tools').text()).toContain('geändert')
    await type('Bash')
    expect(row(wrapper, 'workspace', 'disallowed-tools').text()).toContain('Vorgabe')
    expect(paths['claude.chat']?.profiles ?? {}).toEqual({})
  })

  it('nennt einen ungültigen Wert als Wort und speichert nichts', async () => {
    const { wrapper, paths } = await section()
    await row(wrapper, 'approval', 'permissions-ask').get('input').setValue('[kein json')
    await flushPromises()
    expect(row(wrapper, 'approval', 'permissions-ask').get('.state.error').text()).toBe('Wert ungültig')
    expect(paths['claude.chat']).toBeUndefined()
  })

  it('bietet die Modi aus der Abbildung des Wegs, mit Namen aus dem Katalog (Q41)', async () => {
    const { wrapper } = await section()
    const options = (selector: string) => wrapper.findAll(`${selector} option`).map((option) => option.text())
    expect(options('[data-profile="approval"] [data-entry="permission-mode"] select')).toEqual([
      'Nur planen',
      'Nachfragen',
      'Änderungen annehmen',
      'Automatisch',
      'Nicht fragen',
      'Alles erlauben'
    ])
    await choose(wrapper, 'select[name=call-path]', 'claude.terminal')
    expect(options('[data-profile="approval"] [data-entry="permission-mode"] select')).toContain('Nachfragen')
    await wrapper.get('button[data-provider=antigravity]').trigger('click')
    await flushPromises()
    await choose(wrapper, 'select[name=call-path]', 'antigravity.terminal')
    expect(options('[data-profile="workspace"] [data-entry="mode"] select')).toEqual([
      'Nur planen',
      'Änderungen annehmen',
      'Automatisch'
    ])
  })

  it('bietet die Wahl „Profil“ auf jedem Weg mit Abbildung; Vorgabe kein Profil, Platzhalter (Q37)', async () => {
    const { wrapper, api } = await section()
    const select = () => wrapper.get<HTMLSelectElement>('select[name=call-profile]')
    expect(select().element.selectedIndex).toBe(0)
    expect(line(wrapper)).toContain('<permission-mode>')
    await choose(wrapper, 'select[name=call-path]', 'claude.turn')
    expect(wrapper.findAll('select[name=call-profile] option').map((option) => option.text())).toEqual([
      '–',
      'Nur lesen',
      'Arbeitsordner freigeben',
      'Ohne Rückfragen'
    ])
    await choose(wrapper, 'select[name=call-profile]', 'full')
    expect(api.cliCalls.preview).toHaveBeenLastCalledWith({ path: 'claude.turn', profile: 'full' })
    expect(line(wrapper)).toContain('--permission-mode dontAsk')
    // Ein anderer Weg beginnt ohne Profil.
    await choose(wrapper, 'select[name=call-path]', 'claude.chat')
    expect(select().element.selectedIndex).toBe(0)
    await wrapper.get('button[data-provider=antigravity]').trigger('click')
    await flushPromises()
    await choose(wrapper, 'select[name=call-path]', 'antigravity.terminal')
    await choose(wrapper, 'select[name=call-profile]', 'workspace')
    expect(line(wrapper)).toContain('--mode accept-edits')
    await wrapper.get('button[data-provider=codex]').trigger('click')
    await flushPromises()
    expect(wrapper.find('select[name=call-profile]').exists()).toBe(true)
    await choose(wrapper, 'select[name=call-path]', 'codex.probe')
    expect(wrapper.find('select[name=call-profile]').exists()).toBe(false)
  })

  it('hält den Modus auf claude.background fest und zeigt alle Profile zu (Q28)', async () => {
    const { wrapper } = await section()
    await choose(wrapper, 'select[name=call-path]', 'claude.background')
    const shown = wrapper.findAll<HTMLDetailsElement>('.call-profile')
    expect(shown.map((item) => item.element.open)).toEqual([false, false, false, false])
    expect(shown.map((item) => item.get('summary').text())).toSatisfy((texts: string[]) =>
      texts.every((text) => text.includes('fest'))
    )
    expect(wrapper.findAll('.call-profile select, .call-profile input')).toHaveLength(0)
    expect(row(wrapper, 'approval', 'permission-mode').get('.call-profile-value').text()).toBe('manual')
  })

  it('zeigt auf claude.background die Werte des Terminalprofils mit dem Wort „aus Terminal“ (Q44)', async () => {
    const terminal = { profiles: { workspace: { 'permission-mode': { value: 'dontAsk' } } } }
    const { wrapper } = await section({ 'claude.terminal': terminal })
    await choose(wrapper, 'select[name=call-path]', 'claude.background')
    expect(profile(wrapper, 'workspace').get('[role=status]').text()).toBe('aus Terminal · fest')
    expect(row(wrapper, 'workspace', 'permission-mode').get('.call-profile-value').text()).toBe('dontAsk')
    await choose(wrapper, 'select[name=call-profile]', 'workspace')
    expect(line(wrapper)).toContain('--permission-mode=dontAsk')
    await choose(wrapper, 'select[name=call-path]', 'claude.terminal')
    expect(profile(wrapper, 'workspace').get('[role=status]').text()).toBe('geändert · 1')
  })

  it('zeigt englische Wörter', async () => {
    const { wrapper } = await section({}, 'en')
    expect(wrapper.get('[data-setting=call-profiles]').text()).toBe('Profiles')
    expect(shellRow(wrapper, 'approval', 'permissions-ask').text()).toContain('with shell')
  })
})

describe('Zeile mit Shell für sich (Q42)', () => {
  it('speichert die Zeile mit Shell getrennt; die ohne bleibt bei der Vorgabe, die Folge misst die eigene', async () => {
    const { wrapper, api, paths } = await section()
    await shellRow(wrapper, 'approval', 'permissions-ask').get('input').setValue('["Edit","Write"]')
    await flushPromises()
    expect(api.cliCalls.setOverride).toHaveBeenCalledWith({
      path: 'claude.chat',
      change: {
        part: 'profile',
        profile: 'approval',
        entry: 'permissions-ask',
        value: { value: '["Edit","Write"]' },
        shell: true
      }
    })
    expect(paths['claude.chat']?.profiles).toEqual({
      'approval+shell': { 'permissions-ask': { value: '["Edit","Write"]' } }
    })
    expect(shellRow(wrapper, 'approval', 'permissions-ask').text()).toContain('geändert')
    expect(shellRow(wrapper, 'approval', 'permissions-ask').get('[data-loosens]').text()).toBe('ohne Rückfrage')
    expect(row(wrapper, 'approval', 'permissions-ask').text()).toContain('Vorgabe')
    expect(row(wrapper, 'approval', 'permissions-ask').find('[data-loosens]').exists()).toBe(false)
  })

  it('setzt die Zeile mit Shell für sich zurück', async () => {
    const { wrapper, api } = await section({
      'claude.chat': {
        profiles: {
          approval: { 'disallowed-tools': { value: 'Bash,Edit' } },
          'approval+shell': { 'disallowed-tools': { value: 'Edit' } }
        }
      }
    })
    await shellRow(wrapper, 'approval', 'disallowed-tools').findAll('button').at(-1)!.trigger('click')
    await flushPromises()
    expect(api.cliCalls.resetOverride).toHaveBeenCalledWith({
      scope: 'profile-entry',
      path: 'claude.chat',
      profile: 'approval',
      entry: 'disallowed-tools',
      shell: true
    })
    expect(shellRow(wrapper, 'approval', 'disallowed-tools').text()).toContain('Vorgabe')
    expect(row(wrapper, 'approval', 'disallowed-tools').text()).toContain('geändert')
  })

  it('bietet für die Zeile mit Shell ohne Vorgabe ein Feld wie ihr Zwilling und speichert es', async () => {
    const { wrapper, api } = await section()
    expect(shellRow(wrapper, 'approval', 'disallowed-tools').find('input[type=checkbox]').exists()).toBe(false)
    await shellRow(wrapper, 'approval', 'disallowed-tools').get('input').setValue('Bash')
    await flushPromises()
    expect(api.cliCalls.setOverride).toHaveBeenCalledWith({
      path: 'claude.chat',
      change: { part: 'profile', profile: 'approval', entry: 'disallowed-tools', value: { value: 'Bash' }, shell: true }
    })
    expect(shellRow(wrapper, 'approval', 'disallowed-tools').text()).toContain('geändert')
  })
})

describe('Werkzeugangebot von Ollama (Q16, Q41)', () => {
  it('zeigt die Abbildung nur lesend, ohne Flags und ohne Zurücksetzen', () => {
    const { wrapper } = mountWithApp(ProviderCallProfiles, { props: { profiles: previewProfiles(OLLAMA_TABLE, {}) } })
    mounted = wrapper
    expect(wrapper.findAll('.call-profile').map((item) => item.attributes('data-profile'))).toEqual([
      'read-only',
      'approval'
    ])
    expect(wrapper.findAll('input, select, button')).toHaveLength(0)
    expect(wrapper.find('.call-name').exists()).toBe(false)
    expect(wrapper.get('[data-profile="approval"] .call-profile-value').text()).toBe('none, required')
    expect(wrapper.get('[data-profile="approval"] .settings-row-label').text()).toBe('Werkzeuge')
  })
})
