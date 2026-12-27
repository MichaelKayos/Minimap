/**
 * Übergabe im Gespräch (native-agent-sessions/52): welche Ergebnisse und Belege aus dem Verlauf wählbar sind, wie
 * die gewählten in den Übergabetext kommen und wann eine geprüfte Vorschau nicht mehr gilt. Gewählt wird je Block
 * oder je Beleg einer Datenzeile; jeder Eintrag trägt Block-ID und Fassung, ein Beleg Quelle, Revision und Stelle.
 * Ein Quiz ist nie wählbar: Seine Antworten sind privat (chatverlauf.md, Rendervertrag), und aus einem
 * Interaktionsblock geht nur, was er selbst zeigt (Textalternative, ID, Fassung), nie eine Auswahl oder Antwort.
 */
import type { Messages } from '../../../shared/i18n'
import type { NativeBlock } from '../../../shared/sessions/native-blocks'
import type { NativeRow } from './native-timeline'
import { blockText } from './native-block-view'
import { assignment, assignmentWord, dataCellText, evidenceQuote } from './native-data-view'
import { excerptText, type MediaBlock } from './native-media-view'

/** Ein Datenblock des Verlaufs: der Datensatz mit Hülle (Block-ID, Fassung, Textalternative). */
type DataBlock = Extract<NativeBlock, { type: 'data' }>

type Words = { blocks: Messages['nativeChat']['blocks']; handoff: Messages['nativeHandoff'] }

type ScopeSource = {
  sourceId: string
  label: string
  revision?: string | undefined
  location?: string | undefined
  /** Die Zuordnung als Wort; fehlt bei einer Quelle ohne Zeilenbezug. */
  state?: string | undefined
}

export type ScopeItem = {
  /**
   * Die Zeile im Verlauf oder sie und die Datenzeile, getrennt durch einen Schrägstrich. Die Zeile im Verlauf bleibt
   * über Fassungen gleich und ist anders als die Block-ID auch über Läufe eindeutig.
   */
  key: string
  blockId: string
  version: number
  kind: NativeBlock['type']
  evidence: boolean
  label: string
  /** Was der Empfänger liest: der Inhalt des Blocks oder der Beleg der Zeile. */
  text: string
  sources: ScopeSource[]
}

/** Was eine geprüfte Vorschau festhält: die gewählten Einträge in der Fassung, die sie zeigt. */
type PinnedScope = readonly Pick<ScopeItem, 'key' | 'version'>[]

const LABEL = 80

function firstLine(text: string) {
  const line = text.split('\n').find((item) => item.trim()) ?? text
  const trimmed = line.replace(/^[#>\s-]+/, '').trim()
  return trimmed.length > LABEL ? trimmed.slice(0, LABEL - 1) + '…' : trimmed
}

function dataItems(id: string, block: DataBlock, words: Words, locale: string): ScopeItem[] {
  const base = { blockId: block.blockId, version: block.version, kind: block.type }
  const table: ScopeItem = {
    ...base,
    key: id,
    evidence: false,
    label: block.title,
    text: block.alt,
    sources: block.sources.map(({ sourceId, label, revision }) => ({ sourceId, label, revision }))
  }
  const rows = block.rows.flatMap((row): ScopeItem[] => {
    const evidence = row.evidence
    if (!evidence) return []
    const result = assignment(block, row)
    const name = dataCellText(row.cells[0] ?? null, locale) ?? words.blocks.data.missing
    const source: ScopeSource = {
      sourceId: evidence.sourceId,
      label: 'source' in result ? result.source.label : evidence.sourceId,
      revision: evidence.revision,
      location: evidence.location,
      state: assignmentWord(result, words.blocks.data)
    }
    return [
      {
        ...base,
        key: id + '/' + row.rowId,
        evidence: true,
        label: block.title + ' · ' + name,
        text: evidenceQuote(block, row, words.blocks.data, locale),
        sources: [source]
      }
    ]
  })
  return [table, ...rows]
}

/** Die Quelle eines Mediums: Beschriftung, Version und Ort mit Seite oder Zeitabschnitt des Auszugs. */
function mediaSource(block: MediaBlock, words: Words): ScopeSource {
  const { label, revision, path, address } = block.source
  const place = path ?? address
  const location = [place, excerptText(block, words.blocks.media)].filter(Boolean).join(' · ')
  return { sourceId: place ?? label, label, revision, ...(location && { location }) }
}

function blockItems(id: string, block: NativeBlock, words: Words, locale: string): ScopeItem[] {
  switch (block.type) {
    case 'data':
      return dataItems(id, block, words, locale)
    case 'unsupported':
      return []
    case 'interaction':
      if (block.kind === 'quiz') return []
      break
    case 'markdown':
    case 'code':
    case 'math':
    case 'diagram':
    case 'media':
      break
  }
  const text = blockText(block)
  const sources = block.type === 'media' ? [mediaSource(block, words)] : []
  const reference = block.type === 'interaction' ? [`${block.interactionId} · ${block.interactionVersion}`] : []
  return [
    {
      key: id,
      blockId: block.blockId,
      version: block.version,
      kind: block.type,
      evidence: false,
      label: firstLine(block.type === 'interaction' ? block.alt : text),
      text: [text, ...reference].join('\n'),
      sources
    }
  ]
}

/** Die wählbaren Einträge in der Reihenfolge des Verlaufs: nur fertige Blöcke des Agenten. */
export function scopeCandidates(rows: readonly NativeRow[], words: Words, locale: string): ScopeItem[] {
  return rows.flatMap((row) =>
    row.kind === 'block' && row.block.author === 'agent' && row.block.status === 'complete'
      ? blockItems(row.id, row.block, words, locale)
      : []
  )
}

const chosen = (items: readonly ScopeItem[], keys: readonly string[]) => items.filter((item) => keys.includes(item.key))

export function scopeSourceLine(source: ScopeSource, words: Words) {
  const data = words.blocks.data
  return [
    `${data.source}: ${source.label}`,
    source.revision ? `${data.revision} ${source.revision}` : undefined,
    source.location,
    source.state
  ]
    .filter((part) => part !== undefined)
    .join(' · ')
}

/** Der Kopf eines Eintrags: Art, Name, Block und Fassung. */
export function scopeHeading(item: ScopeItem, words: Words) {
  const { block, version } = words.handoff
  return `${words.blocks.kind[item.kind]} · ${item.label} · ${block} ${item.blockId} · ${version} ${item.version}`
}

/**
 * Der Teil des Übergabetexts aus den gewählten Einträgen, in der Reihenfolge des Verlaufs. Ein Beleg nennt seine
 * Quelle schon im Text; eine Datensicht hängt ihre Quellen an.
 */
export function scopeText(items: readonly ScopeItem[], keys: readonly string[], words: Words): string {
  return chosen(items, keys)
    .map((item) => {
      const sources = item.evidence ? [] : item.sources.map((source) => scopeSourceLine(source, words))
      return [scopeHeading(item, words), item.text, ...sources].join('\n')
    })
    .join('\n\n')
}

/** Hält die gewählten Einträge in ihrer Fassung für die Vorschau fest. */
export const pinScope = (items: readonly ScopeItem[], keys: readonly string[]): ScopeItem[] => chosen(items, keys)

/** Eine Vorschau gilt nicht mehr, sobald ein gewählter Eintrag fehlt oder eine andere Fassung hat. */
export function scopeChanged(pinned: PinnedScope, items: readonly ScopeItem[]): boolean {
  return pinned.some((entry) => items.find((item) => item.key === entry.key)?.version !== entry.version)
}

/**
 * Liest einen gespeicherten Übergabetext zurück: Jeder Eintrag, dessen Text unverändert darin steht, ist wieder
 * gewählt und verlässt den freien Text. Steht danach noch ein Eintrag des Verlaufs in anderer Fassung darin, meldet
 * `changed` das; dieser Teil bleibt sichtbar im freien Text.
 */
export function restoreScope(items: readonly ScopeItem[], stored: string, words: Words) {
  let text = stored
  const keys: string[] = []
  for (const item of items) {
    const chunk = scopeText(items, [item.key], words)
    if (!text.includes(chunk)) continue
    keys.push(item.key)
    text = text.replace(chunk, '')
  }
  const changed = items.some((item) => headingOf(item.blockId).test(text))
  return { text: text.trimEnd(), keys, changed }
}

const escaped = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/**
 * Der Kopf eines Eintrags an seiner Block-ID, ohne die Wörter der Sprache: „· Block <ID> · Fassung <n>“ wie
 * „· Block <ID> · Version <n>“. So bleibt ein in anderer Sprache gespeicherter Eintrag erkennbar.
 */
const headingOf = (blockId: string) => new RegExp(`· \\S+ ${escaped(blockId)} · \\S+ \\d+$`, 'm')
