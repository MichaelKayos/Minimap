/**
 * Die Dateien des Projekts, um eine fehlende Markdown- oder Bilddatei einer Canvas unter gleichem Namen
 * wiederzufinden (whiteboard-canvas/04, Kriterium 2). Sie kommen aus dem Index der Markdown-Verweise im Hauptprozess:
 * Er lässt ignorierte Ordner aus, hat Grenzen und liest beim zweiten Mal nur Geändertes. Gefragt wird erst, wenn eine
 * solche Datei fehlt, einmal für alle Karten der Ansicht, und wieder erst, wenn eine weitere fehlt. Auf einem
 * persönlichen Board nie: Seine Bezüge können aus einem anderen Projekt stammen, eine gleichnamige Datei hier wäre Zufall.
 */
import { onScopeDispose, shallowRef, watch, type ShallowRef } from 'vue'
import type { CanvasFilePreview } from '../../../shared/contract/canvas'
import { api } from '../app/api'
import { isMovablePath } from '../canvas/source-state'
import { cancelableTimer } from '../util/timer'

/** So lange sammelt die Ansicht fehlende Dateien, bevor sie fragt: Die Vorschauen kommen einzeln. */
const COLLECT_MS = 300

const isMissing = ({ preview }: CanvasFilePreview): boolean =>
  preview.kind === 'unavailable' && preview.reason === 'missing'

export function useCanvasProjectFiles(files: ShallowRef<Record<string, CanvasFilePreview>>, personal: boolean) {
  /** Fehlt, solange niemand gefragt hat, und bei einer gekürzten Liste: Sie beweist nicht, dass ein Name nur einmal vorkommt. */
  const projectFiles = shallowRef<readonly string[]>()
  /** Fehlende Dateien, nach denen schon gefragt ist; wieder da, zählt ein neues Fehlen neu. */
  const asked = new Set<string>()
  let cancel: (() => void) | undefined
  let latest = 0

  async function ask(): Promise<void> {
    cancel = undefined
    const mine = ++latest
    const index = await api.search.markdownSuggestions().catch(() => undefined)
    if (mine !== latest) return
    projectFiles.value =
      index && !index.truncated ? [...index.documents.map(({ path }) => path), ...index.files] : undefined
  }

  watch(files, (now) => {
    if (personal) return
    for (const file of Object.values(now)) {
      if (!isMissing(file)) asked.delete(file.path)
      else if (isMovablePath(file.path) && !asked.has(file.path)) {
        asked.add(file.path)
        cancel ??= cancelableTimer(() => void ask(), COLLECT_MS)
      }
    }
  })
  onScopeDispose(() => {
    cancel?.()
    latest++
  })

  return projectFiles
}
