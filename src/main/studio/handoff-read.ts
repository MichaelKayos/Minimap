/**
 * Findet und liest Auftragsdateien über ihre ID (design-studio/18, S8, Spike 07
 * §3.1 Punkt 7, §5): in den Ordnern aus `handoffRoots`, der erste mit der
 * Datei gilt (aktiver Worktree vor dem Hauptordner). Vorübergehende Gründe
 * (`missing`, `failed`, `read-only`, ein halber Text mitten im Speichern) sind
 * kein Befund: bis zu drei weitere Versuche über etwa 1 s, danach der zuletzt
 * gelesene Stand. Eine Datei mit unverändertem Stempel liest es nicht neu.
 */
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { HandoffBodyWords, HandoffView } from '../../shared/studio/handoff-result'
import { isStudioId } from '../../shared/studio/ids'
import type { EnvironmentFiles } from '../ports/environment-files'
import { readHandoffText } from './handoff-file'
import { STUDIO_FOLDER } from '../../shared/studio/folder'

export const HANDOFFS_FOLDER = childEntry(STUDIO_FOLDER, 'handoffs')

/** Der Dateiname eines Auftrags, wie die App ihn schreibt und der Wächter ihn zählt. */
export const HANDOFF_FILE = /^ho-[0-9a-hjkmnp-tv-z]{18}\.md$/

/** Weitere Versuche bei einem vorübergehenden Grund, und der Abstand dazwischen. */
const RETRIES = 3
const RETRY_MS = 330

interface HandoffReaderParts {
  files: EnvironmentFiles
  words(): readonly HandoffBodyWords[]
  /** Wartet zwischen zwei Versuchen; im Test sofort. */
  wait?: (ms: number) => Promise<void>
}

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

/** Was ein Versuch ergab: ein Stand, ein Befund, oder noch einmal lesen. */
type Attempt = HandoffView | 'again'

/** Die Stempel der Aufträge je Ordner; ein Ordner ohne `handoffs/` hat keine. */
type Listed = ReadonlyMap<AbsolutePath, ReadonlyMap<string, string | undefined>>

/** Ein Leser je Umgebung: Er merkt sich je Auftrag Ort, Stempel und Stand. */
export function createHandoffReader({ files, words, wait = sleep }: HandoffReaderParts) {
  let cache = new Map<string, { at: string; view: HandoffView }>()

  async function once(root: AbsolutePath, entry: EntryPath, id: string): Promise<Attempt> {
    const read = await files.readText(root, entry)
    if ('reason' in read) {
      if (read.reason === 'not-text' || read.reason === 'too-large')
        return { id, frozen: [], problem: 'invalid-format' }
      return 'again'
    }
    const parsed = readHandoffText(read.text, words())
    if ('reason' in parsed) return parsed.reason === 'conflicted' ? { id, frozen: [], problem: 'conflicted' } : 'again'
    // Die Datei heißt wie ihre ID: Sonst gehörte sie zu einem anderen Auftrag.
    if (parsed.id !== id) return { id, frozen: [], problem: 'invalid-fields' }
    return { id, frozen: parsed.body.frozen, result: parsed.body.result }
  }

  /** Ein Befund erst nach den weiteren Versuchen; ein gültiger Stand sofort. */
  async function settled(root: AbsolutePath, entry: EntryPath, id: string): Promise<Attempt> {
    let attempt = await once(root, entry, id)
    for (let count = 0; count < RETRIES && attempt === 'again'; count++) {
      await wait(RETRY_MS)
      attempt = await once(root, entry, id)
    }
    return attempt
  }

  async function list(roots: readonly AbsolutePath[]): Promise<Listed> {
    const listed = new Map<AbsolutePath, Map<string, string | undefined>>()
    for (const root of roots) {
      const found = await files.list(root, HANDOFFS_FOLDER, { stamps: true })
      if ('reason' in found) continue
      listed.set(
        root,
        new Map(
          found.filter(({ kind, name }) => kind === 'file' && HANDOFF_FILE.test(name)).map((f) => [f.name, f.stamp])
        )
      )
    }
    return listed
  }

  /** Der Stand eines Auftrags: im ersten Ordner, der die Datei hat; sonst `missing`. */
  async function viewOf(id: string, roots: readonly AbsolutePath[], listed: Listed): Promise<HandoffView> {
    const name = `${id}.md`
    const root = roots.find((one) => listed.get(one)?.has(name))
    const entry = isStudioId('ho', id) ? childEntry(HANDOFFS_FOLDER, name) : undefined
    if (!root || !entry) return { id, frozen: [], problem: 'missing' }
    const stamp = listed.get(root)?.get(name)
    const at = `${root}\n${stamp ?? ''}`
    const cached = cache.get(id)
    if (cached && stamp !== undefined && cached.at === at) return cached.view
    const attempt = await settled(root, entry, id)
    // Gerade nicht lesbar: der zuletzt gelesene Stand, bis es wieder geht.
    if (attempt === 'again') return cached?.view ?? { id, frozen: [], problem: 'invalid-format' }
    // Ohne Stempel (eben geschrieben) wird beim nächsten Mal neu gelesen, der Stand bleibt als Rückfall.
    cache.set(id, { at: stamp === undefined ? '' : at, view: attempt })
    return attempt
  }

  /** Liest die Aufträge `ids` in den Ordnern `roots`, in der Reihenfolge der IDs. */
  async function read(ids: readonly string[], roots: readonly AbsolutePath[]): Promise<HandoffView[]> {
    const listed = await list(roots)
    const views: HandoffView[] = []
    for (const id of ids) views.push(await viewOf(id, roots, listed))
    cache = new Map([...cache].filter(([id]) => ids.includes(id)))
    return views
  }

  return { read }
}
