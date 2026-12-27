/**
 * Das lokale Paket einer Interaktionsseite im eigenen Gast (Auftrag 03, Q1,
 * Q31, sicherheit.md) als reine Entscheidungen, ohne Electron: eigenes Schema,
 * eigene flüchtige Partitionen (ein Vorrat, je offener Instanz eine), welche Adresse welche Datei des
 * Pakets meint, was der Gast anfragen und wohin er navigieren darf, und die
 * CSP. Haken, Proxy und Schema setzt der Adapter
 * `src/main/adapters/electron/interaction-policy.ts`.
 *
 * Eine Adresse nennt nur Pfade aus einfachen Namen: kein `.`, kein `..`, keine
 * Punktdatei, kein Prozentzeichen, kein `\`. Ob die Datei wirklich im Paket
 * liegt (Verweise, harte Links, Größe), prüft `InteractionPackages.read` beim Lesen.
 */
import { childEntry, ROOT_ENTRY, type EntryPath } from '../brands'
import type { GuestSource } from '../browser-policy'
import { FRAME_CSP } from '../preview-frame'
import { ID_PATTERN } from './ids'

/** Das eigene, nicht privilegierte Schema der Interaktionsseiten; nie das des Studios. */
export const INTERACTION_SCHEME = 'minimap-interaction'

/** Der eine Host der Adressen; die Instanz steckt in der Partition, nicht in der Adresse. */
const PACKAGE_HOST = 'package'

/** Höchstens so groß ist eine Datei des Pakets. */
export const PACKAGE_FILE_BYTES = 4 * 1024 * 1024

/** Höchstens so viele Ordnerebenen samt Dateiname. */
const MAX_DEPTH = 8

/** Ein Name im Paket: Buchstabe, Ziffer oder `_` vorn, danach auch `.` und `-`, nicht mit `.` am Ende. */
const SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/

/** Was das Schema ausliefert, nach Endung; alles andere gibt es nicht. */
const TYPES: Readonly<Record<string, string>> = {
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf'
}

/** Diese Richtlinien der Rahmen-CSP nehmen zusätzlich Dateien des eigenen Pakets an. */
const PACKAGE_DIRECTIVES = new Set(['script-src', 'style-src', 'img-src', 'font-src', 'media-src'])

/**
 * Die CSP der Paketdateien: die der HTML-Vorschau (`FRAME_CSP`: Sandbox ohne
 * eigene Herkunft, kein Netz, keine Rahmen, keine Formulare), dazu das eigene
 * Schema als Quelle für Skripte, Stile, Bilder, Schriften und Medien.
 */
export const PACKAGE_CSP = FRAME_CSP.split('; ')
  .map((directive) =>
    PACKAGE_DIRECTIVES.has(directive.split(' ', 1)[0] ?? '') ? `${directive} ${INTERACTION_SCHEME}:` : directive
  )
  .join('; ')

/** Eine Datei des Pakets hinter einer Adresse: ihr Pfad im Paket und ihr Typ. */
interface PackageFile {
  entry: EntryPath
  type: string
}

function parse(url: string): URL | undefined {
  try {
    return new URL(url)
  } catch {
    return undefined
  }
}

/** Der Pfad, wenn jeder Teil ein einfacher Name ist und die Endung bekannt; sonst `undefined`. */
function fileOfPath(path: string): PackageFile | undefined {
  const segments = path.split('/')
  if (segments.length > MAX_DEPTH || !segments.every((segment) => SEGMENT.test(segment) && !segment.endsWith('.')))
    return undefined
  const type = TYPES[(segments.at(-1)?.split('.').at(-1) ?? '').toLowerCase()]
  const entry = childEntry(ROOT_ENTRY, ...segments)
  return type && entry && segments.at(-1)?.includes('.') ? { entry, type } : undefined
}

/** Ein Pfad im Paket (mit `/`), den das Schema ausliefern würde; sonst `undefined`. Für den Stand des Pakets. */
export const packageEntryOf = (path: string): EntryPath | undefined => fileOfPath(path)?.entry

/** Die Adresse einer Datei des Pakets. */
export function packageUrlOf(entry: EntryPath): string {
  return `${INTERACTION_SCHEME}://${PACKAGE_HOST}/${entry}`
}

/**
 * Welche Datei des Pakets eine Adresse meint: nur das eigene Schema, der eine
 * Host, ohne Zugangsdaten und Port; Abfrage und Fragment zählen nicht. Sonst
 * `undefined` (der Handler antwortet 404).
 */
export function packageFileOf(url: string): PackageFile | undefined {
  const target = parse(url)
  if (!target || target.protocol !== `${INTERACTION_SCHEME}:` || target.host !== PACKAGE_HOST) return undefined
  if (target.username || target.password || !target.pathname.startsWith('/')) return undefined
  return fileOfPath(target.pathname.slice(1))
}

/** Ob ein Pfad eine HTML-Datei ist, die das Paket als Seite laden darf. */
function isPageEntry(entry: string): boolean {
  return fileOfPath(entry)?.type === TYPES['html']
}

/**
 * Die Instanz einer Quelle, wenn sie eine Interaktionsseite meint: eine HTML-Datei
 * des Pakets unter `root`, mit der Instanz als `isolation` (eine Kennung nach
 * `ID_PATTERN`). Sonst `undefined`.
 */
export function interactionInstanceOf(source: GuestSource): string | undefined {
  if (source.kind !== 'file' || !source.root || source.isolation === undefined) return undefined
  return ID_PATTERN.test(source.isolation) && isPageEntry(source.entry) ? source.isolation : undefined
}

/** Eine flüchtige Partition des Vorrats (`p<n>`), nie mit `persist:` und nie die eines Studio-Gastes (`studio:`). */
export function interactionPartitionOf(instance: string): string {
  return `interaction:${instance}`
}

/**
 * Ob der Gast diese Adresse anfragen darf: Dateien des eigenen Pakets,
 * `data:`, `blob:` und `about:blank` (die CSP begrenzt, wofür). Alles andere
 * nicht, auch kein Loopback und keine Datei des Systems.
 */
export function allowsPackageRequest(url: string): boolean {
  if (url === 'about:blank') return true
  const target = parse(url)
  if (target?.protocol === 'data:' || target?.protocol === 'blob:') return true
  return packageFileOf(url) !== undefined || grantedFileOf(url) !== undefined
}

/** Der Host der freigegebenen Dateikopien (Ticket 10): `minimap-interaction://files/<Datei-ID>`. */
const FILES_HOST = 'files'

/**
 * Welche freigegebene Dateikopie eine Adresse meint: das eigene Schema, der Host `files`, genau eine ID nach
 * `ID_PATTERN`, ohne Zugangsdaten und Port. Ob es die Kopie für diesen Gast gibt, entscheidet der Host.
 */
export function grantedFileOf(url: string): string | undefined {
  const target = parse(url)
  if (!target || target.protocol !== `${INTERACTION_SCHEME}:` || target.host !== FILES_HOST) return undefined
  if (target.username || target.password) return undefined
  const id = target.pathname.slice(1)
  return ID_PATTERN.test(id) ? id : undefined
}

/** Die Adresse der freigegebenen Kopie `fileId` im Schema der Gäste (Ticket 19: ein Bild über `minimap.file`). */
export const grantedFileUrl = (fileId: string): string => `${INTERACTION_SCHEME}://${FILES_HOST}/${fileId}`

/** Der Typ, unter dem eine Kopie der Datei `path` ausgeliefert wird; eine unbekannte Endung gibt es nicht. */
export const grantedFileType = (path: string): string | undefined => fileOfPath(path)?.type

/** Ob eine Navigation zum geladenen Dokument führt (Neuladen, Sprung im Dokument); nur das ist erlaubt. */
export function isPackageDocument(document: string, url: string): boolean {
  return url.split('#', 1)[0] === document.split('#', 1)[0]
}
