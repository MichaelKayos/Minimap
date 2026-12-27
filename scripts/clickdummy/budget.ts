// Das Budget einer gebauten Clickdummy-Datei (build.mjs): Größe, Bauzeit und die größten Teile als Meldung, über dem
// Budget mit den Ketten, über die die größten Pakete hereinkommen. Rein, ohne Dateizugriff.

import type { SizePart } from './size-report.ts'

/** Höchstens so groß, in Bytes: ein Ausschnitt; mit `--app` die ganze App. */
export const BUDGET = { scoped: 4 * 1024 * 1024, app: 8 * 1024 * 1024 }

const mb = (bytes: number): string => `${(bytes / 1024 / 1024).toFixed(1)} MB`

interface BuiltClickdummy {
  bytes: number
  seconds: number
  app: boolean
  parts: SizePart[]
}

export function budgetVerdict({ bytes, seconds, app, parts }: BuiltClickdummy): { ok: boolean; message: string } {
  const budget = app ? BUDGET.app : BUDGET.scoped
  const total = parts.reduce((sum, part) => sum + part.bytes, 0) || 1
  const top = parts
    .slice(0, 8)
    .map((part) => `  ${String(Math.round((part.bytes / total) * 100)).padStart(3)} %  ${part.key}`)
  const head = `${mb(bytes)} von höchstens ${mb(budget)}${app ? ' (--app)' : ''}, gebaut in ${seconds.toFixed(0)} s. Größte Teile des Skripts:`
  if (bytes <= budget) return { ok: true, message: [head, ...top].join('\n') }
  const chains = parts
    .filter((part) => part.key.startsWith('npm:') || part.key.startsWith('src:'))
    .slice(0, 5)
    .map((part) => `  ${part.key}: ${part.chain.join(' → ')}`)
  const wholeApp = parts.some((part) => part.chain.includes('src:App.vue'))
  return {
    ok: false,
    message: [
      head,
      ...top,
      ...(wholeApp
        ? [
            'Der Clickdummy hängt die ganze App ein (src/renderer/src/App.vue): als root nur die Seite oder Komponente, oder --app.'
          ]
        : []),
      'Über dem Budget. So kommen die größten Teile herein; schneide den Clickdummy an der ersten Komponente, die er',
      'nicht zeigt (eigene, kleinere Komponente oder Daten statt der echten), oder baue mit --app, wenn er die App zeigt:',
      ...chains
    ].join('\n')
  }
}
