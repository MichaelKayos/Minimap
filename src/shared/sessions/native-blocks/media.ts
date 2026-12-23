import * as v from 'valibot'
import { identifier, sequence, subject } from '../native-values'
import { blockText, defineBlock } from './envelope'

/**
 * Ein Eintrag der Umgebung, relativ zu ihr. Ob er wirklich drin liegt und lesbar ist, prüft erst der
 * Datei-Port beim Laden; hier fallen nur absolute Pfade und Schritte nach oben weg.
 */
const entryPath = v.pipe(
  subject,
  v.check((path) => !/^(?:[A-Za-z]:|[\\/])/.test(path) && !path.split(/[\\/]/).includes('..'))
)

/**
 * Die Quelle: eine Beschriftung, ihre Version und höchstens ein Ort. Ein lokaler Pfad wird nur über den
 * geprüften Lesepfad geladen, eine Webadresse nie; sie bleibt Text.
 */
const source = v.strictObject({
  label: blockText(500),
  revision: v.optional(identifier),
  path: v.optional(entryPath),
  address: v.optional(v.pipe(v.string(), v.maxLength(4096), v.regex(/^https?:\/\/\S+$/)))
})

/** Ein Auszug statt des Originals: eine Seite oder ein Zeitabschnitt. Ohne Auszug gilt der Block als Original. */
const excerpt = v.strictObject({
  page: v.optional(v.pipe(sequence, v.minValue(1))),
  pageCount: v.optional(v.pipe(sequence, v.minValue(1))),
  startMs: v.optional(sequence),
  endMs: v.optional(sequence)
})

/** Eine Zeitmarke einer Aufnahme oder eines Transkripts, in ganzen Millisekunden. */
const cue = v.strictObject({
  startMs: sequence,
  endMs: v.optional(sequence),
  speaker: v.optional(blockText(200)),
  text: blockText(4000)
})

/**
 * Ein Medium im Verlauf: Bild, PDF-Seite, Audio, Video oder Transkript, mit Quelle, Version, Auszug,
 * Standbild und Zeitmarken. Die Textalternative ist `alt` der Hülle. Was mehrere Felder betrifft, prüft
 * `mediaFits` (eingehängt in `index.ts`).
 */
export const mediaBlock = defineBlock('media', {
  title: blockText(300),
  kind: v.picklist(['image', 'pdf-page', 'audio', 'video', 'transcript']),
  source,
  excerpt: v.optional(excerpt),
  /** Ein lokales Standbild, etwa eine gezeichnete PDF-Seite oder ein Bild aus dem Video. */
  preview: v.optional(entryPath),
  cues: v.optional(v.pipe(v.array(cue), v.maxLength(2000)))
})

type MediaShape = Pick<v.InferOutput<typeof mediaBlock>, 'kind' | 'source' | 'excerpt' | 'preview' | 'cues'>

const timed = (kind: MediaShape['kind']) => kind === 'audio' || kind === 'video' || kind === 'transcript'
const ordered = (start: number, end: number | undefined) => end === undefined || end >= start

function excerptFits(
  kind: MediaShape['kind'],
  { page, pageCount, startMs, endMs }: NonNullable<MediaShape['excerpt']>
) {
  // Ein Auszug nennt seine Seite oder seinen Zeitabschnitt.
  if (page === undefined && startMs === undefined) return false
  if ((page !== undefined || pageCount !== undefined) && kind !== 'pdf-page') return false
  if ((startMs !== undefined || endMs !== undefined) && !timed(kind)) return false
  // Die Seite liegt im Dokument, das Ende nach dem Beginn.
  return ordered(page ?? 0, page === undefined ? undefined : pageCount) && ordered(startMs ?? 0, endMs)
}

/**
 * Höchstens ein Ort der Quelle; Seiten nur bei der PDF-Seite (dort Pflicht), Zeitmarken nur bei Aufnahmen
 * und Transkripten (beim Transkript Pflicht), aufsteigend und mit Ende nach Beginn; kein Standbild beim Bild selbst.
 */
export function mediaFits({ kind, source, excerpt, preview, cues }: MediaShape) {
  if (source.path !== undefined && source.address !== undefined) return false
  if (excerpt && !excerptFits(kind, excerpt)) return false
  if (kind === 'pdf-page' && excerpt?.page === undefined) return false
  if (kind === 'image' && preview !== undefined) return false
  if (cues === undefined) return kind !== 'transcript'
  if (!timed(kind) || (kind === 'transcript' && cues.length === 0)) return false
  return cues.every(
    (item, index) => ordered(item.startMs, item.endMs) && item.startMs >= (cues[index - 1]?.startMs ?? 0)
  )
}
