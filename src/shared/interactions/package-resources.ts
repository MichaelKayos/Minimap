/**
 * Die Verweise eines Pakets vor der Veröffentlichung (agent-driven-interactions/12; sicherheit.md
 * „Pfade kanonisch auf Zugehörigkeit prüfen … Ausbruch aus dem Paket ausschließen“, „Netz blockiert
 * einschließlich eingebetteter Ressourcen“). Rein: Eingabe sind die Dateien des Stands, wie der Gast
 * sie bekäme (Pfad mit `/` → Bytes).
 *
 * Gelesen wird nur, was der Browser ohne Zutun des Nutzers lädt: ladende Attribute in Tags von HTML
 * und SVG (nicht in Kommentaren, Skript- oder Stilinhalten; `href` nur an `link`, `image`, `use`),
 * `url()` und `@import` in CSS und Stilen, Importe in JavaScript. Ein Link, ein Namensraum oder eine
 * Adresse in einer Zeichenkette sperrt nicht: Was zur Laufzeit lädt, sperren weiter CSP, Anfragefilter
 * und Proxy des Gastes. Das ist eine Prüfung der Absicht, kein Parser.
 *
 * - `foreign_resource`: ein Schema außer `data:`, `blob:`, `about:blank` und dem eigenen, oder `//…`.
 * - `path_escape`: `..` über die Wurzel des Pakets, ein Laufwerk, `file:`, `\` oder `%` im Pfad.
 * - `missing_resource`: eine Datei, die der Stand nicht hat, oder ein reiner Modulname.
 * - Hinweise: kein Viewport im Einstieg, eine feste Breite über der schmalsten Prüfbreite.
 */
import type { FindingInput } from './publication-report'
import { INTERACTION_SCHEME, packageEntryOf } from './guest-package'

/** Die Breiten des Prüflaufs in CSS-Pixeln: schmal, mittel, breit. */
export const TRIAL_WIDTHS = [360, 768, 1280] as const

type Files = ReadonlyMap<string, Uint8Array>

/** Ein Tag mit Namen und Attributen; Kommentare, Skript- und Stilinhalte sind vorher entfernt. */
const TAG = /<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g
const ATTRIBUTE = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g
const COMMENT = /<!--[\s\S]*?-->/g
const SCRIPT_BODY = /(<script\b(?:[^>"']|"[^"]*"|'[^']*')*>)([\s\S]*?)<\/script\s*>/gi
const STYLE_BODY = /(<style\b(?:[^>"']|"[^"]*"|'[^']*')*>)([\s\S]*?)<\/style\s*>/gi
const REFRESH_URL = /url\s*=\s*['"]?([^'"\s]+)/i
const CSS_URL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s'"]*))\s*\)/gi
const CSS_IMPORT = /@import\s+(?:"([^"]*)"|'([^']*)')/gi
const JS_IMPORT = /\b(?:import|export)\s[^'"`;]*?\bfrom\s*(?:"([^"]+)"|'([^']+)')/g
const JS_DYNAMIC = /\b(?:import|importScripts)\s*\(\s*(?:"([^"]+)"|'([^']+)')/g
const JS_BARE_IMPORT = /\bimport\s*(?:"([^"]+)"|'([^']+)')/g
const VIEWPORT = /<meta[^>]+name\s*=\s*["']?viewport/i
const FIXED_WIDTH = /(?<![-\w])(?:min-)?width\s*:\s*(\d+(?:\.\d+)?)px/gi

/** Attribute, über die der Browser ohne Zutun des Nutzers lädt. */
const LOADING = new Set(['src', 'poster', 'data', 'background', 'manifest'])
/** Tags, bei denen `href` lädt (Stile, SVG-Bilder und -Verweise), anders als ein Link. */
const LOADING_HREF = new Set(['link', 'image', 'use', 'script', 'feimage'])

const extensionOf = (path: string): string => (path.split('.').at(-1) ?? '').toLowerCase()
const isHtml = (path: string): boolean => ['html', 'htm'].includes(extensionOf(path))
const isScript = (path: string): boolean => ['js', 'mjs'].includes(extensionOf(path))
const decode = (bytes: Uint8Array): string => new TextDecoder().decode(bytes)

/** Die erste gefüllte Gruppe jedes Treffers. */
const matches = (text: string, pattern: RegExp): string[] =>
  [...text.matchAll(pattern)].map((match) => match.slice(1).find((group) => group !== undefined) ?? '')

/** Die Adressen einer `srcset`-Liste: je Kandidat das erste Wort. */
const candidatesOf = (list: string): string[] => list.split(',').map((part) => part.trim().split(/\s+/)[0] ?? '')

interface Reference {
  ref: string
  /** Ein Import in JavaScript: Ein Name ohne `./`, `../` oder `/` ist ein reines Modul. */
  module: boolean
}

const cssReferences = (text: string): string[] => [...matches(text, CSS_URL), ...matches(text, CSS_IMPORT)]
const moduleReferences = (text: string): string[] =>
  [JS_IMPORT, JS_DYNAMIC, JS_BARE_IMPORT].flatMap((pattern) => matches(text, pattern))

/** Was ein Attribut eines Tags lädt. */
function attributeReferences(tag: string, name: string, value: string, attributes: string): string[] {
  if (name === 'srcset' || name === 'imagesrcset') return candidatesOf(value)
  if (name === 'style') return cssReferences(value)
  if (LOADING.has(name) || ((name === 'href' || name === 'xlink:href') && LOADING_HREF.has(tag))) return [value]
  const refresh = tag === 'meta' && name === 'content' && /http-equiv\s*=\s*["']?refresh/i.test(attributes)
  return refresh ? matches(value, REFRESH_URL) : []
}

/** Die Verweise in HTML oder SVG: geladene Attribute der Tags, Stile und Importe in Skripten. */
function markupReferences(text: string): Reference[] {
  const page = text.replace(COMMENT, '')
  const bodies = (pattern: RegExp) => [...page.matchAll(pattern)].map(([, , body = '']) => body)
  const scripts = bodies(SCRIPT_BODY).flatMap(moduleReferences)
  const styles = bodies(STYLE_BODY).flatMap(cssReferences)
  // Ohne Inhalte von Skript und Stil, die Tags selbst mit ihren Attributen bleiben.
  const tags = [...page.replace(SCRIPT_BODY, '$1').replace(STYLE_BODY, '$1').matchAll(TAG)]
  const attributes = tags.flatMap(([, name = '', rest = '']) =>
    [...rest.matchAll(ATTRIBUTE)].flatMap(([, attribute = '', ...values]) =>
      attributeReferences(
        name.toLowerCase(),
        attribute.toLowerCase(),
        values.find((value) => value !== undefined) ?? '',
        rest
      )
    )
  )
  return [
    ...[...attributes, ...styles].map((ref) => ({ ref, module: false })),
    ...scripts.map((ref) => ({ ref, module: true }))
  ]
}

function referencesOf(path: string, text: string): Reference[] {
  const extension = extensionOf(path)
  if (isHtml(path) || extension === 'svg') return markupReferences(text)
  if (extension === 'css') return cssReferences(text).map((ref) => ({ ref, module: false }))
  return isScript(path) ? moduleReferences(text).map((ref) => ({ ref, module: true })) : []
}

/** Der Pfad im Paket, auf den ein relativer oder wurzelbezogener Verweis aus `from` zeigt; oberhalb der Wurzel `undefined`. */
function resolve(from: string, path: string): string | undefined {
  const target = path.startsWith('/') ? [] : from.split('/').slice(0, -1)
  for (const segment of path.split('/')) {
    if (segment === '' || segment === '.') continue
    if (segment !== '..') target.push(segment)
    else if (target.pop() === undefined) return undefined
  }
  return target.join('/')
}

const SAFE_SCHEMES = new Set(['data', 'blob'])

/** Ein Verweis mit Schema: Laufwerk und `file:` brechen aus, nur `data:`, `blob:`, `about:blank` und das eigene Schema bleiben. */
function schemeFinding(files: Files, from: string, value: string, scheme: string): FindingInput | undefined {
  if (scheme.length === 1 || scheme === 'file') return { kind: 'path_escape', file: from }
  if (SAFE_SCHEMES.has(scheme) || value.toLowerCase() === 'about:blank') return undefined
  return scheme === INTERACTION_SCHEME ? ownSchemeFinding(files, from, value) : { kind: 'foreign_resource', file: from }
}

/** Ein Befund zu einem Verweis aus `from`, oder `undefined`, wenn der Verweis in Ordnung ist. */
function classify(files: Files, from: string, { ref, module }: Reference): FindingInput | undefined {
  const value = ref.trim().replaceAll('&amp;', '&')
  if (value === '' || value.startsWith('#')) return undefined
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value)?.[1]?.toLowerCase()
  if (scheme) return schemeFinding(files, from, value, scheme)
  if (value.startsWith('//')) return { kind: 'foreign_resource', file: from }
  if (/[\\%]/.test(value)) return { kind: 'path_escape', file: from }
  if (module && !/^\.{0,2}\//.test(value)) return { kind: 'missing_resource', file: from, target: value.slice(0, 200) }
  return fileFinding(files, from, resolve(from, value.split(/[?#]/, 1)[0] ?? ''))
}

function ownSchemeFinding(files: Files, from: string, value: string): FindingInput | undefined {
  const rest = value.slice(INTERACTION_SCHEME.length + 3)
  if (rest.startsWith('files/')) return undefined
  if (!rest.startsWith('package/')) return { kind: 'foreign_resource', file: from }
  return fileFinding(files, from, resolve('', rest.slice('package'.length).split(/[?#]/, 1)[0] ?? ''))
}

function fileFinding(files: Files, from: string, target: string | undefined): FindingInput | undefined {
  if (target === undefined) return { kind: 'path_escape', file: from }
  // Der Ordner selbst (`./`) ist keine Datei, die geladen wird.
  if (target === '' || (files.has(target) && packageEntryOf(target))) return undefined
  return { kind: 'missing_resource', file: from, target: target.slice(0, 200) }
}

function widthHint(path: string, text: string): FindingInput[] {
  if (!(isHtml(path) || extensionOf(path) === 'css')) return []
  const narrowest = Math.min(...TRIAL_WIDTHS)
  return matches(text, FIXED_WIDTH).some((width) => Number(width) > narrowest)
    ? [{ kind: 'fixed_width', file: path }]
    : []
}

const keyOf = (finding: FindingInput): string => `${finding.kind}\n${finding.target ?? ''}`

/** Verweise und Gestaltungshinweise aller Textdateien des Stands, nach Datei geordnet, je Datei ohne Doppel. */
export function checkResources(files: Files, entry: string): FindingInput[] {
  const found: FindingInput[] = []
  for (const path of [...files.keys()].sort()) {
    const extension = extensionOf(path)
    if (!(isHtml(path) || isScript(path) || extension === 'css' || extension === 'svg')) continue
    const text = decode(files.get(path)!)
    const seen = new Set<string>()
    const own = [
      ...referencesOf(path, text).map((reference) => classify(files, path, reference)),
      ...widthHint(path, text),
      ...(path === entry && !VIEWPORT.test(text) ? [{ kind: 'no_viewport' as const, file: path }] : [])
    ]
    for (const finding of own) {
      if (!finding || seen.has(keyOf(finding))) continue
      seen.add(keyOf(finding))
      found.push(finding)
    }
  }
  return found
}

/** Der Antwortweg: ein HTML-Einstieg und eine Stelle im Einstieg oder einem Skript, die `minimap.select` ruft. */
export function checkAnswerPath(files: Files, entry: string): FindingInput[] {
  const page = files.get(entry)
  if (!page || !isHtml(entry)) return [{ kind: 'missing_entry', target: entry }]
  const sources = [entry, ...[...files.keys()].filter(isScript)].map((path) => decode(files.get(path)!))
  // Ob irgendwo `minimap` und `select` vorkommen (auch `minimap?.select`, `const { select } = minimap`); den Lauf prüft der Prüfgast.
  const answers = sources.some((text) => /\bminimap\b/.test(text)) && sources.some((text) => /\bselect\b/.test(text))
  return answers ? [] : [{ kind: 'no_answer_path', file: entry }]
}
