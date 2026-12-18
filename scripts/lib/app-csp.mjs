// Die CSP der App aus src/renderer/index.html, für Dev-Server im Browser: `npm run dev:web` (vite.config.web.ts)
// und die Clickdummy-Werkbank (scripts/clickdummy/vite.config.ts). So gilt sie dort als Header, nicht nur als
// meta-Element.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Die Content-Security-Policy aus `src/renderer/index.html` im Wurzelordner `root`; fehlt sie, wirft es. */
export function contentSecurityPolicy(root) {
  const html = readFileSync(join(root, 'src', 'renderer', 'index.html'), 'utf8')
  const policy = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)?.[1]
  if (!policy) throw new Error('Keine Content-Security-Policy in src/renderer/index.html.')
  return policy
}
