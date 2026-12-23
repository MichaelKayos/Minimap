import type { Messages } from '../../../shared/i18n'
import type { NativeBlock } from '../../../shared/sessions/native-blocks'
import { previewClassOf } from '../../../shared/explorer'

export type MediaBlock = Extract<NativeBlock, { type: 'media' }>
type MediaKind = MediaBlock['kind']
export type MediaCue = NonNullable<MediaBlock['cues']>[number]
type Words = Messages['nativeChat']['blocks']['media']

/** Was der geprüfte Lesepfad für Bilder (`preview.documentImage`) ablehnen kann. */
type LoadReason = 'missing' | 'not-a-file' | 'outside' | 'too-large' | 'failed' | 'type'

/** Warum ein Medium nicht im Verlauf erscheint: eine geschlossene Menge mit je einem Wort im Katalog. */
export type MediaReason = LoadReason | 'external' | 'no-source' | 'no-player' | 'no-viewer'

/** Die erlaubten Endungen der Quelle je Art; das Bild nimmt die Bildarten der Vorschau. */
const formats: Readonly<Record<Exclude<MediaKind, 'image'>, readonly string[]>> = {
  'pdf-page': ['pdf'],
  audio: ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'oga', 'opus', 'flac'],
  video: ['mp4', 'm4v', 'webm', 'mov', 'mkv', 'ogv'],
  transcript: ['vtt', 'srt', 'txt', 'md', 'json']
}

const slashed = (path: string) => path.replaceAll('\\', '/')
const isImage = (path: string) => previewClassOf(path).kind === 'image'

function fits(kind: MediaKind, path: string) {
  if (kind === 'image') return isImage(path)
  const extension = /\.([^./]+)$/.exec(path)?.[1]?.toLowerCase()
  return extension !== undefined && formats[kind].includes(extension)
}

/**
 * Was die App als Bild zeigen kann: beim Bild die Quelle selbst, sonst ein lokales Standbild. Eine
 * Webadresse wird nie geladen. Ohne Anzeige in der App bleibt ein Grund; das Transkript braucht keine.
 */
export function mediaStill(block: MediaBlock): { path: string } | { reason: MediaReason } | undefined {
  const { kind, source, preview } = block
  if (source.path !== undefined && !fits(kind, source.path)) return { reason: 'type' }
  if (preview !== undefined) return isImage(preview) ? { path: slashed(preview) } : { reason: 'type' }
  if (source.address !== undefined) return { reason: 'external' }
  if (kind === 'transcript') return undefined
  if (source.path === undefined) return { reason: 'no-source' }
  if (kind === 'image') return { path: slashed(source.path) }
  return { reason: kind === 'pdf-page' ? 'no-viewer' : 'no-player' }
}

/** Der Grund einer abgelehnten Antwort des Lesepfads, als Teil der geschlossenen Menge. */
export const loadReason = (reply: { reason: LoadReason }): MediaReason => reply.reason

/**
 * Ein Auszug nennt sich selbst. Als Original gilt der Block nur, wenn das Bild tatsächlich über den geprüften
 * Lesepfad geladen wurde; ein Standbild belegt nie das Original einer Aufnahme oder eines PDFs.
 */
export function presence(block: MediaBlock, loaded: boolean): 'excerpt' | 'original' | 'unchecked' {
  if (block.excerpt) return 'excerpt'
  return block.kind === 'image' && loaded ? 'original' : 'unchecked'
}

/** Eine Zeitmarke als m:ss, ab einer Stunde als h:mm:ss. */
export function clock(ms: number) {
  const total = Math.floor(ms / 1000)
  const [hours, minutes, seconds] = [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60]
  const pad = (value: number) => String(value).padStart(2, '0')
  return hours ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`
}

/** Seite oder Zeitabschnitt des Auszugs. */
export function excerptText(block: MediaBlock, words: Words): string | undefined {
  const excerpt = block.excerpt
  if (!excerpt) return undefined
  if (excerpt.page !== undefined) return words.page(excerpt.page, excerpt.pageCount)
  if (excerpt.startMs === undefined) return undefined
  const start = clock(excerpt.startMs)
  return excerpt.endMs === undefined ? words.from(start) : words.range(start, clock(excerpt.endMs))
}

const origin = (block: MediaBlock, words: Words) =>
  `${words.source}: ${block.source.label} · ${block.source.revision ? words.version(block.source.revision) : words.noVersion}`

/** Quelle, Version, Auszug oder Original in einer Zeile. */
export function mediaMeta(block: MediaBlock, loaded: boolean, words: Words) {
  const parts = [origin(block, words), words.presence[presence(block, loaded)], excerptText(block, words)]
  return parts.filter((part) => part !== undefined).join(' · ')
}

/** Eine Zeitmarke als Bezug für den Composer: Titel, Marke mit Sprecher und Text, Quelle und Version. */
export function cueQuote(block: MediaBlock, cue: MediaCue, words: Words) {
  const speaker = cue.speaker ? `${cue.speaker}: ` : ''
  return [block.title, `[${clock(cue.startMs)}] ${speaker}${cue.text}`, origin(block, words)].join('\n')
}
