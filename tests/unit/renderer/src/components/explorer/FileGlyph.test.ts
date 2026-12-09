import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import { fileIcon, folderIcon } from '../../../../../../src/renderer/src/explorer/file-icon'
import FileGlyph from '../../../../../../src/renderer/src/components/explorer/FileGlyph.vue'

describe('FileGlyph', () => {
  it('zeichnet das Symbol der Datei nach ihrer Endung, versteckt vor Hilfsprogrammen', () => {
    const { wrapper } = mountWithApp(FileGlyph, { props: { name: 'app.vue' } })
    const icon = fileIcon('app.vue')
    expect(wrapper.get('svg').attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('path').attributes('d')).toBe(icon.path)
    expect(wrapper.get('svg').attributes('style')).toContain(icon.color)
  })

  it('zeichnet ein Ordnersymbol, offen oder zu', () => {
    const closed = mountWithApp(FileGlyph, { props: { name: 'docs', folder: true } }).wrapper
    const open = mountWithApp(FileGlyph, { props: { name: 'docs', folder: true, expanded: true } }).wrapper
    expect(closed.get('path').attributes('d')).toBe(folderIcon(false).path)
    expect(open.get('path').attributes('d')).toBe(folderIcon(true).path)
    expect(closed.get('path').attributes('d')).not.toBe(open.get('path').attributes('d'))
  })

  it('folgt einer anderen Datei, ohne neu zu mounten', async () => {
    const { wrapper } = mountWithApp(FileGlyph, { props: { name: 'a.ts' } })
    await wrapper.setProps({ name: 'README.md' })
    expect(wrapper.get('path').attributes('d')).toBe(fileIcon('README.md').path)
  })
})
