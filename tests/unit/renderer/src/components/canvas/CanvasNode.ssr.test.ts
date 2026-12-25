import { defineComponent, h, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { CanvasNode } from '@src/shared/canvas/model'
import type { FilePreview } from '@src/shared/explorer'
import { canvasContextKey, type CanvasContext } from '@src/renderer/src/composables/use-canvas-context'
import { renderHtml } from '../render.testutil'
import CanvasNodeView from '@src/renderer/src/components/canvas/CanvasNode.vue'

// Griffe und Anschlüsse brauchen eine laufende Vue Flow; hier zeigen sie nur, was sie bekommen.
vi.mock('@xyflow/vue', () => {
  const stub = (name: string) =>
    defineComponent({
      name,
      inheritAttrs: false,
      setup(_, { attrs }) {
        const shown = () =>
          Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && !key.startsWith('on')))
        return () => h('i', { class: [name, attrs.class], 'data-props': JSON.stringify(shown()) })
      }
    })
  return {
    Handle: stub('handle'),
    NodeResizer: stub('resizer'),
    Position: { Top: 'top', Right: 'right', Bottom: 'bottom', Left: 'left' }
  }
})

interface Setup {
  editable?: boolean
  editing?: string
  html?: Record<string, string>
  files?: Record<string, FilePreview>
  images?: Record<string, string>
}

function render(node: CanvasNode, setup: Setup = {}, selected = false): Promise<string> {
  const context: CanvasContext = {
    theme: 'dark',
    uid: 'u',
    html: (key) => setup.html?.[key],
    file: (path) => setup.files?.[path],
    resolved: (path) => `umgebung/${path}`,
    projectFiles: () => undefined,
    image: (path) => setup.images?.[path],
    openFile: () => undefined,
    editable: () => setup.editable ?? true,
    edit: {
      editing: ref(setup.editing),
      draft: ref('Entwurf'),
      begin: () => undefined,
      typed: () => undefined,
      end: () => undefined,
      resume: () => undefined,
      hasUnsaved: () => false
    },
    resizeStart: () => undefined,
    resizeEnd: () => undefined
  }
  return renderHtml(CanvasNodeView, { data: { node }, selected, width: 200, height: 100 }, (app) =>
    app.provide(canvasContextKey, context)
  )
}

/** Klassen des äußeren Elements. */
const rootClass = (html: string): string => /^<div class="([^"]*)"/.exec(html)?.[1] ?? ''
const rootStyle = (html: string): string => /^<div class="[^"]*" style="([^"]*)"/.exec(html)?.[1] ?? ''
/** Was die (gemockten) Griffe und Anschlüsse bekommen. */
const propsOf = (
  html: string,
  name: 'resizer' | 'handle anchor source' | 'handle anchor target'
): Record<string, unknown>[] =>
  [...html.matchAll(new RegExp(`<i class="${name}" data-props="([^"]*)"`, 'g'))].map((m) =>
    JSON.parse(m[1]!.replaceAll('&quot;', '"'))
  )

const base = { x: 0, y: 0, width: 200, height: 100 }
const text = (extra: Partial<CanvasNode> = {}): CanvasNode => ({
  id: 't',
  type: 'text',
  text: 'Hallo\nWelt',
  ...base,
  ...extra
})
const file = (path: string, extra: Partial<CanvasNode> = {}): CanvasNode => ({
  id: 'f',
  type: 'file',
  file: path,
  ...base,
  ...extra
})
const textPreview = (text: string): FilePreview => ({ kind: 'text', text, truncated: false, hash: 'h' })

describe('CanvasNode', () => {
  it('Text als HTML: Farbe, Auswahl, dynamische Höhe, Rechteck', async () => {
    const html = await render(text({ color: '3', dynamicHeight: true }), { html: { 'n:t': '<p>Hallo</p>' } }, true)
    expect(rootClass(html)).toBe(
      'canvas-node type-text shape-rectangle border-solid align-left dynamic selected editable'
    )
    expect(rootStyle(html)).toBe('--node-line:#e0de71;--node-fill:color-mix(in srgb, #e0de71 14%, var(--surface));')
    expect(html).toContain('<rect x="1" y="1" width="198" height="98" rx="8">')
    expect(html).toContain(
      '<div class="body text">\n<article class="markdown-view" data-profile="canvas" data-editable="false" data-local="false">\n<p>Hallo</p>\n</article>'
    )
    expect(propsOf(html, 'resizer')).toEqual([
      { 'is-visible': true, 'min-width': 60, 'min-height': 40, 'keep-aspect-ratio': false }
    ])
  })

  it('Text als reiner Text: Raute, gestrichelt, zentriert', async () => {
    const html = await render(text({ styleAttributes: { shape: 'diamond', border: 'dashed', textAlign: 'center' } }))
    expect(rootClass(html)).toBe('canvas-node type-text shape-diamond border-dashed align-center editable')
    expect(rootStyle(html)).toBe('--node-line:var(--line-strong);--node-fill:var(--surface);')
    expect(html).toContain('<path d="M 100 1 L 199 50 L 100 99 L 1 50 Z">')
    expect(html).toContain('<p class="plain">Hallo\nWelt</p>')
    expect(html).not.toContain('markdown-view')
  })

  it('Text im Textfeld, bearbeitbar und schreibgeschützt', async () => {
    const editing = await render(text(), { editing: 't' })
    expect(editing).toContain(
      '<textarea class="text-field nodrag nopan nowheel" aria-label="Text des Knotens" spellcheck="false">Entwurf</textarea>'
    )

    const halted = await render(text({ ratio: 2 }), { editing: 't', editable: false })
    expect(rootClass(halted)).toBe('canvas-node type-text shape-rectangle border-solid align-left')
    expect(halted).toContain(
      '<textarea class="halted text-field nodrag nopan nowheel" readonly aria-label="Text des Knotens"'
    )
    expect(propsOf(halted, 'resizer')).toEqual([])
  })

  it('Anschlüsse: je Seite Quelle und Ziel, nur wenn bearbeitbar verbindbar', async () => {
    const sides = ['top', 'right', 'bottom', 'left']
    const html = await render(text())
    expect(propsOf(html, 'handle anchor source')).toEqual(
      sides.map((id) => ({
        id,
        type: 'source',
        position: id,
        'is-connectable': true,
        'is-connectable-start': true,
        'is-connectable-end': false
      }))
    )
    expect(propsOf(html, 'handle anchor target')).toEqual(
      sides.map((id) => ({
        id,
        type: 'target',
        position: id,
        'is-connectable': true,
        'is-connectable-start': false,
        'is-connectable-end': true
      }))
    )
    const locked = await render(text(), { editable: false })
    for (const props of [...propsOf(locked, 'handle anchor source'), ...propsOf(locked, 'handle anchor target')]) {
      expect(props).toMatchObject({
        'is-connectable': false,
        'is-connectable-start': false,
        'is-connectable-end': false
      })
    }
  })

  it('Datei: Kopf mit Namen, lädt noch', async () => {
    const html = await render(file('ordner/a.md'))
    expect(rootClass(html)).toBe('canvas-node type-file shape-rectangle border-solid align-left editable')
    expect(html).toContain('<div class="body file">')
    expect(html).toContain(
      '<header class="file-head">\n<button type="button" class="file-name truncate" title="a.md öffnen">a.md</button>'
    )
    expect(html).toContain('<p class="plain muted">Wird gelesen …</p>')
  })

  it('Datei: Karte mit Grund, wenn es keine Vorschau gibt', async () => {
    const card = (name: string, reason: string) =>
      `<button type="button" class="card" title="${name} öffnen">\n<strong>${name}</strong>\n<span>${reason}</span>`
    expect(await render(file('a.md'), { files: { 'a.md': { kind: 'unavailable', reason: 'missing' } } })).toContain(
      card('a.md', 'Diese Datei gibt es nicht (mehr).')
    )
    expect(await render(file('a.txt'), { files: { 'a.txt': textPreview('x') } })).toContain(
      card('a.txt', 'Keine Vorschau in der Canvas.')
    )
    expect(await render(file('gross.png'), { files: { 'gross.png': { kind: 'none', tooLarge: true } } })).toContain(
      card('gross.png', 'Das Bild ist größer als 20 MB.')
    )

    const selected = await render(file('x.bin'), { files: { 'x.bin': { kind: 'none' } } }, true)
    expect(selected).toContain(card('x.bin', 'Keine Vorschau in der Canvas.'))
    expect(rootClass(selected)).toBe('canvas-node type-file shape-rectangle border-solid align-left selected editable')
    expect(propsOf(selected, 'resizer')[0]).toMatchObject({ 'is-visible': true })
  })

  it('Datei: Markdown als HTML oder als Text, Bild', async () => {
    const markdown = await render(file('a.md', { subpath: '#Kopf' }), {
      files: { 'a.md': textPreview('# Kopf') },
      html: { 'f:a.md': '<h1>Kopf</h1>' }
    })
    expect(markdown).toContain(
      '<div class="file-body nowheel">\n<article class="markdown-view" data-profile="canvas" data-editable="false" data-local="true">'
    )
    expect(markdown).toContain('Kopf</h1>')

    const plain = await render(file('a.md'), { files: { 'a.md': textPreview('# Kopf') } })
    expect(plain).toContain('<div class="file-body nowheel">\n<pre class="plain"># Kopf</pre>')

    const image = await render(file('bild.png'), {
      files: { 'bild.png': { kind: 'image', url: 'minimap-image://bild/' } },
      images: { 'bild.png': 'minimap-image://bild/' }
    })
    expect(image).toContain(
      '<div class="file-body nowheel">\n<img src="minimap-image://bild/" alt="bild.png" draggable="false">'
    )
  })

  it('Link: Host als Titel, ungültige Adresse ohne Host', async () => {
    const link = await render({ id: 'l', type: 'link', url: 'https://example.com/x', ...base })
    expect(rootClass(link)).toBe('canvas-node type-link shape-rectangle border-solid align-left editable')
    expect(link).toContain(
      '<button type="button" class="body link-card" title="example.com im Browser öffnen">\n<strong>example.com</strong>\n<span class="url">https://example.com/x</span>'
    )

    const invalid = await render({ id: 'l', type: 'link', url: 'kein url', ...base }, { editable: false })
    expect(invalid).toContain(
      '<button type="button" class="body link-card" title="Im Browser öffnen">\n<span class="url">kein url</span>'
    )
    expect(invalid).not.toContain('<strong>')
    expect(propsOf(invalid, 'resizer')).toEqual([])
  })

  it('Gruppe: Farbe, Hintergrund, Beschriftung', async () => {
    const group = await render(
      { id: 'g', type: 'group', label: 'Plan', background: 'bg.png', backgroundStyle: 'ratio', color: '2', ...base },
      {
        images: { 'bg.png': 'minimap-image://bg/' }
      },
      true
    )
    expect(rootClass(group)).toBe('canvas-node type-group shape-rectangle border-solid align-left selected editable')
    expect(rootStyle(group)).toBe('--node-line:#e9973f;--node-fill:color-mix(in srgb, #e9973f 9%, transparent);')
    expect(group).toContain(
      '<div class="group-background" style="background-image:url(&quot;minimap-image://bg/&quot;);background-position:center;background-repeat:no-repeat;background-size:contain;">'
    )
    expect(group).toContain('<div class="group-label truncate" title="Plan">Plan</div>')

    const empty = await render({ id: 'g', type: 'group', ...base })
    expect(rootStyle(empty)).toBe(
      '--node-line:var(--line-strong);--node-fill:color-mix(in srgb, var(--text) 3%, transparent);'
    )
    expect(empty).not.toContain('group-background')
    expect(empty).not.toContain('group-label')
  })
})
