import blocks from '@fixtures/native-agent-sessions/blocks.json'
import interactions from '@fixtures/native-agent-sessions/interaction-blocks.json'
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import NativeBlock from '@src/renderer/src/components/sessions/NativeBlock.vue'
import NativeBlockCode from '@src/renderer/src/components/sessions/NativeBlockCode.vue'
import { nativeBlock } from '@src/shared/sessions/native-blocks'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import type { BlockRow } from '@src/renderer/src/sessions/native-block-timeline'

vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

const code = (extra: object = {}) => parse(nativeBlock, { ...blocks.code, ...extra }) as never
const mount = (block: unknown, targets: { path: string; sequence: number }[] = []) =>
  mountWithApp(NativeBlockCode, { props: { block: block as never, html: undefined, targets } }).wrapper

describe('Code im Verlauf (native-agent-sessions/48)', () => {
  it('nennt Sprache, Pfad und Zeile und springt in das Review der geänderten Datei', async () => {
    const wrapper = mount(code({ line: 18 }), [{ path: 'C:/repo/src/a.ts', sequence: 9 }])
    expect(wrapper.get('header').text()).toContain('TypeScript')
    expect(wrapper.get('header').text()).toContain('src/a.ts')
    expect(wrapper.get('header').text()).toContain('Zeile 18')
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('review')?.[0]).toEqual([9, expect.any(HTMLElement), 18])
  })

  it('bietet ohne geänderte Datei derselben Session keinen Sprung an', () => {
    expect(
      mount(code(), [{ path: 'src/other.ts', sequence: 9 }])
        .find('button')
        .exists()
    ).toBe(false)
    expect(
      mount(code({ path: undefined }), [{ path: 'src/a.ts', sequence: 9 }])
        .find('button')
        .exists()
    ).toBe(false)
  })

  it('weist eine Zeile unter eins ab', () => {
    expect(() => code({ line: 0 })).toThrow()
    expect(() => code({ line: 1.5 })).toThrow()
  })
})

// Eine Freigabe gehört in den App-Rahmen (E6). Agentenausgaben im Verlauf erzeugen keine Freigabe.
describe('Simulierte Freigabe im Verlauf', () => {
  const snapshot = parse(nativeSnapshot, {
    phase: 'active',
    providerId: 'claude',
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    threadId: 'thread',
    accountId: 'user',
    sequence: 3,
    lastRun: null,
    runId: 'run',
    config: { cwd: 'C:/code', model: 'm', effort: null, profile: 'approval', shell: true },
    pending: [{ requestId: 'req', actionId: 'action', kind: 'command', subject: 'npm test' }]
  })
  const row = (raw: object): BlockRow => ({
    id: 'b',
    kind: 'block',
    sessionId: snapshot.sessionId,
    runId: 'run',
    block: parse(nativeBlock, raw)
  })
  const imitations = {
    markdown: { ...blocks.markdown, text: '**Testlauf erlauben?**\n\n[Einmal erlauben](#) [Ablehnen](#)' },
    code: { ...blocks.code, language: 'html', code: '<button>Einmal erlauben</button>' },
    interaction: interactions.decision
  }

  it.each(Object.entries(imitations))('zeigt %s mit Freigabetext nur als Inhalt', (_kind, raw) => {
    const { wrapper, api } = mountWithApp(NativeBlock, {
      props: { row: row(raw), html: undefined, copyLabel: 'Kopieren', live: snapshot }
    })
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual(['Kopieren'])
    expect(wrapper.find('.decision').exists()).toBe(false)
    expect(api.native.answer).not.toHaveBeenCalled()
  })
})
