// Programmeinstieg der Diagramm-Kommandos; `npm run diagrams:build` bündelt ihn neben den Skill.
import { runDiagrams } from '../diagrams/cli.mjs'

// Auch ein unerwarteter Fehler kommt als JSON an, etwa ein Ordner ohne Schreibrecht.
const { exitCode, result } = await runDiagrams(process.argv.slice(2)).catch((error) => ({
  exitCode: 3,
  result: { ok: false, error: String(error) }
}))
process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
process.exitCode = exitCode
