/**
 * Ein Prototyp und sein Designsystem im Hauptprozess (design-systems/09, D11,
 * D17, D28, D30): „Wählen …“, „Ignorieren“, „Rückgängig“, was ein
 * „Übernehmen“-Auftrag übernimmt, und der Hash, wenn sein Ergebnis zurückkommt.
 * Nur hier wird `guidance_hash` geschrieben, immer gegen den gelesenen Stand
 * der Datei (`expect`). Verknüpfen und Wechseln setzen ihn nie (D28).
 */
import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { isDesignSystemRecord } from '../../shared/studio/design-system-link'
import type { HandoffApply, HandoffRecord } from '../../shared/studio/handoff'
import type { StudioWriteReason } from '../../shared/studio/model'
import { readPrototypeText, type DesignSystemLink, type Prototype } from '../../shared/studio/prototype-file'
import type { EnvironmentFiles } from '../ports/environment-files'
import { readDesignSystem } from './design-systems-read'
import { prototypeEntry } from './read'
import { changePrototype } from './write'

type LinkWrite = { ok: true; version: string } | Refused<StudioWriteReason>

/** Der Prototyp im Ordner des Fensters mit dem Stand seiner Datei; kein Designsystem selbst. */
async function prototypeAt(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string
): Promise<{ prototype: Prototype; version: string } | undefined> {
  const entry = prototypeEntry(id)
  const read = entry ? await files.readText(environment, entry) : undefined
  if (!read || 'reason' in read) return undefined
  const parsed = readPrototypeText(read.text)
  if ('reason' in parsed || parsed.kind !== 'ok' || isDesignSystemRecord(parsed.prototype)) return undefined
  return { prototype: parsed.prototype, version: read.version }
}

/** Schreibt die Verknüpfung gegen `version`; die Datei eines Designsystems nie. */
async function writeLink(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string,
  version: string,
  link: DesignSystemLink | null
): Promise<LinkWrite> {
  const now = await prototypeAt(files, environment, id)
  if (!now) return { reason: 'gone' }
  if (now.version !== version) return { reason: 'changed' }
  return changePrototype(files, environment, id, version, { designSystem: link })
}

/**
 * „Wählen …“ (D11, D28): verknüpft oder wechselt ohne Hash, damit der
 * Prototyp „Designsystem geändert“ zeigt; `null` löst die Verknüpfung. Den
 * Token-Block ersetzt danach `tokenBlocks.syncPrototype`; ein gelöster
 * Prototyp behält seinen Block (Minimap löscht keinen Inhalt).
 */
export async function chooseDesignSystem(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string,
  version: string,
  designSystem: string | null
): Promise<LinkWrite> {
  if (designSystem !== null && !(await readDesignSystem(files, environment, designSystem))) return { reason: 'gone' }
  const link = designSystem === null ? null : { id: designSystem, guidanceHash: null }
  return writeLink(files, environment, id, version, link)
}

/** „Ignorieren“ (D17): der aktuelle Hash des Designsystems, ohne Auftrag. Ohne Hash (Tokens ungültig) `gone`. */
export async function ignoreDesignSystemChange(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string,
  version: string,
  designSystem: string
): Promise<LinkWrite> {
  const hash = (await readDesignSystem(files, environment, designSystem))?.guidanceHash
  if (hash === undefined) return { reason: 'gone' }
  return restoreGuidanceHash(files, environment, id, version, designSystem, hash)
}

/** „Rückgängig“ (D30) und „Ignorieren“: setzt genau diesen Hash, nur solange `designSystem` verknüpft ist. */
export async function restoreGuidanceHash(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string,
  version: string,
  designSystem: string,
  guidanceHash: string | null
): Promise<LinkWrite> {
  const now = await prototypeAt(files, environment, id)
  if (!now) return { reason: 'gone' }
  if (now.version !== version || now.prototype.designSystem?.id !== designSystem) return { reason: 'changed' }
  return changePrototype(files, environment, id, version, { designSystem: { id: designSystem, guidanceHash } })
}

/**
 * Was ein „Übernehmen“ für den Prototyp übernimmt (D17): sein Designsystem
 * und dessen aktueller Hash. `gone`: nicht verknüpft, oder das Designsystem
 * hat gerade keinen Hash (Tokens ungültig, D20).
 */
export async function applyFor(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string
): Promise<Omit<HandoffApply, 'applied'> | Refused<'gone'>> {
  const link = (await prototypeAt(files, environment, id))?.prototype.designSystem
  const hash = link ? (await readDesignSystem(files, environment, link.id))?.guidanceHash : undefined
  return link && hash !== undefined ? { designSystem: link.id, guidanceHash: hash } : { reason: 'gone' }
}

/**
 * Setzt den Hash, für den der Auftrag ging (D17, D28), nicht den aktuellen.
 * `true`: erledigt (gesetzt, schon so, gelöst, gewechselt oder die Datei ist
 * fort); `false`: die Datei änderte sich zwischen Lesen und Schreiben, beim
 * nächsten Lesen noch einmal.
 */
export async function setAppliedHash(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  record: Pick<HandoffRecord, 'prototype' | 'apply'>
): Promise<boolean> {
  const apply = record.apply
  const now = apply && (await prototypeAt(files, environment, record.prototype))
  const link = now ? now.prototype.designSystem : undefined
  if (!apply || !now || link?.id !== apply.designSystem || link.guidanceHash === apply.guidanceHash) return true
  const written = await restoreGuidanceHash(
    files,
    environment,
    record.prototype,
    now.version,
    apply.designSystem,
    apply.guidanceHash
  )
  return 'ok' in written || written.reason !== 'changed'
}
