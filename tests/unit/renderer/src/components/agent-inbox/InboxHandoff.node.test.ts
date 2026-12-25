import { describe, it, expect } from 'vitest'
import { handoffSections } from '@src/renderer/src/preview/markdown-message'

describe('Übergabeabschnitte', () => {
  it('erhält Reihenfolge, Vorspann und Code mit scheinbaren Zwischenüberschriften', () => {
    const sections = handoffSections('Vorspann\n## Ziel\nPrüfen\n~~~md\n## kein Abschnitt\n~~~\n## Quelle\nQuelle.md')
    expect(sections.map((s) => s.title)).toEqual(['', 'Ziel', 'Quelle'])
    expect(sections[0]?.body).toBe('Vorspann')
    expect(sections[1]?.body).toContain('## kein Abschnitt')
    expect(sections[2]?.body).toBe('Quelle.md')
  })
  it('erhält die unveränderte Markdown-Ansicht als Rückfall', () => {
    expect(handoffSections('Nur **Markdown**')).toEqual([{ title: '', body: 'Nur **Markdown**' }])
  })
})
