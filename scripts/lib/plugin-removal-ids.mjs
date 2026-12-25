// Die IDs der Kern-Erweiterungen aus dem Text von `src/shared/plugins/index.ts` (erweiterungen/22), ohne Abhängigkeit:
// Der CI-Job „Probe Entfernen“ liest damit seine Matrix vor `npm ci` (`plugin-removal.mjs --list`).

/** Der Pfad der Liste `corePlugins` ab der Wurzel. */
export const SHARED_LIST = 'src/shared/plugins/index.ts'

/** Die drei Listen der Kern-Erweiterungen ab der Wurzel: Daten, Haupt-Teile, Renderer-Teile. */
export const PLUGIN_LISTS = [SHARED_LIST, 'src/main/ipc/plugins/index.ts', 'src/renderer/src/plugins/index.ts']

/**
 * Die vierte Liste: dieselben Daten samt Vertrag (`corePluginsWithContract`), je Erweiterung aus `./<id>/contract`.
 * Fehlt sie in einem Stand (die Vorlage der Probe), bleibt sie aus.
 */
export const CONTRACT_LIST = 'src/shared/plugins/contracts.ts'

/** Die fünfte Liste: ihre Texte nach `id` (`coreMessages`), je Erweiterung aus `./<id>/messages`; fehlt sie, wie oben. */
export const MESSAGES_LIST = 'src/shared/plugins/messages.ts'

/** Wo ein Kommentar ab `at` endet (Index nach ihm), sonst `at`. */
function afterComment(text, at) {
  if (text.startsWith('//', at)) {
    const end = text.indexOf('\n', at)
    return end < 0 ? text.length : end
  }
  if (text.startsWith('/*', at)) {
    const end = text.indexOf('*/', at + 2)
    return end < 0 ? text.length : end + 2
  }
  return at
}

/**
 * Der Text zwischen `[` an `open` und der passenden `]`; Klammern in Kommentaren zählen nicht, die Kommentare selbst
 * bleiben im Text (`listedIds` streicht sie danach).
 */
function bracketed(text, open) {
  let depth = 0
  for (let at = open; at < text.length; at += 1) {
    const skipped = afterComment(text, at)
    if (skipped !== at) {
      at = skipped - 1
      continue
    }
    if (text[at] === '[') depth += 1
    if (text[at] === ']') depth -= 1
    if (depth === 0) return text.slice(open + 1, at)
  }
  return undefined
}

/**
 * Die IDs aus `corePlugins` in ihrer Folge: Bindungen aus `import { x } from './<id>'`, deren Name im Array steht,
 * auch innerhalb eines Aufrufs (`checkedPlugins([...])`). `undefined`, wenn das Array fehlt.
 */
export function listedIds(sharedListText) {
  const start = sharedListText.search(/export const corePlugins\b/)
  if (start < 0) return undefined
  // Das Array steht rechts vom `=`: Eine Typangabe wie `: readonly Plugin[]` davor ist keine Liste.
  const assign = sharedListText.indexOf('=', start)
  const open = assign < 0 ? -1 : sharedListText.indexOf('[', assign)
  const body = open < 0 ? undefined : bracketed(sharedListText, open)
  if (body === undefined) return undefined
  const idOf = new Map()
  for (const [, names, id] of sharedListText.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\.\/([a-z0-9-]+)'/g))
    for (const name of names.split(',').map((part) => part.trim()))
      if (name && !name.startsWith('type ')) idOf.set(name, id)
  const entries = body
    .replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')
    .split(',')
    .map((part) => part.trim())
  return entries.flatMap((name) => (idOf.has(name) ? [idOf.get(name)] : []))
}

/**
 * Ob die Daten einer Erweiterung (Text von `src/shared/plugins/<id>/index.ts`) sie fest machen (`switch: 'fixed'`,
 * architecture/130): Eine feste geht nie aus, die Probe „Entfernen“ prüft sie nicht (`--list` lässt sie weg).
 */
export function isFixed(dataText) {
  return /\bswitch:\s*'fixed'/.test(dataText.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, ''))
}
