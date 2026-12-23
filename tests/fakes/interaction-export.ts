// Ersatz der Ports des Exports (agent-driven-interactions/24): Die Darstellung merkt das HTML und gibt es mit dem
// Format als Vorsilbe zurück, das Schreiben merkt die Bytes je Pfad. Beide können scheitern wie die echten.
import type { ExportFiles, ExportRenderer } from '@src/main/ports/interaction-export'
import { refuse } from '@src/shared/interactions/reasons'

export function fakeExportRenderer({ fails = false } = {}) {
  const seen: { html: string; format: 'pdf' | 'png' }[] = []
  const renderer: ExportRenderer = {
    render: async (html, format) => {
      seen.push({ html, format })
      return fails ? refuse('unavailable') : { bytes: new TextEncoder().encode(`${format}:${html}`) }
    }
  }
  return { renderer, seen }
}

export function fakeExportFiles({ fails = false } = {}) {
  const written = new Map<string, string>()
  const files: ExportFiles = {
    write: async (path, bytes) => {
      if (fails) return refuse('unavailable')
      written.set(path, new TextDecoder().decode(bytes))
      return { written: true }
    }
  }
  return { files, written }
}
