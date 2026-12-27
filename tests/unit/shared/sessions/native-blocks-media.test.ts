import media from '@fixtures/native-agent-sessions/media.json'
import { describe, expect, it } from 'vitest'
import { readNativeBlock } from '@src/shared/sessions/native-blocks'

const fallback = { type: 'unsupported', original: 'media' }

describe('Medienblock im nativen Verlauf', () => {
  it('liest Bild, PDF-Seite, Aufnahmen, Transkript und externe Quelle aus den Fixtures', () => {
    for (const raw of [media.image, media.pdfPage, media.audio, media.video, media.transcript, media.external]) {
      expect(readNativeBlock(raw)).toMatchObject({ type: 'media', kind: raw.kind, source: raw.source })
    }
    expect(readNativeBlock(media.pdfPage)).toMatchObject({ excerpt: { page: 3, pageCount: 12 } })
    expect(readNativeBlock(media.audio)).toMatchObject({ cues: [{ startMs: 42000, speaker: 'Nutzerin' }, {}] })
  })

  it('liest ein unpassendes Dateiformat; den Grund nennt erst die Ansicht', () => {
    expect(readNativeBlock(media.wrongFormat)).toMatchObject({ type: 'media', kind: 'image' })
  })

  it('fällt bei Pfad und Adresse zugleich oder bei einer Adresse ohne Web-Schema zurück', () => {
    const both = { ...media.image.source, address: 'https://example.org/a.png' }
    expect(readNativeBlock({ ...media.image, source: both })).toMatchObject(fallback)
    const file = { label: 'a', address: 'file:///etc/passwd' }
    expect(readNativeBlock({ ...media.image, source: file })).toMatchObject(fallback)
  })

  it('fällt bei absoluten Pfaden und Pfaden mit „..“ zurück', () => {
    for (const path of ['/etc/a.png', 'C:\\a.png', '\\\\server\\a.png', '../a.png', 'docs/../../a.png']) {
      expect(readNativeBlock({ ...media.image, source: { label: 'a', path } })).toMatchObject(fallback)
      expect(readNativeBlock({ ...media.video, preview: path })).toMatchObject(fallback)
    }
  })

  it('verlangt eine Seite für die PDF-Seite und nimmt Seiten nur dort an', () => {
    expect(readNativeBlock({ ...media.pdfPage, excerpt: undefined })).toMatchObject(fallback)
    expect(readNativeBlock({ ...media.pdfPage, excerpt: { page: 13, pageCount: 12 } })).toMatchObject(fallback)
    expect(readNativeBlock({ ...media.pdfPage, excerpt: { page: 0 } })).toMatchObject(fallback)
    expect(readNativeBlock({ ...media.audio, excerpt: { page: 2 } })).toMatchObject(fallback)
    // Ein Auszug ohne Seite und ohne Beginn sagt nicht, was er auslässt.
    expect(readNativeBlock({ ...media.audio, excerpt: {} })).toMatchObject(fallback)
    expect(readNativeBlock({ ...media.audio, excerpt: { endMs: 9 } })).toMatchObject(fallback)
  })

  it('nimmt Zeitmarken nur bei Aufnahmen und Transkripten, aufsteigend und mit Ende nach Beginn', () => {
    expect(readNativeBlock({ ...media.image, excerpt: { startMs: 1 } })).toMatchObject(fallback)
    expect(readNativeBlock({ ...media.image, cues: media.audio.cues })).toMatchObject(fallback)
    expect(readNativeBlock({ ...media.audio, excerpt: { startMs: 5, endMs: 4 } })).toMatchObject(fallback)
    const reversed = [...media.audio.cues].reverse()
    expect(readNativeBlock({ ...media.audio, cues: reversed })).toMatchObject(fallback)
    const backwards = [{ startMs: 9, endMs: 8, text: 'x' }]
    expect(readNativeBlock({ ...media.audio, cues: backwards })).toMatchObject(fallback)
    expect(readNativeBlock({ ...media.audio, cues: [{ startMs: 1.5, text: 'x' }] })).toMatchObject(fallback)
  })

  it('verlangt beim Transkript mindestens eine Zeitmarke', () => {
    expect(readNativeBlock({ ...media.transcript, cues: [] })).toMatchObject(fallback)
    expect(readNativeBlock({ ...media.transcript, cues: undefined })).toMatchObject(fallback)
  })

  it('weist fremde Felder, unbekannte Arten und ein Standbild beim Bild ab', () => {
    expect(readNativeBlock({ ...media.image, autoplay: true })).toMatchObject(fallback)
    expect(readNativeBlock({ ...media.image, kind: 'stream' })).toMatchObject(fallback)
    expect(readNativeBlock({ ...media.image, preview: 'docs/a.png' })).toMatchObject(fallback)
  })
})
