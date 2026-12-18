/**
 * Vertrag für die Zwischenablage des Terminals. Sie geht über den Hauptprozess:
 * Die Seite selbst bekommt kein Recht auf `navigator.clipboard`.
 */
import * as v from 'valibot'
import { none, request, schemaOf } from './define'
import { PREVIEW_IMAGE_BYTES } from '../explorer'
import { sniffImageType } from '../workflow/images'
import { bytes, terminalText } from './values'

/**
 * Was Strg+V im Terminal einfügt. Ein Bild liest Claude Code selbst
 * (Alt+V), Dateien kommen als Pfade, sonst gibt es einen Hinweis.
 */
export type ClipboardPaste =
  | { kind: 'text'; text: string }
  | { kind: 'image' }
  | { kind: 'files'; paths: string[] }
  | { kind: 'nothing' }

const clipboardPaste = schemaOf<ClipboardPaste>()(
  v.variant('kind', [
    v.object({ kind: v.literal('text'), text: v.string() }),
    v.object({ kind: v.literal('image') }),
    v.object({ kind: v.literal('files'), paths: v.array(v.string()) }),
    v.object({ kind: v.literal('nothing') })
  ])
)

export const clipboard = {
  writeImage: request('clipboard.write-image', {
    in: v.pipe(
      bytes,
      v.check((data) => data.byteLength <= PREVIEW_IMAGE_BYTES && sniffImageType(data) === 'image/png')
    ),
    out: v.object({ ok: v.boolean() }),
    reads: true
  }),
  readText: request('clipboard.read-text', { in: none, out: v.string(), reads: true }),
  readPaste: request('clipboard.read-paste', { in: none, out: clipboardPaste, reads: true }),
  /** `ok`: Es steht in der Zwischenablage. Ohne Fokus oder bei einem Fehler des Systems ist es `false`. */
  writeText: request('clipboard.write-text', { in: terminalText, out: v.object({ ok: v.boolean() }), reads: true })
}

/** Was der Adapter an der Zwischenablage liest, roh. */
interface PasteFacts {
  text: string
  /** Trägt ein Eintrag einen Bildtyp (`image/…`)? */
  hasImage: boolean
  /** Die Texte der `text/uri-list`-Einträge. */
  uriLists: readonly string[]
}

/** Nur `file:`-Adressen, je Zeile eine; `#` leitet nach RFC 2483 Kommentare ein. */
export function fileUrls(list: string): string[] {
  return list
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('file:'))
}

/**
 * Was Strg+V einfügt: Text vor Bild vor Dateien, sonst nichts. `toPath` macht
 * aus einer `file:`-Adresse einen Pfad (`undefined`: unbrauchbar, fällt weg).
 */
export function decidePaste(facts: PasteFacts, toPath: (url: string) => string | undefined): ClipboardPaste {
  if (facts.text) return { kind: 'text', text: facts.text }
  if (facts.hasImage) return { kind: 'image' }
  const paths = facts.uriLists.flatMap(fileUrls).flatMap((url) => toPath(url) ?? [])
  return paths.length ? { kind: 'files', paths } : { kind: 'nothing' }
}
