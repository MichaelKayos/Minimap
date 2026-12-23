/**
 * Der Austausch einer Fassung mit dem Studio im Hauptprozess (agent-driven-interactions/20, Q46), nur auf Klick des
 * Nutzers. Welche Frage und welcher Prototyp zum Fenster gehören, prüft die Route.
 *
 * - `toStudio`: kopiert den eingefrorenen Stand einer gewählten Fassung nach `.minimap/studio/imports/<Prototyp>/`
 *   und legt den Prototyp mit Herkunft (Frage mit Titel, Fassung, Zeit) an. Nie über einen vorhandenen Ordner: Ist er belegt,
 *   gibt es eine neue ID. Der Prototyp bekommt keine Session; Dateifreigaben, Netzfreigaben und Live-Freigaben der
 *   Frage bleiben an der Frage, ihre Kopien in den App-Daten gehen nicht mit.
 * - `offer`: stellt den Stand eines Prototyps als neue Custom-Seite zur Entscheidung. Besitzerin ist die zugeordnete
 *   Session mit ihrer aktuellen Bindung, sonst `unauthorized`. Die Anlage geht durch die Veröffentlichungsprüfung
 *   (Ticket 12) und den Controller wie `create_interaction`; Prüftab-Freigaben des Studios gehen nicht mit, Rechte
 *   entstehen an der neuen Frage neu. Die Herkunft in der Datei zählt dafür nicht: Sie ist nur Anzeige.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { interactionIdSchema, type InteractionId } from '../../shared/interactions/ids'
import type { Content, Interaction } from '../../shared/interactions/interaction'
import { interactionRequestSchema } from '../../shared/interactions/mcp'
import {
  copyablePage,
  importPathOf,
  offerContentOf,
  STUDIO_IMPORTS_FOLDER,
  type OfferWords,
  type StudioExchangeReason
} from '../../shared/interactions/studio-exchange'
import type { StoredVersion } from '../../shared/interactions/versions'
import { studioId, STUDIO_ID_RANDOM_BYTES } from '../../shared/studio/ids'
import { MAX_PROTOTYPE_NAME, readPrototypeText, type Prototype } from '../../shared/studio/prototype-file'
import type { PrototypeSource } from '../../shared/studio/source'
import type { InteractionAnswer, InteractionCaller } from '../ports/interaction-controller'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { FrozenSnapshots } from '../ports/interaction-packages'
import type { SessionId } from '../../shared/brands'

/** So oft sucht die Kopie eine freie ID, wenn der Ordner schon belegt ist. */
const ID_ATTEMPTS = 4
/** So groß darf die Seite eines Prototyps als Inline-HTML höchstens sein (wie `html` einer Custom-Seite). */
const INLINE_BYTES = 256 * 1024

type Failed<R extends StudioExchangeReason = StudioExchangeReason> = Refused<R>
const fail = <R extends StudioExchangeReason>(reason: R): Failed<R> => ({ reason })

interface StudioExchangeParts {
  now(): number
  random(bytes: number): Uint8Array
  files: Pick<EnvironmentFiles, 'makeFolder' | 'createExclusive' | 'remove' | 'readText'>
  snapshots: FrozenSnapshots
  /** Die gemerkten Fassungen einer Frage (Ticket 17). */
  versions(id: InteractionId): readonly StoredVersion[]
  /** Die Session eines Prototyps aus den App-Daten (N14); nie aus der Datei. */
  sessionOf(environment: AbsolutePath, prototypeId: string): SessionId | undefined
  /** Die aktuelle Bindung der Session (`InteractionGateway.boundCaller`). */
  boundCaller(
    environment: AbsolutePath,
    session: SessionId
  ): { caller: InteractionCaller; root: AbsolutePath } | undefined
  /** `create_interaction` über Veröffentlichungsprüfung und Controller. */
  create(caller: InteractionCaller, request: v.InferOutput<typeof interactionRequestSchema>): Promise<InteractionAnswer>
  words(): OfferWords & { untitled: string }
  /** Schreibweg des Studios, aus der Montage gereicht (Schichtgrenze: interaction-frame kennt studio nicht). */
  studio: {
    createPrototype(
      files: StudioExchangeParts['files'],
      environment: AbsolutePath,
      prototype: Prototype
    ): Promise<{ ok: true } | Refused<string>>
    prototypeEntry(id: string): EntryPath | undefined
  }
}

/** Was eine Fassung ausmacht: die gezeigte aus der Frage, eine frühere aus dem Verlauf. */
function versionOf(parts: StudioExchangeParts, interaction: Interaction, version: number) {
  if (version === interaction.version) return interaction
  return parts.versions(interaction.id).find((stored) => stored.version === version)
}

/** Ein Ordner unter `imports/` mit neuer ID; ist er belegt, die nächste. */
async function freeFolder(
  parts: StudioExchangeParts,
  environment: AbsolutePath,
  at: number
): Promise<{ id: string; folder: EntryPath } | Failed<'failed'>> {
  for (let attempt = 0; attempt < ID_ATTEMPTS; attempt++) {
    const id = studioId('pr', at, parts.random(STUDIO_ID_RANDOM_BYTES))
    const folder = childEntry(ROOT_ENTRY, ...STUDIO_IMPORTS_FOLDER.split('/'), id)
    if (!folder) return fail('failed')
    const made = await parts.files.makeFolder(environment, folder, { parents: true })
    if (made === 'created') return { id, folder }
    if (made !== 'exists') return fail('failed')
  }
  return fail('failed')
}

/** Schreibt die Dateien des Stands; scheitert eine, geht der neue Ordner wieder weg. */
async function writeSnapshot(
  parts: StudioExchangeParts,
  environment: AbsolutePath,
  folder: EntryPath,
  files: ReadonlyMap<EntryPath, Uint8Array>
): Promise<boolean> {
  for (const [entry, data] of files) {
    const segments = entry.split('/')
    const target = childEntry(folder, ...segments)
    const parent = segments.length > 1 ? childEntry(folder, ...segments.slice(0, -1)) : undefined
    const made = parent ? await parts.files.makeFolder(environment, parent, { parents: true }) : 'exists'
    const written =
      target && typeof made === 'string' ? await parts.files.createExclusive(environment, target, data) : undefined
    if (!written || 'reason' in written) {
      await parts.files.remove(environment, folder, { recursive: true })
      return false
    }
  }
  return true
}

/** Die gewählte Fassung mit ihrem eingefrorenen Stand und dessen Einstieg, sonst warum nicht. */
async function snapshotOf(parts: StudioExchangeParts, interaction: Interaction, version: number) {
  const chosen = versionOf(parts, interaction, version)
  if (!chosen) return fail('gone')
  const page = copyablePage(chosen.content)
  if ('reason' in page) return page
  const files = await parts.snapshots.files(interaction.id, version)
  if ('reason' in files) return files
  const entry = page.html === undefined ? page.entry : 'index.html'
  return [...files.keys()].includes(entry as EntryPath) ? { chosen, files, entry } : fail('missing')
}

/** Legt die Frage zur Entscheidung im Namen der Session an; ihre ID oder der Grund. */
async function createOffer(
  parts: StudioExchangeParts,
  caller: InteractionCaller,
  input: { requestKey: string; content: Content; title: string }
): Promise<{ interactionId: InteractionId } | Failed> {
  const request = v.safeParse(interactionRequestSchema, {
    tool: 'create_interaction',
    input: { ...input, level: 'custom', mode: 'non-blocking' }
  })
  if (!request.success) return fail('failed')
  const answer = await parts.create(caller, request.output)
  if ('reason' in answer) return fail(reasonOf(answer.reason))
  const created = v.safeParse(v.object({ interactionId: interactionIdSchema }), answer.value)
  return created.success ? { interactionId: created.output.interactionId } : fail('failed')
}

/** Was ein neuer Prototyp unter `imports/` mitbringt: Titel der Fassung, Dateien und die Quelle zur neuen ID. */
interface NewSnapshot {
  title: string | undefined
  files: ReadonlyMap<EntryPath, Uint8Array>
  sourceOf(id: string): PrototypeSource | null
}

/**
 * Schreibt die Dateien in einen neuen Ordner unter `imports/` und legt den Prototyp mit Herkunft (Frage, Fassung,
 * Zeit) an. Nie über einen vorhandenen Ordner; scheitert etwas, geht der neue Ordner wieder weg.
 */
async function storePrototype(
  parts: StudioExchangeParts,
  environment: AbsolutePath,
  origin: { interactionId: InteractionId; title?: string | undefined; version: number },
  snapshot: NewSnapshot
): Promise<{ prototype: Prototype; folder: EntryPath } | Failed> {
  const at = parts.now()
  const place = await freeFolder(parts, environment, at)
  if ('reason' in place) return place
  if (!(await writeSnapshot(parts, environment, place.folder, snapshot.files))) return fail('failed')
  const copiedAt = new Date(at).toISOString()
  const prototype: Prototype = {
    id: place.id,
    name: (snapshot.title ?? parts.words().untitled).slice(0, MAX_PROTOTYPE_NAME),
    createdAt: copiedAt,
    source: snapshot.sourceOf(place.id),
    origin: { ...origin, copiedAt }
  }
  const created = await parts.studio.createPrototype(parts.files, environment, prototype)
  if ('reason' in created) {
    await parts.files.remove(environment, place.folder, { recursive: true })
    return fail('failed')
  }
  return { prototype, folder: place.folder }
}

export function createStudioExchange(parts: StudioExchangeParts) {
  /** Kopiert die Fassung `version` einer Frage als neuen Prototyp ins Studio des Fensters. */
  async function toStudio(
    environment: AbsolutePath,
    interaction: Interaction,
    version: number
  ): Promise<{ prototypeId: string; source: PrototypeSource } | Failed> {
    const snapshot = await snapshotOf(parts, interaction, version)
    if ('reason' in snapshot) return snapshot
    const { chosen, files, entry } = snapshot
    const source = (id: string): PrototypeSource => ({ kind: 'file', path: importPathOf(id, entry) })
    const stored = await storePrototype(
      parts,
      environment,
      { interactionId: interaction.id, title: chosen.title, version },
      { title: chosen.title, files, sourceOf: source }
    )
    return 'reason' in stored ? stored : { prototypeId: stored.prototype.id, source: source(stored.prototype.id) }
  }

  /**
   * Legt einen Prototyp ohne Quelle an, dessen Ordner unter `imports/` nur die Dateien `files` der App enthält
   * (Ticket 48: der DESIGN.md-Entwurf einer Stilauswahl), mit Herkunft wie bei `toStudio`.
   */
  async function filesToStudio(
    environment: AbsolutePath,
    interaction: Interaction,
    version: number,
    files: ReadonlyMap<EntryPath, Uint8Array>
  ): Promise<{ prototypeId: string; folder: EntryPath } | Failed> {
    const chosen = versionOf(parts, interaction, version)
    if (!chosen) return fail('gone')
    const stored = await storePrototype(
      parts,
      environment,
      { interactionId: interaction.id, title: chosen.title, version },
      { title: chosen.title, files, sourceOf: () => null }
    )
    return 'reason' in stored ? stored : { prototypeId: stored.prototype.id, folder: stored.folder }
  }

  /** Der gültige Prototyp mit Dateiquelle, sonst warum nicht. */
  async function prototypeOf(environment: AbsolutePath, id: string): Promise<Prototype | Failed> {
    const entry = parts.studio.prototypeEntry(id)
    if (!entry) return fail('gone')
    const read = await parts.files.readText(environment, entry)
    if ('reason' in read) return fail(read.reason === 'missing' ? 'gone' : 'failed')
    const parsed = readPrototypeText(read.text)
    if ('reason' in parsed) return fail('failed')
    return parsed.kind === 'ok' ? parsed.prototype : fail('unsupported')
  }

  /** Der Inhalt zur Entscheidung: der Paketordner der Datei oder, wo der nicht geht, ihr HTML. */
  async function contentOf(workdir: AbsolutePath, path: string) {
    const segments = path.split('/')
    const snapshot = { folder: segments.slice(0, -1).join('/'), entry: segments.at(-1) ?? '' }
    const words = parts.words()
    const packaged = offerContentOf(snapshot, undefined, words)
    if (packaged) return { content: packaged }
    const entry = childEntry(ROOT_ENTRY, ...segments)
    const read = entry && (await parts.files.readText(workdir, entry, { maxBytes: INLINE_BYTES }))
    if (!read || 'reason' in read) return fail(read?.reason === 'too-large' ? 'too-large' : 'missing')
    const inline = offerContentOf(snapshot, read.text, words)
    return inline ? { content: inline } : fail('too-large')
  }

  /** Stellt den Stand des Prototyps `prototypeId` als neue Frage seiner Session zur Entscheidung. */
  async function offer(
    environment: AbsolutePath,
    prototypeId: string,
    requestKey: string
  ): Promise<{ interactionId: InteractionId } | Failed> {
    const prototype = await prototypeOf(environment, prototypeId)
    if ('reason' in prototype) return prototype
    if (prototype.source?.kind !== 'file') return fail('unsupported')
    const session = parts.sessionOf(environment, prototypeId)
    const bound = session && parts.boundCaller(environment, session)
    if (!bound) return fail('unauthorized')
    const { caller, root } = bound
    // Die Quelle gilt im Arbeitsordner der Session (S12), wie in der Vorschau des Studios.
    const read = await contentOf(root, prototype.source.path)
    if ('reason' in read) return read
    return createOffer(parts, caller, { requestKey, content: read.content, title: prototype.name })
  }

  return { toStudio, offer, filesToStudio }
}

/** Die Gründe des Controllers, die der Austausch eigens nennt; alle übrigen sind `failed`. */
const EXCHANGE_REASON_OF: Readonly<Record<string, StudioExchangeReason>> = {
  check_failed: 'check_failed',
  unauthorized: 'unauthorized',
  unsupported: 'unsupported',
  limit_exceeded: 'too-large'
}

/** Ein Grund des Controllers als Grund des Austauschs. */
function reasonOf(reason: string): StudioExchangeReason {
  return Object.hasOwn(EXCHANGE_REASON_OF, reason) ? EXCHANGE_REASON_OF[reason]! : 'failed'
}

export type StudioExchange = ReturnType<typeof createStudioExchange>
