import { createHash, randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import {
  changeEvidence,
  evidenceState,
  samePoint,
  type EvidenceReply,
  type EvidenceChange,
  type PointAsset,
  type PointEvidence
} from '../../shared/workflow/point-evidence'
import { ticketLocation } from '../../shared/workflow/markdown'
import { MAX_TICKET_IMAGES, ticketImageExtensions } from '../../shared/workflow/model'
import { sniffImageType, imageTypeOfPath, TICKET_ASSETS } from '../../shared/workflow/images'
import { relativePath } from '../../shared/workflow/paths'
import { ticketTarget } from '../../shared/workflow/write-plan'
import { asObject } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { BoardState } from './board'
import { copyOfTicket } from './worktree-board'

const failed = { reason: 'failed' } as const
const invalid = { reason: 'invalid' } as const
const missing = { reason: 'missing' } as const
const changed = { reason: 'changed' } as const
const file = APP_FILES.pointEvidence
interface Folder {
  base: AbsolutePath
  dir: EntryPath
  number: string
}

function decode(value: unknown): EvidenceReply {
  if (value === undefined) return { entries: [] }
  const reply = v.safeParse(evidenceState, value)
  return reply.success ? reply.output : invalid
}

/** Kein Verweis in einem Teil des Pfads, auch nicht auf einen anderen Ordner im Projekt. */
async function plainFolder(files: EnvironmentFiles, base: AbsolutePath, folder: EntryPath) {
  const parts = folder.split('/')
  for (let i = 1; i <= parts.length; i++) {
    const entry = relativePath(parts.slice(0, i).join('/'))
    if (!entry || (await files.kind(base, entry, { follow: false })) !== 'folder') return false
  }
  return true
}

async function storeAsset(
  files: EnvironmentFiles,
  folder: Folder,
  add: Extract<EvidenceChange['change'], { kind: 'add' }>
) {
  const { base, dir, number } = folder
  const { name, data } = add
  const mime = sniffImageType(data) ?? null
  if (imageTypeOfPath(name) && !mime) return invalid
  const ext = mime ? ticketImageExtensions[mime] : 'bin'
  const id = randomUUID()
  const leaf = number + '-proof-' + id + '-1.' + ext
  const target = childEntry(dir, leaf)
  if (!target || typeof (await files.makeFolder(base, dir)) === 'object') return failed
  const allowed = () => plainFolder(files, base, dir)
  if (!(await allowed())) return invalid
  const write = await files.createExclusive(base, target, data, allowed)
  if ('reason' in write) return failed
  return { id, name, mime, src: TICKET_ASSETS + '/' + leaf, hash: write.version, size: data.byteLength }
}

function patch(entries: PointEvidence[], input: EvidenceChange, asset?: PointAsset): EvidenceReply {
  const { pointId, revision, anchorKey, target, change } = input
  const other = entries.filter((item) => !samePoint(item, input) || item.target !== target)
  const previous = entries.find((item) => samePoint(item, input) && item.target === target)
  const item = { pointId, revision, anchorKey, target, text: previous?.text ?? '', files: previous?.files ?? [] }
  if (change.kind === 'text') item.text = change.text
  if (change.kind === 'remove') item.files = item.files.filter((f) => f.id !== change.id)
  if (asset) item.files.push(asset)
  if (item.text.trim() || item.files.length) other.push(item)
  if (
    asset?.mime &&
    other
      .filter((entry) => samePoint(entry, input))
      .flatMap((entry) => entry.files)
      .filter((f) => f.mime).length > MAX_TICKET_IMAGES
  )
    return { reason: 'count' }
  return { entries: other }
}

export function createPointEvidence(
  data: AppData,
  files: EnvironmentFiles,
  state: Pick<BoardState, 'worktreesOf'>,
  environment: AbsolutePath,
  root: string
) {
  const key = (path: string) => JSON.stringify([environment, path])
  function read(path: string): EvidenceReply {
    if (ticketTarget(root, path) !== path) return invalid
    const stored = data.readChecked(file)
    return stored.ok ? decode(stored.value?.[key(path)]) : failed
  }
  async function folder(path: string): Promise<Folder | undefined> {
    const entry = ticketTarget(root, path)
    const location = ticketLocation(path)
    if (!entry || !location || entry !== path) return
    const base = (await copyOfTicket(state, files, environment, entry)) ?? environment
    const issues = relativePath(path.slice(0, path.lastIndexOf('/')))
    if (
      !issues ||
      !(await plainFolder(files, base, issues)) ||
      (await files.kind(base, entry, { follow: false })) !== 'file'
    )
      return
    return { base, number: location.number, dir: childEntry(issues, 'assets') }
  }

  function update(input: EvidenceChange, asset?: PointAsset): EvidenceReply {
    const id = key(input.path)
    let result: EvidenceReply = failed
    data.update(file, (current) => {
      const stored = asObject(current)
      const before = decode(stored[id])
      result = 'reason' in before ? before : patch(before.entries, input, asset)
      if ('reason' in result) return
      return { ...stored, [id]: result }
    })
    return result
  }

  async function change(input: EvidenceChange): Promise<EvidenceReply> {
    try {
      if (!v.is(changeEvidence, input)) return invalid
      const found = await folder(input.path)
      if (!found) return invalid
      const before = read(input.path)
      if ('reason' in before) return before
      if (input.change.kind !== 'add') return update(input)
      if (
        sniffImageType(input.change.data) &&
        before.entries
          .filter((item) => samePoint(item, input))
          .flatMap((item) => item.files)
          .filter((asset) => asset.mime).length >= MAX_TICKET_IMAGES
      )
        return { reason: 'count' }
      const asset = await storeAsset(files, found, input.change)
      return 'reason' in asset ? asset : update(input, asset)
    } catch {
      return failed
    }
  }

  async function asset(path: string, id: string) {
    const reply = read(path)
    if ('reason' in reply) return reply
    const item = reply.entries.flatMap((entry) => entry.files).find((row) => row.id === id)
    if (!item) return missing
    const found = await folder(path)
    if (!found || !(await plainFolder(files, found.base, found.dir))) return invalid
    const entry = childEntry(found.dir, item.src.slice(TICKET_ASSETS.length + 1))
    if (!entry || (await files.kind(found.base, entry, { follow: false })) !== 'file') return invalid
    const value = await files.readBytes(found.base, entry, item.size)
    if ('reason' in value || createHash('sha256').update(value.data).digest('hex') !== item.hash) return changed
    if ((sniffImageType(value.data) ?? null) !== item.mime) return invalid
    return { data: new Uint8Array(value.data) }
  }
  return { read, change, asset }
}
