import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, provide, ref } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import type { CanvasNode as CanvasNodeRecord } from '@src/shared/canvas/model'
import type { FilePreview } from '@src/shared/explorer'
import { canvasContextKey, type CanvasContext } from '@src/renderer/src/composables/use-canvas-context'
import CanvasNode from '@src/renderer/src/components/canvas/CanvasNode.vue'

// Vue Flow braucht seinen Speicher und eine Fläche; hier genügen Platzhalter, die ihre Eigenschaften zeigen.
vi.mock('@xyflow/vue', async () => {
  const { defineComponent: define, h: render } = await import('vue')
  return {
    Position: { Top: 'top', Right: 'right', Bottom: 'bottom', Left: 'left' },
    Handle: define({
      name: 'Handle',
      props: ['id', 'type', 'position', 'isConnectable', 'isConnectableStart', 'isConnectableEnd'],
      setup: (props) => () =>
        render('i', {
          class: 'handle',
          'data-id': props.id,
          'data-type': props.type,
          'data-connectable': String(props.isConnectable)
        })
    }),
    NodeResizer: define({
      name: 'NodeResizer',
      props: ['isVisible', 'minWidth', 'minHeight', 'keepAspectRatio'],
      emits: ['resizeStart', 'resizeEnd'],
      setup: (props) => () =>
        render('b', {
          class: 'resizer',
          'data-visible': String(props.isVisible),
          'data-ratio': String(props.keepAspectRatio)
        })
    })
  }
})

afterEach(() => {
  vi.restoreAllMocks()
})

const record = (extra: Partial<CanvasNodeRecord> = {}): CanvasNodeRecord => ({
  id: 'n1',
  type: 'text',
  x: 0,
  y: 0,
  width: 200,
  height: 100,
  ...extra
})

interface Setup {
  node?: Partial<CanvasNodeRecord>
  context?: Partial<CanvasContext>
  selected?: boolean
  width?: number
  height?: number
}

function open({ node = {}, context = {}, selected = false, width = 200, height = 100 }: Setup = {}) {
  const editing = ref<string | undefined>()
  const draft = ref('')
  const edit = {
    editing,
    draft,
    begin: vi.fn(),
    typed: vi.fn(),
    end: vi.fn(),
    resume: vi.fn(),
    hasUnsaved: vi.fn(() => false)
  }
  const ctx: CanvasContext = {
    theme: 'dark',
    uid: 'canvas-test',
    html: () => undefined,
    file: () => undefined,
    resolved: () => undefined,
    projectFiles: () => undefined,
    image: () => undefined,
    openFile: vi.fn(),
    editable: () => true,
    edit,
    resizeStart: vi.fn(),
    resizeEnd: vi.fn(),
    ...context
  }
  const Host = defineComponent({
    setup() {
      provide(canvasContextKey, ctx)
      return () => h(CanvasNode, { data: { node: record(node) }, selected, width, height })
    }
  })
  const mounted = mountWithApp(Host, { attach: true })
  return { ...mounted, ctx, edit, editing, draft }
}

const textPreview = (text: string): FilePreview => ({ kind: 'text', text, truncated: false, hash: 'h' })

describe('CanvasNode', () => {
  it('trägt Art, Form, Rahmen und Ausrichtung als Klassen und die Farbe als Eigenschaft', () => {
    const { wrapper } = open({
      node: { color: '1', styleAttributes: { shape: 'pill', border: 'dashed', textAlign: 'right' } },
      selected: true
    })
    const root = wrapper.get('.canvas-node')
    expect(root.classes()).toEqual(
      expect.arrayContaining(['type-text', 'shape-pill', 'border-dashed', 'align-right', 'selected', 'editable'])
    )
    expect(root.attributes('style')).toContain('--node-line: #fb464c')
    wrapper.unmount()
  })

  it('zeigt einen Textknoten ohne gerendertes HTML als reinen Text und mit HTML gerendert', () => {
    const plain = open({ node: { text: 'Hallo <b>' } })
    expect(plain.wrapper.get('p.plain').text()).toBe('Hallo <b>')
    const html = open({
      node: { text: 'x' },
      context: { html: (key) => (key === 'n:n1' ? '<p>Gerendert</p>' : undefined) }
    })
    expect(html.wrapper.get('.markdown-view').text()).toBe('Gerendert')
    plain.wrapper.unmount()
    html.wrapper.unmount()
  })

  it('zeigt bei offenem Textfeld das Feld mit Fokus und meldet Tippen, Verlassen und Esc', async () => {
    const { wrapper, editing, draft, edit } = open({ node: { text: 'alt' } })
    editing.value = 'n1'
    draft.value = 'alt'
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick()
    const field = wrapper.get('textarea')
    expect(field.attributes('aria-label')).toBe('Text des Knotens')
    expect(document.activeElement).toBe(field.element)
    await field.setValue('neu')
    expect(draft.value).toBe('neu')
    expect(edit.typed).toHaveBeenCalled()
    await field.trigger('keydown', { key: 'Escape' })
    await field.trigger('blur')
    expect(edit.end).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })

  it('macht das Textfeld schreibgeschützt, wenn nichts zu ändern ist, und lässt keine Griffe', () => {
    const { wrapper, editing } = open({ node: { text: 'alt' }, context: { editable: () => false } })
    editing.value = 'n1'
    return wrapper.vm.$nextTick().then(() => {
      expect(wrapper.get('textarea').attributes('readonly')).toBeDefined()
      expect(wrapper.get('textarea').classes()).toContain('halted')
      expect(wrapper.find('.resizer').exists()).toBe(false)
      expect(wrapper.get('.canvas-node').classes()).not.toContain('editable')
      expect(wrapper.findAll('.handle').every((handle) => handle.attributes('data-connectable') === 'false')).toBe(true)
      wrapper.unmount()
    })
  })

  it('legt je Seite einen Anschluss für den Anfang und einen für das Ende an', () => {
    const { wrapper } = open()
    const handles = wrapper.findAll('.handle').map((h) => `${h.attributes('data-id')}:${h.attributes('data-type')}`)
    expect(handles).toEqual([
      'top:source',
      'top:target',
      'right:source',
      'right:target',
      'bottom:source',
      'bottom:target',
      'left:source',
      'left:target'
    ])
    wrapper.unmount()
  })

  it('zeigt die Griffe nur beim gewählten Knoten und meldet Beginn und Ende der Größenänderung', async () => {
    const { wrapper, ctx } = open({ selected: true, node: { ratio: 1 } })
    const resizer = wrapper.getComponent({ name: 'NodeResizer' })
    expect(resizer.attributes('data-visible')).toBe('true')
    expect(resizer.attributes('data-ratio')).toBe('true')
    resizer.vm.$emit('resizeStart')
    resizer.vm.$emit('resizeEnd', { params: { x: 1, y: 2, width: 300, height: 150 } })
    expect(ctx.resizeStart).toHaveBeenCalledWith('n1')
    expect(ctx.resizeEnd).toHaveBeenCalledWith('n1', { x: 1, y: 2, width: 300, height: 150 })
    wrapper.unmount()
  })

  describe('Datei', () => {
    const file = { type: 'file' as const, file: 'Notizen/plan.md' }

    it('zeigt den Namen und bis zur Vorschau „Wird gelesen …“', () => {
      const { wrapper } = open({ node: file })
      expect(wrapper.get('.file-name').text()).toBe('plan.md')
      expect(wrapper.get('p.plain').text()).toBe('Wird gelesen …')
      wrapper.unmount()
    })

    it('zeigt Markdown gerendert und anderen Text roh in einer Karte „Keine Vorschau“', () => {
      const md = open({
        node: file,
        context: {
          file: () => textPreview('# x'),
          html: (key) => (key === 'f:Notizen/plan.md' ? '<h1>x</h1>' : undefined)
        }
      })
      expect(md.wrapper.get('.file-body .markdown-view').html()).toContain('<h1>x</h1>')
      const txt = open({ node: { type: 'file', file: 'a.txt' }, context: { file: () => textPreview('roh') } })
      expect(txt.wrapper.get('.card span').text()).toBe('Keine Vorschau in der Canvas.')
      md.wrapper.unmount()
      txt.wrapper.unmount()
    })

    it('nennt, warum es nichts zu zeigen gibt', () => {
      const missing = open({ node: file, context: { file: () => ({ kind: 'unavailable', reason: 'missing' }) } })
      expect(missing.wrapper.get('.card strong').text()).toBe('plan.md')
      expect(missing.wrapper.get('.card span').text()).toBe('Diese Datei gibt es nicht (mehr).')
      missing.wrapper.unmount()
    })

    it('nennt eine verschobene Datei mit ihrem neuen Pfad und öffnet sie dort', async () => {
      const moved = open({
        node: file,
        context: {
          file: () => ({ kind: 'unavailable', reason: 'missing' }),
          resolved: (path) => path,
          projectFiles: () => ['README.md', 'archiv/plan.md']
        }
      })
      expect(moved.wrapper.findAll('.card span').map((one) => one.text())).toEqual(['Verschoben', 'archiv/plan.md'])
      await moved.wrapper.get('.card').trigger('click')
      expect(moved.ctx.openFile).toHaveBeenCalledExactlyOnceWith('archiv/plan.md')
      moved.wrapper.unmount()
    })

    it('öffnet die Datei mit dem Ziel aus dem Hauptprozess, und nur wenn es das gibt', async () => {
      const resolved = open({ node: file, context: { resolved: () => 'Vault/Notizen/plan.md' } })
      await resolved.wrapper.get('.file-name').trigger('click')
      expect(resolved.ctx.openFile).toHaveBeenCalledWith('Vault/Notizen/plan.md')
      const unknown = open({ node: file })
      await unknown.wrapper.get('.file-name').trigger('click')
      expect(unknown.ctx.openFile).not.toHaveBeenCalled()
      resolved.wrapper.unmount()
      unknown.wrapper.unmount()
    })

    it('zeigt ein Bild und danach die Karte, wenn es sich nicht laden lässt', async () => {
      const preview: FilePreview = { kind: 'image', url: 'minimap-image://bild/' }
      const { wrapper } = open({
        node: { type: 'file', file: 'b.png' },
        context: { file: () => preview, image: () => 'minimap-image://x/' }
      })
      const img = wrapper.get('img')
      expect(img.attributes('src')).toBe('minimap-image://x/')
      expect(img.attributes('alt')).toBe('b.png')
      await img.trigger('error')
      expect(wrapper.find('img').exists()).toBe(false)
      expect(wrapper.get('.card span').text()).toBe('Das Bild ließ sich nicht anzeigen.')
      wrapper.unmount()
    })

    it('scrollt zur Überschrift aus dem Unterpfad und lässt Blöcke und fehlende Überschriften in Ruhe', async () => {
      const offset = vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(120)
      const context = { file: () => textPreview('x'), html: () => '<h1>Anfang</h1><h2>Ziele</h2>' }
      const jump = open({ node: { ...file, subpath: '#ziele' }, context })
      await jump.wrapper.vm.$nextTick()
      await jump.wrapper.vm.$nextTick()
      expect((jump.wrapper.get('.file-body').element as HTMLElement).scrollTop).toBe(120)
      const block = open({ node: { ...file, subpath: '#^abc' }, context })
      const none = open({ node: { ...file, subpath: '#gibtsnicht' }, context })
      await block.wrapper.vm.$nextTick()
      await none.wrapper.vm.$nextTick()
      expect((block.wrapper.get('.file-body').element as HTMLElement).scrollTop).toBe(0)
      expect((none.wrapper.get('.file-body').element as HTMLElement).scrollTop).toBe(0)
      offset.mockRestore()
      for (const m of [jump, block, none]) m.wrapper.unmount()
    })
  })

  describe('Link und Gruppe', () => {
    it('zeigt Host und Adresse und öffnet den Link im Browser', async () => {
      const { wrapper, api } = open({ node: { type: 'link', url: 'https://example.com/pfad' } })
      expect(wrapper.get('.link-card strong').text()).toBe('example.com')
      expect(wrapper.get('.link-card').attributes('title')).toBe('example.com im Browser öffnen')
      await wrapper.get('.link-card').trigger('click')
      expect(api.app.openExternal).toHaveBeenCalledWith({ url: 'https://example.com/pfad' })
      wrapper.unmount()
    })

    it('zeigt bei einer Adresse ohne Host keinen Host', () => {
      const { wrapper } = open({ node: { type: 'link', url: 'unsinn' } })
      expect(wrapper.find('.link-card strong').exists()).toBe(false)
      expect(wrapper.get('.link-card').attributes('title')).toBe('Im Browser öffnen')
      wrapper.unmount()
    })

    it('zeigt von einer Gruppe Namen und Hintergrund, aber keine Form', () => {
      const { wrapper } = open({
        node: { type: 'group', label: 'Plan', background: 'bild.png', backgroundStyle: 'repeat' },
        context: { image: () => 'minimap-image://bg/' }
      })
      expect(wrapper.get('.group-label').text()).toBe('Plan')
      expect(wrapper.get('.group-background').attributes('style')).toContain('minimap-image://bg/')
      expect(wrapper.find('svg.shape').exists()).toBe(false)
      wrapper.unmount()
    })

    it('zeigt mit Bezug die Karte des Tickets oder der Session statt Datei oder Text (whiteboard-canvas/04)', () => {
      const ticket = open({ node: { type: 'file', file: 'a.md', minimap: { ref: { kind: 'ticket' } } } })
      expect(ticket.wrapper.get('.source-kind').text()).toBe('Ticket')
      expect(ticket.wrapper.find('.file-head').exists()).toBe(false)
      ticket.wrapper.unmount()
      const session = open({ node: { text: 'Session', minimap: { ref: { kind: 'session', id: 'abc' } } } })
      expect(session.wrapper.get('.source-kind').text()).toBe('Session')
      expect(session.wrapper.find('p.plain').exists()).toBe(false)
      session.wrapper.unmount()
      const unknown = open({ node: { text: 'Fremd', minimap: { ref: { kind: 'studio' } } } })
      expect(unknown.wrapper.get('p.plain').text()).toBe('Fremd')
      unknown.wrapper.unmount()
    })
  })
})
