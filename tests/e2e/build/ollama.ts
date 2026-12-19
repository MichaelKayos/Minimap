// Ollama im E2E-Einstieg (ollama-integration/08, G24): Die echten Teile fragten `127.0.0.1:11434` und fänden je
// nach Rechner ein echtes Ollama. Ohne `MINIMAP_E2E_OLLAMA=1` gibt es darum weder den Anbieter noch die Probe
// („nicht installiert“); mit ihr spielt der Ersatz aus `tests/fakes/ollama-server.ts` auf einem freien Port: Die
// erste Anfrage legt `notiz.md` mit `write_file` an (eine Freigabe), danach antwortet die Aufzeichnung.
import type { Settings } from '../../../src/main/settings'
import { chatLines, startOllamaServer } from '../../fakes/ollama-server'

export const ollamaE2E = process.env['MINIMAP_E2E_OLLAMA'] === '1'

/** Die Notiz, die der Ersatz anlegen lässt; die Journey prüft sie im Projekt. */
export const ollamaNote = { path: 'notiz.md', content: 'Hallo aus Ollama\n' }

let port = 0
if (ollamaE2E)
  void startOllamaServer({
    script: (_request, count) =>
      count === 0
        ? {
            lines: chatLines({
              calls: [{ id: 'call_note', name: 'write_file', arguments: ollamaNote }],
              promptTokens: 146,
              outputTokens: 21
            })
          }
        : undefined
  }).then((server) => (port = server.port))

/** Die Einstellungen mit dem Port des Ersatzes statt `ollamaPort`. */
export function withFakeOllamaPort(settings?: () => Pick<Settings, 'get'>) {
  if (!settings) return undefined
  return (): Pick<Settings, 'get'> => {
    const real = settings()
    const get = ((key: Parameters<Settings['get']>[0]) =>
      key === 'ollamaPort' ? port : real.get(key)) as Settings['get']
    return { get }
  }
}
