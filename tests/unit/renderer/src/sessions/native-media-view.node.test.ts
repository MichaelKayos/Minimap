import media from '@fixtures/native-agent-sessions/media.json'
import { parse } from 'valibot'
import { describe, expect, it } from 'vitest'
import { nativeBlock } from '@src/shared/sessions/native-blocks'
import {
  clock,
  cueQuote,
  excerptText,
  loadReason,
  mediaMeta,
  mediaStill,
  presence,
  type MediaBlock
} from '@src/renderer/src/sessions/native-media-view'
import { nativeMedia } from '@src/shared/i18n/de/native-media'
import { nativeMedia as english } from '@src/shared/i18n/en/native-media'

const read = (raw: unknown): MediaBlock => {
  const block = parse(nativeBlock, raw)
  if (block.type !== 'media') throw new Error('kein Medienblock')
  return block
}

describe('Medien im Verlauf', () => {
  it('lädt das Bild nur über seinen lokalen Pfad und das Standbild nur bei den anderen Arten', () => {
    expect(mediaStill(read(media.image))).toEqual({ path: 'docs/belege/import-vorschau.png' })
    expect(mediaStill(read(media.pdfPage))).toEqual({ path: 'docs/belege/pilotbericht-s3.png' })
    expect(mediaStill(read(media.video))).toEqual({ path: 'aufnahmen/import-standbild.png' })
    const windows = read({ ...media.image, source: { label: 'a', path: 'docs\\a.png' } })
    expect(mediaStill(windows)).toEqual({ path: 'docs/a.png' })
  })

  it('nennt ohne Player oder Quelle einen Grund aus der geschlossenen Menge', () => {
    expect(mediaStill(read(media.external))).toEqual({ reason: 'external' })
    expect(mediaStill(read(media.audio))).toEqual({ reason: 'no-player' })
    expect(mediaStill(read({ ...media.pdfPage, preview: undefined }))).toEqual({ reason: 'no-viewer' })
    expect(mediaStill(read({ ...media.image, source: { label: 'Skizze' } }))).toEqual({ reason: 'no-source' })
    expect(mediaStill(read({ ...media.audio, source: { label: 'Aufnahme' } }))).toEqual({ reason: 'no-source' })
    expect(mediaStill(read(media.transcript))).toBeUndefined()
  })

  it('weist unpassende Formate von Quelle und Standbild mit dem Grund „type“ ab', () => {
    expect(mediaStill(read(media.wrongFormat))).toEqual({ reason: 'type' })
    expect(mediaStill(read({ ...media.video, preview: 'aufnahmen/standbild.mp4' }))).toEqual({ reason: 'type' })
    const pdf = { ...media.pdfPage, source: { label: 'b', path: 'docs/bericht.docx' } }
    expect(mediaStill(read(pdf))).toEqual({ reason: 'type' })
    const transcript = { ...media.transcript, source: { label: 't', path: 'aufnahmen/interview.exe' } }
    expect(mediaStill(read(transcript))).toEqual({ reason: 'type' })
  })

  it('bildet jede Antwort des Lesepfads auf einen bekannten Grund ab', () => {
    for (const reason of ['missing', 'not-a-file', 'outside', 'too-large', 'failed', 'type'] as const) {
      expect(loadReason({ reason })).toBe(reason)
      expect(nativeMedia.reason[loadReason({ reason })]).toBeTruthy()
    }
    expect(Object.keys(english.reason).sort()).toEqual(Object.keys(nativeMedia.reason).sort())
  })

  it('unterscheidet Auszug, geprüftes Original und ungeprüftes Original', () => {
    expect(presence(read(media.pdfPage), false)).toBe('excerpt')
    expect(presence(read(media.transcript), false)).toBe('excerpt')
    expect(presence(read(media.image), false)).toBe('unchecked')
    expect(presence(read(media.image), true)).toBe('original')
    // Ein geladenes Standbild belegt nicht das Original der Aufnahme.
    expect(presence(read(media.video), true)).toBe('unchecked')
  })

  it('nennt Seite und Zeitabschnitt des Auszugs', () => {
    expect(excerptText(read(media.pdfPage), nativeMedia)).toBe('Seite 3 von 12')
    expect(excerptText(read(media.audio), nativeMedia)).toBe('0:42–1:10')
    expect(excerptText(read(media.transcript), nativeMedia)).toBe('ab 0:42')
    expect(excerptText(read(media.image), nativeMedia)).toBeUndefined()
  })

  it('hält Quelle und Version sichtbar, auch ohne Version', () => {
    expect(mediaMeta(read(media.pdfPage), false, nativeMedia)).toBe(
      'Quelle: pilotbericht.pdf · Version v2 · Auszug · Seite 3 von 12'
    )
    expect(mediaMeta(read(media.audio), false, nativeMedia)).toBe(
      'Quelle: interview-03.m4a · Version unbekannt · Auszug · 0:42–1:10'
    )
    expect(mediaMeta(read(media.image), true, nativeMedia)).toBe(
      'Quelle: import-vorschau.png · Version c41a7e2 · Original'
    )
  })

  it('formatiert Zeitmarken mit Minuten und ab einer Stunde mit Stunden', () => {
    expect(clock(0)).toBe('0:00')
    expect(clock(42_999)).toBe('0:42')
    expect(clock(3_725_000)).toBe('1:02:05')
  })

  it('übernimmt eine Zeitmarke mit Titel, Sprecher, Quelle und Version als Bezug', () => {
    const block = read(media.audio)
    expect(cueQuote(block, block.cues![0]!, nativeMedia)).toBe(
      'Interview · Import\n[0:42] Nutzerin: Wenn das mittlere Feld leer ist, steht der Preis am falschen Platz.\n' +
        'Quelle: interview-03.m4a · Version unbekannt'
    )
  })
})
