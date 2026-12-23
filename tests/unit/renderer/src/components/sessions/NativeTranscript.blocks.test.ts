import blocks from '@fixtures/native-agent-sessions/blocks.json'
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import NativeTranscript from '@src/renderer/src/components/sessions/NativeTranscript.vue'
import { nativeBlock, readNativeBlock } from '@src/shared/sessions/native-blocks'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import type { NativeRow } from '@src/renderer/src/sessions/native-timeline'

// Der Arbeits-Thread zeichnet jeden Text mit einem Link; eine Formel scheitert.
vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: (done: (job: object, result: object) => void) => ({
    render: (job: { texts: string[] }) =>
      done(job, {
        htmls: job.texts.map((text) =>
          text.startsWith('$$') ? undefined : `<p class="drawn">${text.length}<a href="https://x.test">x</a></p>`
        )
      }),
    close: vi.fn()
  })
}))

const sessionId = '75cc9116-cc41-48df-a12e-8daf5cd164a1'
const row = (id: string, raw: object, runId = 'one'): NativeRow => ({
  id,
  kind: 'block',
  sessionId,
  runId,
  block: parse(nativeBlock, readNativeBlock(raw))
})
const live = (runId: string) =>
  parse(nativeSnapshot, {
    sessionId,
    providerId: 'codex',
    accountId: 'local',
    threadId: 'thread',
    sequence: 9,
    lastRun: null,
    phase: 'active',
    runId,
    pending: [],
    config: { cwd: '/repo', model: 'm', profile: 'read-only', effort: null }
  })

function mount(rows: NativeRow[], extra: object = {}) {
  const writeText = vi.fn().mockResolvedValue({ ok: true })
  const { wrapper } = mountWithApp(NativeTranscript, {
    props: {
      rows,
      ready: true,
      ...extra
    },
    api: { clipboard: { writeText } }
  })
  return { wrapper, writeText }
}

describe('Inhaltsblöcke im Verlauf', () => {
  it('stellt Nutzerblöcke rechts und Agentenblöcke auf die Leseachse, Links bleiben inaktiv', async () => {
    const { wrapper } = mount([
      row('b1', blocks.markdown),
      row('b2', { ...blocks.markdown, blockId: 'b-user', author: 'user' })
    ])
    await flushPromises()
    const sections = wrapper.findAll('section.native-block')
    expect(sections.map((item) => item.classes('user'))).toEqual([false, true])
    expect(sections[0]!.find('.drawn').exists()).toBe(true)
    expect(sections[0]!.find('a[href]').exists()).toBe(false)
    expect(sections[0]!.get('a').attributes('data-href')).toBe('https://x.test')
    wrapper.unmount()
  })

  it('zeigt eine unbekannte Variante als lesbaren, durchsuchbaren Text mit Statuswort', () => {
    const { wrapper } = mount([row('b1', blocks.unknownType)])
    const section = wrapper.get('section.native-block')
    expect(section.attributes('aria-label')).toBe('Nicht unterstützter Inhalt')
    expect(section.text()).toContain('Nicht unterstützter Inhalt')
    expect(section.get('[data-find-text]').text()).toBe(blocks.unknownType.alt)
    wrapper.unmount()
  })

  it('lässt laufenden Code als Klartext und zeigt bei gescheiterter Formel den Quelltext', async () => {
    const { wrapper } = mount([row('b1', { ...blocks.code, status: 'streaming' }), row('b2', blocks.math)])
    await flushPromises()
    const [code, math] = wrapper.findAll('section.native-block')
    expect(code!.text()).toContain('Wird übertragen')
    expect(code!.get('pre code').text()).toBe(blocks.code.code.trimEnd())
    expect(code!.find('.drawn').exists()).toBe(false)
    expect(math!.text()).toContain('Quelltext')
    expect(math!.get('pre').text()).toBe(blocks.math.tex)
    wrapper.unmount()
  })

  it('kopiert den Quelltext eines Blocks', async () => {
    const { wrapper, writeText } = mount([row('b1', blocks.diagram)])
    await wrapper.get('section.native-block .tools button').trigger('click')
    expect(writeText).toHaveBeenCalledWith(blocks.diagram.source)
    wrapper.unmount()
  })

  it('bindet nur Blöcke des laufenden Auftrags, nie historische oder beobachtete', () => {
    const rows = [row('b1', blocks.markdown, 'one'), row('b2', { ...blocks.markdown, blockId: 'b-neu' }, 'two')]
    const { wrapper } = mount(rows, { live: live('two') })
    expect(wrapper.findAll('section.native-block').map((item) => item.attributes('data-bound'))).toEqual([
      undefined,
      'true'
    ])
    wrapper.unmount()
    const watching = mount(rows).wrapper
    expect(watching.find('[data-bound]').exists()).toBe(false)
    watching.unmount()
  })

  it('behält Zitat, Kopie und Abzweigen der Nachrichten neben Blöcken', () => {
    const { wrapper } = mount(
      [
        { id: 'uone', kind: 'user', text: 'Frage' },
        row('b1', blocks.markdown),
        { id: 'a1', kind: 'assistant', text: 'Antwort', state: 'done' }
      ],
      { ended: false }
    )
    expect(wrapper.find('.fork').exists()).toBe(true)
    // Die Knöpfe sind Zeichen; ihr Name steht im `aria-label`.
    const labels = wrapper.findAll('article.assistant .tools button').map((item) => item.attributes('aria-label'))
    expect(labels).toContain('Antworten')
    wrapper.unmount()
  })
})
