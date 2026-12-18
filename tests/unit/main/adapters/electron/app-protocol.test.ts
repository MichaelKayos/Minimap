import { readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP_CONTENT_SECURITY_POLICY, appFileOf } from '@src/main/adapters/electron/app-protocol'

const root = '/app/out/renderer'

/** Die Direktiven einer CSP, nach Namen, mit ihren Quellen. */
const directives = (policy: string) =>
  Object.fromEntries(
    policy
      .split(';')
      .map((part) => part.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...sources]) => [name, sources.join(' ')])
  )

/**
 * Was das `<meta>` beim Entwickeln anders braucht als die Kopfzeile, je Direktive mit Grund.
 * Heute nichts: Vite und HMR kommen mit `'self'` aus (der Dev-Server ist `'self'`, auch für `ws:`).
 */
const DEV_ONLY_DIFFERENCES: Record<string, string> = {}
const fileOf = (url: string) => appFileOf(url, root, 'posix')

describe('Schema app:// der Oberfläche (security/06)', () => {
  it('liefert Dateien aus dem Ordner der Oberfläche', () => {
    expect(fileOf('app://minimap/index.html')).toBe(posix.join(root, 'index.html'))
    expect(fileOf('app://minimap/assets/index-abc.js?v=1#x')).toBe(posix.join(root, 'assets/index-abc.js'))
    expect(fileOf('app://minimap/assets/mit%20leer.woff2')).toBe(posix.join(root, 'assets/mit leer.woff2'))
  })

  it('`..` und `%2e%2e` als Abschnitt kürzt schon die Adresse, über die Wurzel hinaus geht es nicht', () => {
    expect(fileOf('app://minimap/../package.json')).toBe(posix.join(root, 'package.json'))
    expect(fileOf('app://minimap/%2e%2e/%2e%2e/package.json')).toBe(posix.join(root, 'package.json'))
    expect(fileOf('app://minimap/%2fetc%2fpasswd')).toBe(posix.join(root, 'etc/passwd'))
  })

  it('liefert nichts außerhalb des Ordners, wenn erst das Dekodieren `../` ergibt', () => {
    expect(fileOf('app://minimap/..%2f..%2fpackage.json')).toBeNull()
    expect(fileOf('app://minimap/assets/..%2f..%2f..%2fetc%2fpasswd')).toBeNull()
  })

  it('unter Windows auch nicht über den umgekehrten Schrägstrich', () => {
    const windowsRoot = 'C:\\Minimap\\resources\\app.asar\\out\\renderer'
    expect(appFileOf('app://minimap/..%5c..%5cpackage.json', windowsRoot, 'win32')).toBeNull()
  })

  it('liefert den Ordner selbst, fremde Ursprünge und Kaputtes nicht', () => {
    expect(fileOf('app://minimap/')).toBeNull()
    expect(fileOf('app://minimap/..%2frenderer')).toBeNull()
    expect(fileOf('app://fremd/index.html')).toBeNull()
    expect(fileOf('file:///app/out/renderer/index.html')).toBeNull()
    expect(fileOf('app://minimap/%E0%A4%A')).toBeNull()
    expect(fileOf('app://minimap/index.html%00.png')).toBeNull()
    expect(fileOf('kein Link')).toBeNull()
  })

  it('das <meta> in index.html hat dieselben Direktiven wie die Kopfzeile, bis auf die genannten Unterschiede', () => {
    const html = readFileSync(join(process.cwd(), 'src/renderer/index.html'), 'utf8')
    const meta = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)?.[1]
    expect(meta).toBeDefined()
    const inMeta = directives(meta!)
    const inHeader = directives(APP_CONTENT_SECURITY_POLICY)
    for (const name of Object.keys(DEV_ONLY_DIFFERENCES)) {
      delete inMeta[name]
      delete inHeader[name]
    }
    expect(inMeta).toEqual(inHeader)
  })

  it('die CSP verbietet Plugins und erlaubt Rahmen nur für die HTML-Vorschau', () => {
    expect(APP_CONTENT_SECURITY_POLICY).toContain("object-src 'none'")
    // http/https nur, damit der Wächter im Hauptprozess einen Link sieht (`preview-frame-guard.ts`).
    expect(APP_CONTENT_SECURITY_POLICY).toContain('frame-src minimap-preview: http: https:')
    expect(APP_CONTENT_SECURITY_POLICY).toContain("default-src 'self'")
  })

  it('Skripte nur von der App und aus den Bündeln der Nutzer-Erweiterungen, ohne inline und eval (erweiterungen/10)', () => {
    expect(directives(APP_CONTENT_SECURITY_POLICY)['script-src']).toBe("'self' minimap-extension:")
  })
})
