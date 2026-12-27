import type { AbsolutePath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { NativeFolderFacts } from '../../shared/sessions/native-folder-facts'

/**
 * Die Gründe heißen wie die einer nativen Session (`NativeReason`). `unavailable`: Repository und Gedächtnis ließen
 * sich nicht lesen (Git oder Dateisystem scheiterten unerwartet), oder das Standardprogramm öffnete das Gedächtnis
 * nicht; `missing`: kein Gedächtnis für diesen Anbieter und Ordner.
 */
type FolderFactsResult = { value: NativeFolderFacts } | Refused<'unavailable'>
type MemoryOpened = { value: true } | Refused<'missing' | 'unavailable'>

/**
 * Repository und Gedächtnis des Ordners einer nativen Session (native-agent-sessions/57), das Gedächtnis vom Anbieter.
 * Liest nur; `openMemory` öffnet die Datei des Gedächtnisses im Standardprogramm, Minimap schreibt dort nie. Beide
 * geben einen Grund statt eines Wurfs zurück.
 */
export interface FolderFactsReader {
  facts(provider: string, cwd: AbsolutePath): Promise<FolderFactsResult>
  openMemory(provider: string, cwd: AbsolutePath): Promise<MemoryOpened>
}
