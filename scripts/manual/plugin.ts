import { normalizePath, type Plugin } from 'vite'
import { readManual } from './read'

const id = 'virtual:minimap-manual'

/** Medien der App als eigene Dateien (CSP). Nur der statische Clickdummy bettet sie ein. */
export function manualPlugin(inline = false): Plugin {
  let pages: ReturnType<typeof readManual>
  return {
    name: 'minimap-manual',
    buildStart() {
      pages = readManual(process.cwd())
    },
    resolveId(source) {
      return source === id ? '\0' + id : null
    },
    load(source) {
      if (source !== '\0' + id) return null
      const imports: string[] = []
      const assignments: string[] = []
      pages.forEach(({ files }, i) => {
        for (const [language, file] of Object.entries(files)) {
          for (const [address, path] of Object.entries(file.images)) {
            const variable = 'image' + imports.length
            const request = normalizePath(path) + (inline ? '?inline' : '?url&no-inline')
            imports.push('import ' + variable + ' from ' + JSON.stringify(request))
            assignments.push(
              'pages[' + i + '].files.' + language + '.images[' + JSON.stringify(address) + ']=' + variable
            )
          }
        }
      })
      const data = JSON.stringify(pages, (key, value: unknown) => (key === 'images' ? {} : value))
      return [
        ...imports,
        'const pages=JSON.parse(' + JSON.stringify(data) + ')',
        ...assignments,
        'export default pages'
      ].join('\n')
    }
  }
}
