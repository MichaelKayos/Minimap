// npm run wertstrom:spur -- .scratch/<bereich>/specs/<plan>.md [--json] [--streng] [--belegt]
// --streng: Exit-Code 1 bei einer Lücke. --belegt: zusätzlich, solange ein Kriterium ohne Beleg ist (G8).
// Exit-Code 1 auch ohne Schalter, wenn sich eine Datei des Boards nicht lesen lässt; sie steht auf stderr.
// Zeigt je Anforderung Tickets und Belege und nennt jede Lücke. Schreibt nichts.
import { join } from 'node:path'
import { runBundled } from '../lib/bundled-command.mjs'

await runBundled(join(import.meta.dirname, 'wertstrom-command.ts'), 'wertstrom')
