// Aus den Originalkomponenten einen Browser-Baustein für die lokale Studio-Probe erstellen.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve, dirname } from 'node:path'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'
import { bundledLanguagesInfo } from 'shiki/langs'
const dir = dirname(fileURLToPath(import.meta.url))
const renderer = resolve(dir, '../../../../../src/renderer/src')
const file = resolve(dir, '../clickdummy.html')
const html = await readFile(file, 'utf8')
// Im Chat wird Markdown synchron gerendert. Die Grammatiken und Formelschriften
// des separaten Datei-Readers würden die eigenständige HTML-Datei verzehnfachen.
const result = await build({
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  plugins: [
    vue(),
    {
      name: 'studio-static',
      enforce: 'pre',
      resolveId(id) {
        if (id === 'shiki/langs') return '\0studio-languages'
        if (id === 'katex/dist/katex.min.css') return '\0studio-empty'
      },
      load(id) {
        if (id === '\0studio-languages')
          return (
            'export const bundledLanguages={},bundledLanguagesInfo=' +
            JSON.stringify(bundledLanguagesInfo.map(({ id, aliases }) => ({ id, aliases })))
          )
        if (id === '\0studio-empty') return 'export default null'
      }
    }
  ],
  define: { __MINIMAP_E2E__: 'false', 'process.env.NODE_ENV': '"production"' },
  resolve: {
    alias: [
      { find: '@render', replacement: renderer },
      {
        find: /^.*\/(app\/api|stores\/(native-chat|environment|markdown-handoff|sessions|git-branch|worktrees)|composables\/(use-open-file|use-native-draft))$/,
        replacement: resolve(dir, 'simulation.js')
      }
    ]
  },
  build: {
    write: false,
    target: 'es2022',
    minify: 'oxc',
    cssCodeSplit: false,
    reportCompressedSize: false,
    lib: { entry: resolve(dir, 'bridge.js'), name: 'StudioNative', formats: ['iife'] },
    rolldownOptions: { output: { codeSplitting: false } }
  }
})
const output = [result].flat().flatMap((r) => r.output)
const scripts = output.filter((x) => x.type === 'chunk')
if (scripts.length !== 1 || scripts[0].imports.length || scripts[0].dynamicImports.length)
  throw Error('Das Skript muss eigenständig sein.')
const css = output
  .filter((x) => x.fileName.endsWith('.css'))
  .map((x) => x.source)
  .join('\n')
const js = scripts[0].code
for (const name of ['NativeTranscript.vue', 'NativeComposer.vue', 'NativeMessage.vue', 'NativeQueue.vue']) {
  if (!Object.keys(scripts[0].modules).some((path) => path.endsWith('/' + name)))
    throw Error('Fehlende Originalkomponente: ' + name)
}
const start = '<!-- StudioNative:start -->',
  end = '<!-- StudioNative:end -->'
const chunk =
  start +
  '\n<style>' +
  css.replace(/<\/style/gi, '<\\/style') +
  '</style>\n<script>' +
  js.replace(/<\/script/gi, '<\\/script') +
  '</script>\n' +
  end
const i = html.indexOf(start),
  j = html.indexOf(end)
if (i < 0 || j < i || !css || !js) throw Error('Einbettung unvollständig')
const next = html.slice(0, i) + chunk + html.slice(j + end.length)
if (process.argv.includes('--check')) {
  if (next !== html) throw Error('Native Chat-Komponenten im Clickdummy neu bauen.')
} else if (next !== html) {
  if ((await readFile(file, 'utf8')) !== html) throw Error('Clickdummy wurde während des Builds geändert.')
  await writeFile(file, next)
}
console.log('Native Komponenten eingebettet', js.length, css.length)
