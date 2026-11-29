/** Syntaxfarben mit Shiki. Läuft im Arbeits-Thread der Vorschau. */
import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import { bundledLanguages, type BundledLanguage } from 'shiki/langs'

const theme = 'dark-plus'
/** Längere Zeilen, etwa in verdichtetem Code, bleiben ohne Farben. */
const MAX_COLORED_LINE = 5_000

let highlighter: Promise<HighlighterCore> | undefined

// Ohne WebAssembly, das die Content-Security-Policy verbieten würde.
function sharedHighlighter(): Promise<HighlighterCore> {
  highlighter ??= createHighlighterCore({
    themes: [import('shiki/themes/dark-plus.mjs')],
    engine: createJavaScriptRegexEngine({ forgiving: true })
  })
  return highlighter
}

/**
 * Lädt die Sprache und gibt eine Funktion zurück, die Text damit zu HTML macht.
 * Darin ist der Text maskiert. `language` ist eine Kennung von Shiki.
 */
export async function highlighterFor(
  language: string | undefined
): Promise<(code: string) => string> {
  const core = await sharedHighlighter()
  if (language) await core.loadLanguage(bundledLanguages[language as BundledLanguage])
  return (code) =>
    core.codeToHtml(code, {
      lang: language ?? 'text',
      theme,
      tokenizeMaxLineLength: MAX_COLORED_LINE
    })
}

export async function highlightCode(code: string, language: string | undefined): Promise<string> {
  return (await highlighterFor(language))(code)
}
