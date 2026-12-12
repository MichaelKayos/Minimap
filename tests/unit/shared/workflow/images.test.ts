import { describe, expect, it } from 'vitest'
import {
  imageTypeOfPath,
  markdownImages,
  sniffImageType,
  ticketAssetPath,
  ticketImageName,
  ticketImageProblem
} from '@src/shared/workflow/images'
import { MAX_TICKET_IMAGE_BYTES, MAX_TICKET_IMAGES } from '@src/shared/workflow/model'

const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])
const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50])

describe('Bilder am Bug (workflow-board/42)', () => {
  it('erlaubt PNG, JPEG, WebP und GIF bis zur Grenze', () => {
    expect(ticketImageProblem({ type: 'image/png', size: 10 })).toBeUndefined()
    expect(ticketImageProblem({ type: 'image/svg+xml', size: 10 })).toBe('type')
    expect(ticketImageProblem({ type: 'image/jpeg', size: MAX_TICKET_IMAGE_BYTES + 1 })).toBe('size')
    expect(ticketImageProblem({ type: 'image/gif', size: 0 })).toBe('size')
    expect(ticketImageProblem({ type: 'image/webp', size: 1 }, MAX_TICKET_IMAGES)).toBe('count')
  })

  it('erkennt den Typ am Inhalt, nicht am Namen', () => {
    expect(sniffImageType(png)).toBe('image/png')
    expect(sniffImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
    expect(sniffImageType(new TextEncoder().encode('GIF89a'))).toBe('image/gif')
    expect(sniffImageType(webp)).toBe('image/webp')
    expect(sniffImageType(new TextEncoder().encode('<svg></svg>'))).toBeUndefined()
  })

  it('benennt die Datei nach Ticket und Folge', () => {
    expect(ticketImageName('03', 'knopf-fehlt', 1, 'image/png')).toBe('03-knopf-fehlt-1.png')
    expect(ticketImageName('03', 'knopf-fehlt', 2, 'image/jpeg')).toBe('03-knopf-fehlt-2.jpg')
    expect(imageTypeOfPath('a/B.JPEG')).toBe('image/jpeg')
    expect(imageTypeOfPath('a/b.svg')).toBeUndefined()
  })
})

describe('Bilder in Tickets (workflow-board/42)', () => {
  it('findet Markdown-Bilder, nicht in Code-Blöcken', () => {
    expect(
      markdownImages(
        'Text\n\n![Screenshot 1](assets/03-x-1.png)\n![](<assets/mit leer.png> "t")\n```\n![nein](n.png)\n```\n'
      )
    ).toEqual([
      { alt: 'Screenshot 1', src: 'assets/03-x-1.png' },
      { alt: '', src: 'assets/mit leer.png' }
    ])
  })

  it.each([
    ['assets/03-x-1.png', '.scratch/f/issues/assets/03-x-1.png'],
    ['./assets/a%20b.png', '.scratch/f/issues/assets/a b.png'],
    ['../../../docs/bild.png', 'docs/bild.png'],
    ['../../../../draussen.png', undefined],
    ['/etc/bild.png', undefined],
    ['https://example.com/a.png', undefined],
    ['data:image/png;base64,AAAA', undefined],
    ['C:/bild.png', undefined]
  ])('löst %s relativ zum Ticket auf', (src, expected) => {
    expect(ticketAssetPath('.scratch/f/issues/03-x.md', src)).toBe(expected)
  })
})
