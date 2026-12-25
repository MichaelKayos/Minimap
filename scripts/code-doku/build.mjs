// `npm run code-doku [-- <ordner> …]`: erzeugt die Code-Dokumentation aus den Doc-Kommentaren unter src/ und den Dokumenten
// aus docs/ nach artifacts/code-doku/ (nicht im Repository). Mit Ordnern (`-- src/main/git`) nur diese, als schnelle Vorschau:
// Dann fehlen die Ziele vieler Links, und die Prüfung der Links entfällt. Ohne Ordner endet ein Verweis ins Leere mit Exit 1.
import { cpSync, globSync } from 'node:fs'
import { resolve } from 'node:path'
import { Application, ConsoleLogger, LogLevel, normalizePath } from 'typedoc'
import { codeDoku } from './plugin.mjs'

const root = resolve(import.meta.dirname, '..', '..')
const here = (file) => resolve(import.meta.dirname, file)
const chosen = process.argv.slice(2)
const folders = chosen.length > 0 ? chosen : ['src']
const out = resolve(root, 'artifacts/code-doku')

/** Die Texte der Oberfläche sind Daten: Tausende Einträge ohne Aussage für Leser des Codes. */
const isText = (file) => /^src\/shared\/i18n\/(?:de|en)\//.test(file)
const sources = (extension) =>
  folders
    .flatMap((folder) => globSync(`${folder.replace(/[\\/]+$/, '')}/**/*.${extension}`, { cwd: root }))
    .map((file) => normalizePath(file))
    .filter((file) => !isText(file))

const modules = sources('ts')
if (modules.length === 0) {
  console.error(`Keine TypeScript-Dateien unter: ${folders.join(', ')}`)
  process.exit(2)
}

const blob = `https://github.com/MichaelKayos/Minimap/blob/${process.env['GITHUB_SHA'] ?? 'main'}`
/** Links aus den Dokumenten auf Pfade, die es nicht gibt. */
const broken = []

const app = await Application.bootstrapWithPlugins({
  name: 'Minimap Code-Dokumentation',
  lang: 'de',
  tsconfig: here('tsconfig.json'),
  basePath: resolve(root, 'src'),
  displayBasePath: root,
  entryPoints: modules.map((file) => normalizePath(resolve(root, file))),
  plugin: [codeDoku({ root: normalizePath(root), components: sources('vue'), blob, broken })],
  // Die Typprüfung läuft in `npm run typecheck`; TypeDoc kennt keine .vue-Dateien.
  skipErrorChecking: true,
  excludeExternals: true,
  // Die Typen aus Valibot-Schemas ausgeschrieben wären Hunderte Megabyte; tiefer steht der Name des Typs.
  maxTypeConversionDepth: 2,
  sort: ['source-order'],
  sortEntryPoints: true,
  readme: resolve(root, 'docs/code-doku.md'),
  projectDocuments: [
    'GLOSSARY.md',
    'docs/architecture.md',
    'docs/{breaking-changes,e2e-teststrategie,electron-testing,ereignisse,erweiterungs-api,twelve-factor}.md',
    'docs/howto/*.md',
    'docs/adr/*.md'
  ].map((pattern) => normalizePath(resolve(root, pattern))),
  disableGit: true,
  sourceLinkTemplate: `${blob}/{path}#L{line}`,
  theme: 'minimap',
  router: 'minimap',
  customCss: here('theme.css'),
  customFooterHtml:
    'Erzeugt aus dem Quelltext mit <code>npm run code-doku</code>. Änderungen gehören in den Doc-Kommentar oder nach docs/.',
  hideGenerator: true,
  includeHierarchySummary: false,
  validation: {
    notExported: false,
    invalidLink: chosen.length === 0,
    rewrittenLink: false,
    notDocumented: false,
    unusedMergeModuleWith: true
  },
  highlightLanguages: [
    'bash',
    'css',
    'diff',
    'html',
    'javascript',
    'json',
    'jsonc',
    'markdown',
    'mermaid',
    'powershell',
    'toml',
    'ts',
    'tsx',
    'typescript',
    'vue',
    'yaml'
  ],
  logLevel: LogLevel.Warn
})

/**
 * Meldungen ohne Handlung: Felder aus mehreren Schemas tragen je ihren Kommentar, einer davon genügt. Links auf Pfade
 * ohne eigene Seite schreibt links.mjs um; was es nicht gibt, steht in `broken`.
 */
const QUIET = ['mehrere Deklarationen mit Kommentaren', 'wird daher nicht mit in das Ausgabeverzeichnis kopiert']

class QuietLogger extends ConsoleLogger {
  /** @override @param {string} message @param {Exclude<LogLevel, LogLevel.None>} level */
  log(message, level) {
    if (!QUIET.some((text) => message.includes(text))) super.log(message, level)
  }
}
app.logger = new QuietLogger()
app.logger.level = LogLevel.Warn

const project = await app.convert()
if (!project) process.exit(1)
app.validate(project)
await app.generateDocs(project, out)
cpSync(resolve(root, 'src/renderer/src/assets/fonts'), resolve(out, 'assets/fonts'), { recursive: true })
console.log(`${modules.length} Module: ${normalizePath(out)}/index.html`)
for (const link of broken) console.error(`Link ins Leere: ${link}`)
if (app.logger.hasErrors() || broken.length > 0) process.exit(1)
