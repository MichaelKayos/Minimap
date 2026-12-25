/**
 * Die gebaute Handyseite (`out/phone`, vite.config.phone.ts). Der Server liefert nur, was beim Start in diesem Ordner
 * liegt, als feste Liste von Adressen: Aus einer Anfrage entsteht nie ein Pfad.
 */
import { readdir, readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type { Language } from '../../../shared/i18n'

const kinds: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }

interface PageFile {
  data: string | Buffer
  kind: string
}
export type PageFiles = ReadonlyMap<string, PageFile>

/** Liest `index.html` und die Dateien unter `assets/`. Nichts, wenn die Seite oder ihr Skript fehlt. */
export async function pageFiles(folder: string): Promise<PageFiles | undefined> {
  const files = new Map<string, PageFile>()
  const html = await readFile(join(folder, 'index.html'), 'utf8').catch(() => undefined)
  if (html === undefined) return
  files.set('/', { data: html, kind: 'text/html' })
  for (const name of await readdir(join(folder, 'assets')).catch(() => [])) {
    const kind = kinds[extname(name)]
    if (kind) files.set('/assets/' + name, { data: await readFile(join(folder, 'assets', name)), kind })
  }
  return [...files.values()].some(({ kind }) => kind === 'text/javascript') ? files : undefined
}

/** Setzt Sprache und Kennung der Freigabe in den Kopf der Seite; unter der Kennung merkt sich das Handy seinen Zugang. */
export function personalized({ data }: PageFile, language: Language, scope: string): string {
  return String(data).replace(/<html[^>]*>/, `<html lang="${language}" data-scope="${scope}">`)
}
