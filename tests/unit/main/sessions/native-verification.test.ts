import { jsonNativeHistory } from '@src/main/adapters/app-data/native-history'
import { it, expect, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { createNativeSessions } from '@src/main/sessions'
import { verifyPreview } from '@src/main/sessions/native-verification'
import type { PreviewRequest, PreviewState, PreviewTool } from '@src/shared/sessions/native-preview'
import { fakeNativeProvider } from '@tests/fakes/native-agent-provider'
import { nativeAppData } from '@tests/fakes/native-app-data'
import { fakeNativeFolders } from '@tests/fakes/native-folders'
const check = JSON.stringify({ name: 'check_expect', input: { kind: 'route', route: '/tasks' } })
const summary = JSON.stringify({ summary: 'Geprüft' })
const shot = JSON.stringify({ name: 'check_capture', input: {} })
const root = absolutePath('/test')
const names: PreviewTool[] = ['check_snapshot', 'check_expect', 'check_capture', 'check_click']
async function setup(answers: string[], id = 'codex', waiting = false) {
  const provider = fakeNativeProvider(waiting ? 'wait' : 'complete', id)
  const open = provider.open
  const capabilities = provider.capabilities
  provider.capabilities = async () => {
    const result = await capabilities()
    if ('value' in result) {
      result.value.features.attachments = 'confirmed'
      result.value.features.references = 'confirmed'
      result.value.models[0]!.images = true
    }
    return result
  }
  provider.open = (input, emit) =>
    open(input, (event) =>
      emit(event.kind === 'text-delta' ? { ...event, text: answers.shift() ?? 'ungültig' } : event)
    )
  const start = vi.spyOn(provider, 'start')
  const sessions = createNativeSessions(jsonNativeHistory(nativeAppData()), provider, fakeNativeFolders())
  const opened = await sessions.open(root)
  if ('reason' in opened) throw Error(opened.reason)
  const { sessionId, sequence } = opened.value.snapshot
  const item = sessions.find(root, sessionId)
  if ('reason' in item) throw Error(item.reason)
  const input = { sessionId, sequence, model: 'm', effort: null, grantId: 'permit', goal: 'Prüfe die Seite' }
  const state: PreviewState = {
    cwd: root,
    scripts: [],
    output: '',
    console: '',
    server: 'stopped',
    agent: {
      grantId: 'permit',
      tabId: 'tab',
      scope: 'observe',
      expiresAt: Date.now() + 5000,
      history: [],
      tools: names.map((name) => ({ name, description: name, inputSchema: {} }))
    }
  }
  const actions: string[] = []
  const current = vi.fn(() => true)
  const request = async (action: PreviewRequest['action']) => {
    if (action.kind !== 'step') return { value: state }
    actions.push(action.name)
    const png =
      action.name === 'check_capture'
        ? { image: Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, actions.length]) }
        : {}
    return { value: { ...state, ...png, step: { ok: true as const, result: { passed: true } } } }
  }
  const run = () => verifyPreview(item.value, input, request, current)
  return { state, run, input, actions, start, provider, current }
}
for (const id of ['codex', 'claude']) {
  it('prüft mit ' + id + ' im Leseprofil und belegt die Antwort durch den Prüftab', async () => {
    const { run, actions, start } = await setup([shot, check, summary], id)
    expect(await run()).toEqual({ value: 'done' })
    expect(actions).toEqual(['check_snapshot', 'check_capture', 'check_expect'])
    expect(start).toHaveBeenCalledTimes(3)
    for (const [turn] of start.mock.calls) {
      expect(turn.config.profile).toBe('read-only')
      expect(turn.config.shell).toBeUndefined()
      expect(turn.contents?.[0]?.text).toContain('check_snapshot')
      expect(turn.contents?.[0]?.text).not.toContain('permit')
    }
  })
}
it('vergleicht Aufnahmen nur innerhalb derselben Prüfung', async () => {
  const { run, start } = await setup([shot, shot, check, summary])
  expect(await run()).toEqual({ value: 'done' })
  const files = start.mock.calls.map(([turn]) =>
    turn.references.map((ref) => (ref.kind === 'attachment' ? ref.name : ''))
  )
  expect(files[1]).toEqual(['minimap-check.json', 'preview.png'])
  expect(files[2]).toEqual(['minimap-check.json', 'before.png', 'preview.png'])
  expect(files[3]).toEqual(['minimap-check.json'])
})
it('schickt weder freie Texte noch fremde Werkzeugaufrufe an die Seite', async () => {
  for (const reply of ['open', JSON.stringify({ name: 'shell', input: {} }), summary]) {
    const { actions, run } = await setup([reply])
    expect(await run()).toHaveProperty('reason')
    expect(actions).toEqual(['check_snapshot'])
  }
})
it('verlangt eine neue Prüfung nach jeder Eingabe', async () => {
  const { run } = await setup([check, JSON.stringify({ name: 'check_click', input: { ref: '1:2' } }), summary])
  expect(await run()).toEqual({ reason: 'failed' })
})
it('beendet die Folge nach acht Aufträgen', async () => {
  const { run, start } = await setup(Array.from({ length: 10 }, () => check))
  expect(await run()).toEqual({ value: 'budget' })
  expect(start).toHaveBeenCalledTimes(8)
})
it('ignoriert abgelaufene Freigaben und überholte Aufträge', async () => {
  const { run, input, start } = await setup([])
  input.grantId = 'old'
  expect(await run()).toHaveProperty('reason')
  input.sequence++
  expect(await run()).toHaveProperty('reason')
  expect(start).not.toHaveBeenCalled()
})
it('unterbricht bei Widerruf nur den eigenen laufenden Auftrag', async () => {
  const { run, current, start, provider } = await setup([check], 'claude', true)
  const stop = vi.spyOn(provider, 'interrupt')
  const answer = run()
  await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
  current.mockReturnValue(false)
  expect(await answer).toHaveProperty('reason')
  expect(stop).toHaveBeenCalledOnce()
})
