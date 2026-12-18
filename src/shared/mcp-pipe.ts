/**
 * Die Einlösung des Tokens an der Pipe eines MCP-Prozesses der App (Design-Studio und
 * Interaktionen): das Token und die Prozessdaten, an denen das Gateway den Aufrufer
 * erkennt. Die Nachricht selbst (mit `id`, streng oder nicht) baut jeder Bereich.
 */
import * as v from 'valibot'

export const redeemEntries = {
  op: v.literal('redeem'),
  token: v.pipe(v.string(), v.maxLength(200)),
  pid: v.number(),
  ppid: v.number(),
  cwd: v.pipe(v.string(), v.maxLength(4000))
}
