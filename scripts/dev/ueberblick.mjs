// npm run ueberblick [-- neu [--seit <Datum|Ref>] | neu --woche <Jahr-Wnn> | entscheidungen | kurz | pruefen] [--json]
// Wo steht das Projekt, was ist neu, was wartet auf den Nutzer (projektkarte/10, 11)? Liest nur.
// Exit 0, 1 bei Fehlern in docs/ueberblick/ oder ohne Git, 2 bei falschem Aufruf.
import { join } from 'node:path'
import { runBundled } from '../lib/bundled-command.mjs'

await runBundled(join(import.meta.dirname, '../ueberblick/befehl.ts'), 'ueberblick')
