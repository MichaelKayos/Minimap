/**
 * Der statische Build der Clickdummy-Werkbank (user-interface/16): `npm run clickdummy:build -- <bereich>/<thema>` schreibt
 * eine einzige Datei `dist/clickdummy.html` mit allem darin. Chromium lädt Module über file:/// nicht, Worker dort auch
 * nicht. Darum liegt das Skript als Inhalt eines `<script type="module">` in der Seite (ein Teil, dynamische Imports
 * eingebettet), die Stile als `<style>`, Schriften und Bilder als data:-Adresse und jeder Worker als blob:-Adresse, klassisch statt als Modul.
 * Die CSP der App setzt nur der Dev-Server als Kopfzeile; die gebaute Datei hat keine.
 */
import { gzipSync } from 'node:zlib'
import type { Plugin } from 'vite'

/** Die Seite mit allem darin und die Dateien, die sich nicht einlegen ließen. */
interface InlinedPage {
  html: string
  leftovers: string[]
}

const scriptTag = /<script type="module" crossorigin src="(?:\.?\/)?([^"]+)"><\/script>/g
const styleTag = /<link rel="stylesheet" crossorigin href="(?:\.?\/)?([^"]+)">/g
const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** `</script>` oder `<!--` im Skript beendete den Inhalt des Tags; `\x3C` ist in Zeichenketten und Mustern dasselbe. */
const safeScript = (code: string): string => code.replace(/<(\/script|!--)/gi, '\\x3C$1')
const safeStyle = (css: string): string => css.replace(/<\/style/gi, '\\3C/style')

const olderFont = /,\s*url\(["']?data:font\/(?:woff|ttf|truetype);[^)]*\)\s*format\(["']?(?:woff|truetype)["']?\)/g
/**
 * Nur woff2: Jede Schrift, die daneben noch woff oder ttf anbietet (KaTeX: alle drei), behält allein woff2. Jeder
 * Browser, der den Clickdummy öffnet, kann woff2; die älteren Formate verdreifachten die Schriften in der Datei.
 */
export const woff2Only = (css: string): string => css.replace(olderFont, '')

/** Ersetzt im Skript die Adresse jedes Workers, den es nennt, durch eine blob:-Adresse mit seinem Code. */
function inlineWorkers(code: string, files: Record<string, string>, used: Set<string>): string {
  let result = code
  for (const [fileName, source] of Object.entries(files)) {
    if (used.has(fileName) || !fileName.endsWith('.js')) continue
    const base = fileName.split('/').pop() ?? fileName
    const literal = new RegExp(`(["'\`])(?:\\.?\\/)?(?:[\\w.-]+\\/)*${escapeRegExp(base)}\\1`, 'g')
    if (!literal.test(result)) continue
    used.add(fileName)
    const blob = `URL.createObjectURL(new Blob([${JSON.stringify(source)}],{type:"text/javascript"}))`
    result = result.replace(literal, () => blob)
  }
  return result
}

/**
 * Legt die Dateien eines Builds (`files`: Name relativ zum Ausgabeordner und Inhalt) in die Seite `html`: Skripte und
 * Stile, auf die sie verweist, und die Worker, die ein Skript nennt. Was übrig bleibt, nennt `leftovers`.
 */
export function inlineBundle(html: string, files: Record<string, string>): InlinedPage {
  const used = new Set<string>()
  const take = (fileName: string): string | undefined => {
    const content = files[fileName]
    if (content !== undefined) used.add(fileName)
    return content
  }
  const page = html
    .replace(scriptTag, (tag, fileName: string) => {
      const code = take(fileName)
      return code === undefined ? tag : `<script type="module">${safeScript(inlineWorkers(code, files, used))}</script>`
    })
    .replace(styleTag, (tag, fileName: string) => {
      const css = take(fileName)
      return css === undefined ? tag : `<style>${safeStyle(woff2Only(css))}</style>`
    })
  return { html: page, leftovers: Object.keys(files).filter((fileName) => !used.has(fileName)) }
}

const moduleWorker = /(new (?:Shared)?Worker\([^;]*?\btype:\s*)(['"`])module\2/g

/** Chromium startet Modul-Worker von einer blob:null-Adresse nicht, klassische schon; sie sind darum IIFE gebaut. */
export function classicWorkers(code: string): string {
  return code.replace(moduleWorker, (_match, start: string, quote: string) => `${start}${quote}classic${quote}`)
}

const text = (source: string | Uint8Array): string =>
  typeof source === 'string' ? source : new TextDecoder().decode(source)

const inlineModule = /<script type="module">([\s\S]*?)<\/script>/g

/**
 * Legt jedes eingebettete Modulskript gepackt in die Seite (gzip, base64); ein kleines Skript entpackt es beim Öffnen mit
 * `DecompressionStream` und hängt es als Modul an. Das Skript macht fast die ganze Datei aus und schrumpft so auf etwa
 * ein Drittel; Schriften und Bilder (schon gepackt) bleiben, wie sie sind.
 */
export function packScripts(html: string): string {
  return html.replace(inlineModule, (_tag, code: string) => {
    const packed = gzipSync(Buffer.from(code, 'utf8'), { level: 9 }).toString('base64')
    return (
      '<script type="module">' +
      `const bytes=Uint8Array.from(atob("${packed}"),(c)=>c.charCodeAt(0));` +
      'const code=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();' +
      'const script=document.createElement("script");script.type="module";script.textContent=code;document.body.append(script)' +
      '</script>'
    )
  })
}

/** Das Vite-Plugin: nur im Build, schreibt `clickdummy.html` und sonst nichts. */
export function singleFile(): Plugin {
  return {
    name: 'minimap-clickdummy-single-file',
    apply: 'build',
    enforce: 'post',
    config: () => ({
      base: './',
      build: {
        // Schriften und Bilder als data:-Adresse, ein Skript und ein Stylesheet ohne Vorladen.
        assetsInlineLimit: () => true,
        cssCodeSplit: false,
        modulePreload: false,
        chunkSizeWarningLimit: Number.POSITIVE_INFINITY,
        rolldownOptions: { output: { codeSplitting: false } }
      },
      worker: { format: 'iife', rolldownOptions: { output: { codeSplitting: false } } }
    }),
    transform: (code) => (code.includes('Worker(') ? classicWorkers(code) : undefined),
    // Nach Vite: Erst dann sind Platzhalter wie `__VITE_PRELOAD__` im Skript ersetzt.
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const page = bundle['index.html']
        if (page?.type !== 'asset') return this.error('Der Clickdummy-Build hat keine index.html.')
        const files: Record<string, string> = {}
        for (const [fileName, output] of Object.entries(bundle)) {
          if (fileName === 'index.html') continue
          files[fileName] = output.type === 'chunk' ? output.code : text(output.source)
          delete bundle[fileName]
        }
        delete bundle['index.html']
        const inlined = inlineBundle(text(page.source), files)
        if (inlined.leftovers.length > 0) {
          return this.error(`Nicht in clickdummy.html eingelegt: ${inlined.leftovers.join(', ')}`)
        }
        this.emitFile({ type: 'asset', fileName: 'clickdummy.html', source: packScripts(inlined.html) })
      }
    }
  }
}
