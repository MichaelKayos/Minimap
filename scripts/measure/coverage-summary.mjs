// Fasst coverage/coverage-final.json zu coverage/metriken-coverage.json zusammen (infrastructure/28). checks.yml lädt
// die kleine Datei auf main als Artefakt hoch; `npm run metriken` liest daraus den Verlauf.
import { readFileSync, writeFileSync } from 'node:fs'
import { coverageSummary } from '../lib/metriken.mjs'

const summary = coverageSummary(JSON.parse(readFileSync('coverage/coverage-final.json', 'utf8')))
writeFileSync('coverage/metriken-coverage.json', `${JSON.stringify(summary)}\n`)
console.log(summary)
