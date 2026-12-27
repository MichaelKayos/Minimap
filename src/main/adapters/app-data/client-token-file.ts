/**
 * Die Datei der Client-Tokens (agenten-zugriff/15, Port `ClientTokenFile`): JSON in den Nutzerdaten, Rechte 0600,
 * der Ordner 0700. Geschrieben über eine neue Datei mit `wx` und `rename` wie das Token des Rechners
 * (`mcp-http/token-file.ts`, beide über `../private-file.ts`), damit nie eine halbe Liste und nie eine Datei mit weiteren Rechten dasteht. Gelesen über
 * Valibot: Ein ungültiger Eintrag fällt weg, eine Datei in falscher Form oder neuerer Fassung ist `unreadable`.
 * Unter Windows gelten die Rechte des Benutzerprofils.
 */
import { readFile } from 'node:fs/promises'
import * as v from 'valibot'
import { clientIdSchema } from '../../../shared/agent-api/caller'
import { clientTokenNameSchema } from '../../../shared/agent-api/caller-tokens'
import type { ClientTokenFile, StoredClientToken } from '../../ports/client-tokens'
import { tightenPrivateFile, writePrivateFile } from '../private-file'

const VERSION = 1

const fileSchema = v.object({ version: v.literal(VERSION), tokens: v.array(v.unknown()) })

const entrySchema = v.object({
  clientId: clientIdSchema,
  name: clientTokenNameSchema,
  environment: v.pipe(v.string(), v.nonEmpty(), v.maxLength(4_096), v.brand('AbsolutePath')),
  hash: v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/)),
  hint: v.pipe(v.string(), v.maxLength(16)),
  createdAt: v.pipe(v.number(), v.safeInteger(), v.minValue(0))
})

function parsed(text: string): readonly StoredClientToken[] | undefined {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return undefined
  }
  const file = v.safeParse(fileSchema, json)
  if (!file.success) return undefined
  return file.output.tokens.flatMap((entry) => {
    const one = v.safeParse(entrySchema, entry)
    return one.success ? [one.output] : []
  })
}

export function nodeClientTokenFile(file: string): ClientTokenFile {
  return {
    async read() {
      let text: string
      try {
        text = await readFile(file, 'utf8')
      } catch (error) {
        return (error as NodeJS.ErrnoException).code === 'ENOENT' ? [] : { reason: 'unreadable' }
      }
      await tightenPrivateFile(file)
      return parsed(text) ?? { reason: 'unreadable' }
    },
    async write(entries) {
      const text = JSON.stringify({ version: VERSION, tokens: entries }, null, 2) + '\n'
      return (await writePrivateFile(file, text)) ? { ok: true } : { reason: 'write-failed' }
    }
  }
}
