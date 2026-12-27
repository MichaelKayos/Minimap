import { it, expect, vi, afterEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { teamState } from '@src/shared/sessions/native-team'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import NativeTeam from '@src/renderer/src/components/sessions/NativeTeam.vue'
const snapshot = parse(nativeSnapshot, {
  sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
  providerId: 'codex',
  accountId: 'user',
  threadId: 'demo',
  phase: 'free',
  sequence: 1,
  lastRun: null
})
const sessionId = '127b2e9a-bffc-4d8c-89e2-10665685212a'
const response = {
  value: parse(teamState, {
    members: [
      {
        id: 'one',
        sessionId,
        kind: 'task',
        title: 'Tests',
        providerId: 'claude',
        cwd: '/repo',
        state: 'completed',
        pending: 0,
        activity: 'npm test',
        result: 'Alles grün',
        partial: false,
        files: ['a.ts']
      }
    ]
  })
}
const query = { sessionId: snapshot.sessionId, scope: 'session' as const }
const mounted: { unmount(): void }[] = []
afterEach(() => {
  for (const m of mounted.splice(0)) m.unmount()
})
async function setup(review = false) {
  const launch = vi.fn().mockResolvedValue({ value: sessionId })
  const team = vi.fn().mockResolvedValue(response)
  const teamEvidence = vi.fn().mockResolvedValue({
    value: {
      items: [
        { kind: 'change', key: 'a'.repeat(64), label: 'src/a.ts', text: '-alt\n+neu', partial: false },
        { kind: 'change', key: 'b'.repeat(64), label: 'src/b.ts', text: 'vertraulich', partial: false }
      ],
      partial: false
    }
  })
  const ctx = mountWithApp(NativeTeam, {
    props: { snapshot, disabled: false, ...(review ? { review: query } : {}) },
    api: {
      providers: {
        targets: vi.fn().mockResolvedValue([
          { instanceId: 'codex', kind: 'native' },
          { instanceId: 'claude', kind: 'native' },
          { instanceId: 'other', kind: 'terminal' }
        ])
      },
      native: {
        team,
        teamLaunch: launch,
        teamEvidence,
        folders: vi.fn().mockResolvedValue({
          value: [
            { key: 'root', path: '/repo', busy: false },
            { key: 'tree', path: '/project', busy: true }
          ]
        }),
        connection: vi.fn().mockResolvedValue({ state: 'ready', accountId: 'user', subscription: true }),
        capabilities: vi.fn().mockResolvedValue({
          value: {
            version: '1',
            profiles: ['read-only', 'approval'],
            models: [{ id: 'model', efforts: [], defaultEffort: null }],
            features: {
              sandbox: 'confirmed',
              stream: 'confirmed',
              'file-approval': 'confirmed',
              'command-approval': 'confirmed'
            }
          }
        })
      }
    }
  })
  mounted.push(ctx.wrapper)
  const draft = useNativeChatStore().draftFor(snapshot.sessionId)
  await flushPromises()
  const click = async (selector: string) => {
    await ctx.wrapper.get(selector).trigger('click')
    await flushPromises()
  }
  return { ...ctx, launch, team, teamEvidence, draft, click }
}
it('trennt Anbieter, Arbeitsordner, Shell-Wahl und die endgültige Freigabe je Auftrag', async () => {
  const { wrapper, launch, click } = await setup()
  await wrapper.get('textarea').setValue('Code prüfen')
  const [provider, model, folder, access] = wrapper.findAll('select')
  expect(provider?.findAll('option')).toHaveLength(2)
  expect(model?.element.value).toBe('model')
  await access?.setValue('shell')
  await folder?.setValue('tree')
  expect(wrapper.get('.preview').attributes()).toHaveProperty('disabled')
  await folder?.setValue('root')
  await click('.preview')
  expect(launch).not.toHaveBeenCalled()
  expect(wrapper.text()).toContain('Code prüfen')
  await click('.launch')
  expect(launch).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      kind: 'task',
      goal: 'Code prüfen',
      confirmed: true,
      folder: 'root',
      accountId: 'user',
      providerId: 'codex',
      options: { model: 'model', effort: null, profile: 'approval', shell: true }
    })
  )
  expect(wrapper.findAll('select')[3]?.element.value).toBe('read-only')
})
it('zeigt den vollständigen Orchestrator-Auftrag und setzt die Rolle nach dem Start zurück', async () => {
  const { wrapper, launch, click } = await setup()
  await wrapper.get('select[name=default-agent]').setValue('orchestrator')
  await wrapper.get('textarea').setValue('x'.repeat(4096))
  expect(wrapper.get('.preview').attributes()).toHaveProperty('disabled')
  await wrapper.get('textarea').setValue('Release prüfen')
  await click('.preview')
  const goal = wrapper.get('pre').text()
  expect(goal).toContain('Orchestrator · Release prüfen')
  expect(goal).toContain('Teilaufgaben')
  await click('.launch')
  expect(launch).toHaveBeenCalledWith(expect.objectContaining({ goal }))
  expect(wrapper.get<HTMLSelectElement>('select[name=default-agent]').element.value).toBe('')
})

it('verlangt eine ausdrückliche Auswahl und sendet nur einen Leseauftrag mit der geprüften Kennung', async () => {
  const { wrapper, launch, click } = await setup(true)
  expect(wrapper.get('.preview').attributes()).toHaveProperty('disabled')
  expect(wrapper.findAll('select')[3]?.attributes()).toHaveProperty('disabled')
  await wrapper.get('.excerpts input').setValue(true)
  await click('.preview')
  expect(wrapper.get('pre').text()).toContain('src/a.ts')
  expect(wrapper.get('pre').text()).not.toContain('vertraulich')
  await click('.launch')
  expect(launch).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      kind: 'review',
      providerId: 'claude',
      options: { profile: 'read-only', model: 'model', effort: null },
      evidence: { query, keys: ['a'.repeat(64)] }
    })
  )
})
it('übernimmt nur ausgewählte Ergebnisse als Zitat und startet keine weitere Session', async () => {
  const { wrapper, launch, click, draft, api } = await setup()
  draft.text = 'Vorhanden'
  await wrapper.get('article details input').setValue(true)
  await click('article .buttons button:last-child')
  expect(draft.text).toContain('Vorhanden')
  expect(draft.text).toContain('> Alles grün')
  expect(launch).not.toHaveBeenCalled()
  expect(api.native.start).not.toHaveBeenCalled()
})
it('verliert der Chat das Schreibrecht, bleibt ein vorher geprüfter Auftrag blockiert', async () => {
  const { wrapper, launch, click } = await setup()
  await wrapper.get('textarea').setValue('Prüfen')
  await click('.preview')
  await wrapper.setProps({ disabled: true })
  expect(wrapper.get('.launch').attributes()).toHaveProperty('disabled')
  expect(launch).not.toHaveBeenCalled()
})

it.each([
  ['invalid-input', 'Nachweise'],
  ['busy', 'belegt'],
  ['wrong-account', 'Berechtigungen'],
  ['unavailable', 'nicht bestätigt']
])('zeigt die passende Rückmeldung nach abgewiesenem Start bei %s', async (reason, label) => {
  const { wrapper, launch, click } = await setup()
  launch.mockResolvedValueOnce({ reason })
  await wrapper.get('textarea').setValue('Prüfen')
  await click('.preview')
  await click('.launch')
  expect(wrapper.get('[role=alert]').text()).toContain(label)
  expect(wrapper.get('textarea').element.value).toBe('Prüfen')
  expect(wrapper.find('.launch').exists()).toBe(false)
})

it('unterbricht nur die angezeigte Laufkennung und liest den Teamstand erneut', async () => {
  const { wrapper, team, click, api } = await setup()
  const running = {
    value: parse(teamState, { members: [{ ...response.value.members[0], state: 'running', runId: 'current' }] })
  }
  team.mockResolvedValueOnce(running)
  await click('.team .icon-button')
  api.native.interrupt.mockResolvedValueOnce({ value: true })
  await click('article .stop')
  expect(api.native.interrupt).toHaveBeenCalledExactlyOnceWith({ sessionId, runId: 'current' })
  expect(wrapper.find('article .stop').exists()).toBe(false)
  expect(team).toHaveBeenCalledTimes(3)
})

it('behält eine gescheiterte Unterbrechung sichtbar und gibt die Tasten wieder frei', async () => {
  const { wrapper, team, click, api } = await setup()
  team.mockResolvedValue({
    value: parse(teamState, { members: [{ ...response.value.members[0], state: 'running', runId: 'current' }] })
  })
  await click('.team .icon-button')
  api.native.interrupt.mockResolvedValueOnce({ reason: 'wrong-run' }).mockRejectedValueOnce(Error('Verbindung'))
  for (let i = 0; i < 2; i++) {
    await click('article .stop')
    expect(wrapper.get('[role=alert]').text()).toContain('Aktion nicht verfügbar')
    expect(wrapper.get('article .stop').attributes()).not.toHaveProperty('disabled')
  }
})
