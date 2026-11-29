/**
 * Hält die offene Vorschau aktuell. Die App sieht regelmäßig nach dieser einen
 * Datei. Anders als ein Wächter merkt sie so auch, wenn die Datei ersetzt wird,
 * ihr Ordner verschwindet und wiederkommt oder ein Verweis woanders hinzeigt.
 */
import { realpath, stat } from 'node:fs/promises'
import type { WebContents } from 'electron'
import { channels } from '../../shared/channels'
import type { FilePreview, PreviewUpdate } from '../../shared/explorer'
import { resolveEntry } from './entries'
import { readPreview } from './preview'

/** So oft sieht die App nach der Datei. */
const CHECK_MS = 500

/** Ändert sich, sobald sich ändert, was die Vorschau zeigt. */
async function stateOf(environmentPath: string, entry: string): Promise<string> {
  const found = await resolveEntry(environmentPath, entry)
  if (!found) return 'fehlt'
  if (!found.target) {
    // Nach außen oder ins Leere: Die Vorschau nennt verschiedene Gründe.
    const outside = await realpath(found.path).catch(() => undefined)
    return outside === undefined ? 'ohne Ziel' : 'nach außen'
  }
  try {
    const { dev, ino, mode, size, mtimeNs, ctimeNs } = await stat(found.target, { bigint: true })
    return [found.target, dev, ino, mode, size, mtimeNs, ctimeNs].join(':')
  } catch {
    return 'fehlt'
  }
}

/**
 * Meldet den Inhalt und danach jede Änderung. Gibt eine Funktion zum Beenden
 * zurück.
 */
export function watchPreview(
  environmentPath: string,
  entry: string,
  show: (preview: FilePreview) => void,
  checkMs = CHECK_MS
): () => void {
  let closed = false
  let timer: NodeJS.Timeout | undefined
  let shown: string | undefined

  async function check(): Promise<void> {
    try {
      // Vor dem Lesen: Was sich währenddessen ändert, fällt beim nächsten Mal auf.
      const state = await stateOf(environmentPath, entry)
      if (!closed && state !== shown) {
        const preview = await readPreview(environmentPath, entry)
        if (closed) return
        shown = state
        show(preview)
      }
    } catch (error) {
      console.error(`Vorschau von ${entry}:`, error)
    }
    // Erst danach: So überholt kein Lesen das nächste.
    if (!closed) timer = setTimeout(() => void check(), checkMs)
  }
  void check()

  return () => {
    closed = true
    clearTimeout(timer)
  }
}

const closeByContents = new Map<WebContents, () => void>()

export function closePreviewOf(contents: WebContents): void {
  closeByContents.get(contents)?.()
  closeByContents.delete(contents)
}

/**
 * Ab jetzt zeigt das Fenster die Vorschau dieser Datei, ohne `entry` keine. Ihr
 * Inhalt kommt sofort, danach bei jeder Änderung.
 */
export function showPreview(
  environmentPath: string,
  entry: string | undefined,
  contents: WebContents
): void {
  closePreviewOf(contents)
  if (entry === undefined) return
  closeByContents.set(
    contents,
    watchPreview(environmentPath, entry, (preview) => {
      const update: PreviewUpdate = { path: entry, preview }
      contents.send(channels.previewUpdate, update)
    })
  )
}
