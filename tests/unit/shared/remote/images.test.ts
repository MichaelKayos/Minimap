/** Bilder vom Handy im Vertrag (remote-control/51): was der Rechner annimmt, und wie sie im Auftrag heißen. */
import * as v from 'valibot'
import { expect, it } from 'vitest'
import {
  attachmentsOf,
  FILE_CHARS,
  IMAGE_CHARS,
  MAX_IMAGES,
  remoteFiles,
  remoteImages
} from '@src/shared/remote/images'

const png = 'data:image/png;base64,iVBORw0KGgo='

it.each([
  ['ein Bild', [png], true],
  ['so viele wie erlaubt', Array(MAX_IMAGES).fill(png), true],
  ['eines zu viel', Array(MAX_IMAGES + 1).fill(png), false],
  ['eine leere Liste', [], false],
  ['eine Adresse', ['https://example.org/a.png'], false],
  ['ein anderer Inhalt', ['data:image/svg+xml;base64,PHN2Zz4='], false],
  ['etwas hinter den Bilddaten', [png + '\n"onerror='], false],
  ['ein zu großes', ['data:image/png;base64,' + 'A'.repeat(IMAGE_CHARS)], false]
])('%s', (_name, images, valid) => expect(v.is(remoteImages, images)).toBe(valid))

it('hängt sie mit einem Namen je Stelle an', () => {
  const jpeg = 'data:image/jpeg;base64,/9j/'
  const files = [{ name: 'notiz.md', text: '# Notiz' }]
  expect(attachmentsOf({ images: [png, jpeg], files })).toEqual({
    attachments: [{ name: 'bild-1.png', text: png }, { name: 'bild-2.jpeg', text: jpeg }, ...files],
    references: [
      { kind: 'attachment', name: 'bild-1.png' },
      { kind: 'attachment', name: 'bild-2.jpeg' },
      { kind: 'attachment', name: 'notiz.md' }
    ]
  })
  expect(attachmentsOf({})).toEqual({ references: [] })
})

// remote-control/52
it.each([
  ['eine Textdatei', [{ name: 'notiz.md', text: '# Notiz' }], true],
  ['zweimal derselbe Name', Array(2).fill({ name: 'notiz.md', text: 'a' }), false],
  ['ein Bild als Text', [{ name: 'bild.png', text: 'a' }], false],
  ['ein Dokument, das erst umzuwandeln wäre', [{ name: 'plan.docx', text: 'a' }], false],
  ['ein Pfad statt eines Namens', [{ name: '../geheim.md', text: 'a' }], false],
  ['kein Text', [{ name: 'a.txt', text: 'a\0b' }], false],
  ['eine zu große', [{ name: 'a.txt', text: 'a'.repeat(FILE_CHARS + 1) }], false]
])('Datei: %s', (_name, files, valid) => expect(v.is(remoteFiles, files)).toBe(valid))
