import { describe, expect, it } from 'vitest'
import {
  cardReason,
  fileDisplayName,
  groupBackgroundStyle,
  headingTarget,
  isMarkdownPath,
  linkHost,
  nodeColors,
  type CardTexts
} from '@src/renderer/src/canvas/node-view'

const texts: CardTexts = {
  preview: { missing: 'fehlt', outside: 'außerhalb', unreadable: 'unlesbar', imageTooLarge: (mb) => `Bild über ${mb}` },
  canvas: { noPreview: 'keine Vorschau', imageBroken: 'Bild defekt' }
}
const options = { markdown: false, imageBroken: false }

describe('isMarkdownPath', () => {
  it('erkennt .md und .markdown ohne Rücksicht auf Groß- und Kleinschreibung', () => {
    expect(isMarkdownPath('a/Notiz.MD')).toBe(true)
    expect(isMarkdownPath('x.markdown')).toBe(true)
    expect(isMarkdownPath('x.mdx')).toBe(false)
    expect(isMarkdownPath('md')).toBe(false)
    expect(isMarkdownPath(undefined)).toBe(false)
  })
})

describe('nodeColors', () => {
  it('nimmt ohne Farbe die Linie des Themas und eine flache Füllung', () => {
    expect(nodeColors(undefined, false)).toEqual({
      '--node-line': 'var(--line-strong)',
      '--node-fill': 'var(--surface)'
    })
  })
  it('mischt die Farbe in die Füllung, bei Gruppen blasser und durchsichtig', () => {
    expect(nodeColors('#f00', false)['--node-fill']).toBe('color-mix(in srgb, #f00 14%, var(--surface))')
    expect(nodeColors('#f00', true)['--node-fill']).toBe('color-mix(in srgb, #f00 9%, transparent)')
    expect(nodeColors(undefined, true)['--node-fill']).toBe('color-mix(in srgb, var(--text) 3%, transparent)')
    expect(nodeColors('#f00', true)['--node-line']).toBe('#f00')
    // Haftnotiz (whiteboard-canvas/03): kräftiger gefüllt; ohne Farbe wie ein Textknoten.
    expect(nodeColors('#f00', false, true)['--node-fill']).toBe('color-mix(in srgb, #f00 34%, var(--surface))')
    expect(nodeColors(undefined, false, true)).toEqual(nodeColors(undefined, false))
  })
})

describe('fileDisplayName', () => {
  it('zeigt den Namen hinter dem letzten Schrägstrich', () => {
    expect(fileDisplayName('a/b/c.md')).toBe('c.md')
    expect(fileDisplayName('c.md')).toBe('c.md')
    expect(fileDisplayName(undefined)).toBe('')
  })
  it('ersetzt unsichtbare Steuerzeichen durch �', () => {
    expect(fileDisplayName('a/b‮c.md')).toContain('�')
  })
})

describe('cardReason', () => {
  it('hat ohne Vorschau keinen Grund (der Knoten zeigt „lädt“)', () => {
    expect(cardReason(undefined, options, texts)).toBeUndefined()
  })
  it('nennt, warum nichts zu lesen ist', () => {
    expect(cardReason({ kind: 'unavailable', reason: 'missing' }, options, texts)).toBe('fehlt')
    expect(cardReason({ kind: 'unavailable', reason: 'outside' }, options, texts)).toBe('außerhalb')
    expect(cardReason({ kind: 'unavailable', reason: 'unreadable' }, options, texts)).toBe('unlesbar')
  })
  it('unterscheidet zu große Bilder von „keine Vorschau“', () => {
    expect(cardReason({ kind: 'none', tooLarge: true }, options, texts)).toBe('Bild über 20 MB')
    expect(cardReason({ kind: 'none' }, options, texts)).toBe('keine Vorschau')
  })
  it('zeigt Text nur bei Markdown, sonst die Karte', () => {
    const text = { kind: 'text', text: 'x', truncated: false, hash: 'h' } as const
    expect(cardReason(text, options, texts)).toBe('keine Vorschau')
    expect(cardReason(text, { ...options, markdown: true }, texts)).toBeUndefined()
  })
  it('zeigt bei defektem Bild die Karte, sonst das Bild', () => {
    const image = { kind: 'image', url: 'minimap-image://bild/' } as const
    expect(cardReason(image, options, texts)).toBeUndefined()
    expect(cardReason(image, { ...options, imageBroken: true }, texts)).toBe('Bild defekt')
  })
})

describe('headingTarget', () => {
  it('nimmt die Überschrift hinter dem letzten # in Kleinbuchstaben', () => {
    expect(headingTarget('#Ziele')).toBe('ziele')
    expect(headingTarget('Kapitel#Unter#  Ziele ')).toBe('ziele')
  })
  it('gibt für Blöcke, leere und fehlende Angaben nichts', () => {
    expect(headingTarget('#^abc123')).toBeUndefined()
    expect(headingTarget('#')).toBeUndefined()
    expect(headingTarget('')).toBeUndefined()
    expect(headingTarget(undefined)).toBeUndefined()
  })
  it('behandelt eine Angabe ohne # als Überschrift, wie bisher', () => {
    expect(headingTarget('Ziele')).toBe('ziele')
  })
})

describe('linkHost', () => {
  it('liefert den Host mit Port', () => {
    expect(linkHost('https://example.com:8080/pfad?q=1')).toBe('example.com:8080')
  })
  it('liefert bei Unsinn und ohne Adresse einen leeren Text', () => {
    expect(linkHost('keine adresse')).toBe('')
    expect(linkHost(undefined)).toBe('')
  })
})

describe('groupBackgroundStyle', () => {
  it('kachelt bei repeat', () => {
    expect(groupBackgroundStyle('minimap-image://x/', 'repeat')).toEqual({
      backgroundImage: 'url("minimap-image://x/")',
      backgroundPosition: 'center',
      backgroundRepeat: 'repeat'
    })
  })
  it('passt bei ratio ein und füllt sonst', () => {
    expect(groupBackgroundStyle('b', 'ratio')).toMatchObject({
      backgroundRepeat: 'no-repeat',
      backgroundSize: 'contain'
    })
    expect(groupBackgroundStyle('b', 'cover')).toMatchObject({ backgroundSize: 'cover' })
    expect(groupBackgroundStyle('b', undefined)).toMatchObject({ backgroundSize: 'cover' })
  })
})
