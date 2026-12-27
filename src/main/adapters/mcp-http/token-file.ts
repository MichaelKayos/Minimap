/**
 * Die Datei mit dem Token des MCP-Endpunkts (mcp-server/03, Port `McpTokenFile`, Q9): in den Nutzerdaten, nie im
 * Ordner einer Umgebung. Geschrieben über eine neue Datei mit Rechten 0600 und `rename`, damit nie ein halber Token
 * und nie eine Datei mit weiteren Rechten dasteht; der Ordner bekommt 0700. Eine vorhandene Datei, die andere lesen
 * dürfen (etwa von Hand angelegt), bekommt beim Lesen 0600. Unter Windows gelten die Rechte des Benutzerprofils.
 */
import { readFile } from 'node:fs/promises'
import type { McpTokenFile } from '../../ports/mcp-endpoint'
import { tightenPrivateFile, writePrivateFile } from '../private-file'

export function nodeMcpTokenFile(file: string): McpTokenFile {
  return {
    async read() {
      const text = await readFile(file, 'utf8').catch(() => undefined)
      if (text === undefined) return undefined
      await tightenPrivateFile(file)
      return text.trim()
    },
    async write(token) {
      return (await writePrivateFile(file, `${token}\n`)) ? { ok: true } : { reason: 'write-failed' }
    }
  }
}
