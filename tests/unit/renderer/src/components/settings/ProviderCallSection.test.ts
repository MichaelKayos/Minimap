/**
 * Einstellungen › Anbieter › Aufruf (cli-aufrufe/10): Wege, Werte, Zusatzargumente, Zusatzvariablen, Programm und
 * Zeile zum Kopieren, gegen einen falschen Hauptprozess aus `shared/cli-calls` (`provider-call.testutil.ts`).
 */
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import type { HostInfo } from '@src/shared/host'
import { contract } from '@src/shared/contract'
import ProviderCallSection from '@src/renderer/src/components/settings/ProviderCallSection.vue'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { fakeCallsMain, type FakeCli } from './provider-call.testutil'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function section(
  initial: Record<string, PathOverrides> = {},
  host?: HostInfo,
  language: 'de' | 'en' = 'de',
  cli?: FakeCli
) {
  const world = fakeCallsMain(initial, host, cli)
  const result = mountWithApp(ProviderCallSection, { language, api: world.api })
  mounted = result.wrapper
  await flushPromises()
  return { ...result, paths: world.paths }
}

type Wrapper = Awaited<ReturnType<typeof section>>['wrapper']

async function choosePath(wrapper: Wrapper, path: string): Promise<void> {
  await wrapper.get<HTMLSelectElement>('select[name=call-path]').setValue(path)
  await flushPromises()
}

const lines = (wrapper: Wrapper) => wrapper.findAll('.call-line').map((line) => line.text())

describe('Anbieter › Aufruf (cli-aufrufe/10)', () => {
  it('bietet alle Wege des Anbieters, auch Proben, Befehle der Sessions und Kontingent (Q19)', async () => {
    const { wrapper } = await section()
    const options = () => wrapper.findAll('select[name=call-path] option').map((option) => option.text())
    expect(options()).toEqual([
      'Chat',
      'Prüfung ohne Werkzeuge',
      'Agenten-Turn',
      'Hintergrund-Session',
      'Autopilot',
      'Antwort an Hintergrund-Session',
      'Terminal',
      'Befehle der Sessions',
      'An- und Abmelden',
      'Proben',
      'Kontingent',
      'Commit-Vorschlag'
    ])
    await wrapper.get('button[data-provider=codex]').trigger('click')
    await flushPromises()
    expect(options()).toEqual([
      'Chat',
      'Proben',
      'Terminal',
      'Kontingent',
      'Stand der Anmeldung',
      'An- und Abmelden',
      'Agenten-Turn'
    ])
    // Ein anderer Anbieter beginnt mit seinem ersten Weg: der Chat mit Profil und RPC-Werten.
    expect(wrapper.find('[data-setting=call-profile]').exists()).toBe(true)
  })

  it('zeigt eine Probe je Aufruf als eigene, echte Zeile und feste Werte offen (Q19)', async () => {
    const { wrapper } = await section()
    await choosePath(wrapper, 'claude.sessions')
    expect(lines(wrapper).some((line) => line.endsWith('/usr/local/bin/claude --version'))).toBe(true)
    expect(lines(wrapper).some((line) => line.includes('agents --json'))).toBe(true)
    expect(lines(wrapper).every((line) => !line.includes('<version>'))).toBe(true)
    expect(wrapper.findAll('.call-entry')).toHaveLength(0)
    expect(wrapper.get<HTMLDetailsElement>('.call-fixed').element.open).toBe(true)
  })

  it('speichert einen Wert sofort; Zustand, Folge und Vorschau folgen; Zurücksetzen nimmt ihn weg (Q21)', async () => {
    const { wrapper, api, paths } = await section()
    const row = () => wrapper.get('[data-setting=call-setting-sources]')
    expect(row().attributes('data-state')).toBe('default')
    await row().get('button.button.quiet').trigger('click')
    await flushPromises()
    expect(api.cliCalls.setOverride).toHaveBeenCalledWith({
      path: 'claude.chat',
      change: { part: 'entry', entry: 'setting-sources', value: 'absent' }
    })
    expect(paths['claude.chat']).toEqual({ entries: { 'setting-sources': 'absent' } })
    expect(row().attributes('data-state')).toBe('removed')
    expect(row().text()).toContain('entfernt')
    expect(row().get('.settings-row-note').text()).toBe('liest Claude-Konfiguration')
    expect(lines(wrapper)[0]).not.toContain('--setting-sources')
    await row().findAll('button').at(-1)!.trigger('click')
    await flushPromises()
    expect(paths['claude.chat']?.entries ?? {}).toEqual({})
    expect(lines(wrapper)[0]).toContain('--setting-sources')
  })

  it('speichert Zusatzargumente erst mit „Übernehmen“ und nennt den Grund am Wort', async () => {
    const { wrapper, api, paths } = await section()
    const input = wrapper.get<HTMLInputElement>('.call-extra-input')
    await input.setValue('--add-dir ../docs')
    expect(api.cliCalls.setOverride).not.toHaveBeenCalled()
    await wrapper.get('.call-extra').trigger('submit')
    await flushPromises()
    expect(paths['claude.chat']?.extra).toEqual(['--add-dir', '../docs'])
    expect(lines(wrapper)[0]).toContain('--add-dir ../docs')
    await input.setValue('--permission-mode acceptEdits')
    await wrapper.get('.call-extra').trigger('submit')
    await flushPromises()
    expect(wrapper.get('.call-checks').text()).toContain('--permission-mode')
    expect(wrapper.get('.call-checks').text()).toContain('Flag gesperrt')
    expect(paths['claude.chat']?.extra).toEqual(['--add-dir', '../docs'])
  })

  it('lässt gespeicherte Wörter mit Anführungszeichen bei einer weiteren Eingabe, wie sie sind', async () => {
    const saved = ['--agents', '{"a": "b c"}', 'C:\\Mit Leer\\']
    const { wrapper, paths } = await section({ 'claude.chat': { extra: saved } })
    const input = wrapper.get<HTMLInputElement>('.call-extra-input')
    expect(input.element.value).toBe(`--agents '{"a": "b c"}' "C:\\Mit Leer\\"`)
    await input.setValue(input.element.value + ' --notiz')
    await wrapper.get('.call-extra').trigger('submit')
    await flushPromises()
    expect(paths['claude.chat']?.extra).toEqual([...saved, '--notiz'])
  })

  it('nennt eine Variable, die der Weg nicht kennt, als Wort am Zusatzargument (Q26)', async () => {
    const { wrapper } = await section({ 'claude.probe': { extra: ['--notiz', '{{projekt}}'] } })
    await choosePath(wrapper, 'claude.probe')
    // Ohne lesbare Hilfe ist das Flag davor „nicht prüfbar“ (Q18).
    expect(
      wrapper.findAll('.call-checks li').map((item) => [item.get('code').text(), item.get('.state').text()])
    ).toEqual([
      ['--notiz', 'nicht prüfbar'],
      ['{{projekt}}', 'Wert ungültig']
    ])
  })

  it('nennt ein Flag, das die Hilfe nicht kennt, „unbekannt“, und ohne lesbare Hilfe „nicht prüfbar“ (Q18)', async () => {
    const saved = { 'claude.chat': { extra: ['--add-dir', '../docs', '--frei'] } }
    const known = await section(saved, undefined, 'de', { help: 'Usage: claude\n  --add-dir <dirs...>\n' })
    const items = (wrapper: Wrapper) =>
      wrapper.findAll('.call-checks li').map((item) => `${item.get('code').text()} ${item.get('.state').text()}`)
    expect(items(known.wrapper)).toEqual(['--frei unbekannt'])
    expect(known.wrapper.get('.call-checks .state').classes()).toContain('error')
    known.wrapper.unmount()
    const blind = await section(saved)
    expect(items(blind.wrapper)).toEqual(['--add-dir nicht prüfbar', '--frei nicht prüfbar'])
    expect(blind.wrapper.get('.call-checks .state').classes()).not.toContain('error')
  })

  it('zeigt die Version des Programms neben dem Zustand (Q18)', async () => {
    const { wrapper } = await section({}, undefined, 'de', { versions: { claude: '2.1.352' } })
    expect(wrapper.get('[data-setting=call-program] .state').text()).toBe('Bereit · Version 2.1.352')
  })

  it('nennt ein Programm ohne Antwort mit seinem Pfad statt als bereit', async () => {
    const { wrapper } = await section({}, undefined, 'de', { unanswered: 'claude' })
    expect(wrapper.get('[data-setting=call-program] .call-path').text()).toBe('/usr/local/bin/claude')
    expect(wrapper.get('[data-setting=call-program] .state.error').text()).toBe('Antwortet nicht')
  })

  it('bekommt geheime Werte nie, behält sie ohne Eingabe und ersetzt sie mit Eingabe (Q22)', async () => {
    const secret = { name: 'API_KEY', value: 'geheim-geheim-geheim-1', secret: true as const }
    const { wrapper, api, paths } = await section({ 'claude.chat': { env: [secret] } })
    expect(wrapper.html()).not.toContain(secret.value)
    const value = wrapper.get<HTMLInputElement>('.call-variable-value')
    expect(value.element.value).toBe('')
    expect(value.attributes('type')).toBe('password')
    expect(value.attributes('placeholder')).toBe('gesetzt')
    await wrapper.get('.call-variables-actions .button').trigger('click')
    const rows = wrapper.findAll('.call-variable')
    await rows[1]!.get('.call-variable-name').setValue('HTTPS_PROXY')
    await rows[1]!.get('.call-variable-value').setValue('http://127.0.0.1:3128')
    await wrapper.get('.call-variables').trigger('submit')
    await flushPromises()
    expect(api.cliCalls.setOverride).toHaveBeenLastCalledWith({
      path: 'claude.chat',
      change: {
        part: 'env',
        variables: [
          { name: 'API_KEY', secret: true, keep: 'API_KEY' },
          { name: 'HTTPS_PROXY', value: 'http://127.0.0.1:3128' }
        ]
      }
    })
    expect(paths['claude.chat']?.env?.[0]).toEqual(secret)
    expect(wrapper.html()).not.toContain(secret.value)
    await wrapper.get('.call-variable-value').setValue('neu')
    await wrapper.get('.call-variables').trigger('submit')
    await flushPromises()
    expect(paths['claude.chat']?.env?.[0]).toEqual({ name: 'API_KEY', value: 'neu', secret: true })
  })

  it('nennt den Grund an der Zeile, die ihn auslöst, und speichert nichts', async () => {
    const { wrapper, paths } = await section()
    await wrapper.get('.call-variables-actions .button').trigger('click')
    await wrapper.get('.call-variable-name').setValue('MINIMAP_AGENT_TOKEN')
    await wrapper.get('.call-variable-value').setValue('x')
    await wrapper.get('.call-variables').trigger('submit')
    await flushPromises()
    expect(wrapper.get('.call-variable').text()).toContain('Flag gesperrt')
    expect(paths['claude.chat']).toBeUndefined()
  })

  it('zeigt den Modus auf --bg als fest, auf dem Terminal je Aufruf (Q28)', async () => {
    const { wrapper } = await section()
    const mode = () =>
      wrapper
        .findAll('.call-fixed li')
        .find((item) => item.text().includes('--permission-mode'))
        ?.get('.state')
        .text()
    await choosePath(wrapper, 'claude.background')
    expect(mode()).toBe('fest')
    await choosePath(wrapper, 'claude.terminal')
    expect(mode()).toBe('je Aufruf')
  })

  it('nennt die benutzten Vorlagenvariablen mit Verweis auf Vorlagen (Q23)', async () => {
    const { wrapper } = await section({ 'claude.chat': { extra: ['--name', '{{projekt}}-{{datum}}'] } })
    const links = wrapper.findAll('.call-template-link')
    expect(links.map((link) => link.text())).toEqual(['{{projekt}}', '{{datum}}'])
    await links[0]!.trigger('click')
    const page = useSettingsPageStore()
    expect(page.section).toBe('workflow-templates')
    expect(page.takeTarget()).toBe('variable-project')
  })

  it('kopiert unter Windows in PowerShell-Schreibweise, sonst POSIX (Q24)', async () => {
    for (const [id, start] of [
      ['win32', '& /usr/local/bin/claude'],
      ['darwin', '/usr/local/bin/claude']
    ] as const) {
      const { wrapper, api } = await section({}, { id })
      api.answer(contract.clipboard.writeText, () => ({ ok: true }))
      await choosePath(wrapper, 'claude.probe')
      await wrapper.get('[data-setting=call-preview] button').trigger('click')
      await flushPromises()
      const text = String(api.clipboard.writeText.mock.calls[0]?.[0])
      expect(text.split('\n')[0]).toContain(start + ' ')
      expect(text.split('\n')).toHaveLength(3)
      mounted?.unmount()
    }
  })

  it('zeigt das Programm mit Zustand, wählt über den Dialog und setzt zurück', async () => {
    const { wrapper, api } = await section()
    const program = () => wrapper.get('[data-setting=call-program]')
    expect(program().text()).toContain('/usr/local/bin/claude')
    expect(program().text()).toContain('Bereit')
    expect(program().text()).toContain('Automatisch')
    await wrapper.get('button[data-provider=codex]').trigger('click')
    await flushPromises()
    expect(program().text()).toContain('Programm fehlt')
    await program().findAll('button')[0]!.trigger('click')
    await flushPromises()
    expect(api.cliCalls.program).toHaveBeenCalledWith({ provider: 'codex', action: 'choose' })
    expect(program().text()).toContain('/opt/gewaehlt/codex')
    expect(program().text()).toContain('Gewählt')
    await program().findAll('button')[1]!.trigger('click')
    await flushPromises()
    expect(program().text()).toContain('Automatisch')
  })

  it('setzt alle Wege des Anbieters zurück und spricht Englisch', async () => {
    const { wrapper, api } = await section({ 'claude.chat': { entries: { 'safe-mode': 'present' } } }, undefined, 'en')
    expect(wrapper.get('[data-setting=call-safe-mode]').text()).toContain('changed')
    await wrapper.get('.call-reset-all').trigger('click')
    await flushPromises()
    expect(api.cliCalls.resetOverride).toHaveBeenCalledWith({ scope: 'provider', provider: 'claude' })
    expect(wrapper.get('[data-setting=call-safe-mode]').text()).toContain('Default')
  })
})
