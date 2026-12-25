import { randomUUID } from 'node:crypto'
import { safeParse } from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { storedDraft, type DraftRead, type DraftWrite, type DraftWritten } from '../../../shared/markdown-draft'
import { APP_FILES, type AppData } from '../../ports/app-data'

const unavailable = { reason: 'unavailable' } as const

/** Nur die Hauptseite kennt den absoluten Ordner. Pfade sind Schlüssel, keine Dateiziele. */
function documentKey(root: AbsolutePath, path: string): string {
  return JSON.stringify([root, path])
}

export function readMarkdownDraft(data: AppData, root: AbsolutePath, path: string): DraftRead {
  const read = data.read(APP_FILES.markdownDrafts)
  if (!read.ok) return unavailable
  const raw = read.value?.[documentKey(root, path)]
  if (raw === undefined) return { draft: null }
  const parsed = safeParse(storedDraft, raw)
  return parsed.success ? { draft: parsed.output } : unavailable
}

/** Prüfen und Schreiben laufen synchron im Hauptprozess. Eine alte Ansicht darf den jüngeren Stand weder ersetzen noch löschen. */
export function writeMarkdownDraft(data: AppData, root: AbsolutePath, change: DraftWrite): DraftWritten {
  const current = readMarkdownDraft(data, root, change.path)
  if ('reason' in current) return current
  if ((current.draft?.revision ?? null) !== change.expected) return { reason: 'changed' }
  const record = change.draft && { ...change.draft, revision: randomUUID() }
  const written = data.setKey(APP_FILES.markdownDrafts, documentKey(root, change.path), record ?? undefined)
  return written.ok ? { revision: record?.revision ?? null } : unavailable
}
