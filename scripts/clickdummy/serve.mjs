// `npm run clickdummy -- <bereich>/<thema>` (Clickdummy-Werkbank, user-interface/14): startet den Vite-Dev-Server mit
// Neuladen für .scratch/<bereich>/prototype/<thema>/main.ts (`beispiel`: scripts/clickdummy/beispiel/main.ts).
// Ein fehlendes Ziel, ein fehlender Ordner oder Einstieg endet mit einer Meldung und Exit 1.
import { resolve } from 'node:path'
import { createServer } from 'vite'
import { chosenClickdummy } from './chosen.mjs'

chosenClickdummy()
const server = await createServer({ configFile: resolve(import.meta.dirname, 'vite.config.ts') })
await server.listen()
server.printUrls()
server.bindCLIShortcuts({ print: true })
