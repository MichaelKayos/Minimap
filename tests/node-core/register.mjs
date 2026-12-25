// Lenkt im Lauf `kern` jeden Import von `electron` auf electron-stub.mjs um (`node --import`). Der Ersatz kennt alle
// Namen: Ein neuer Import für ein Fenster bricht den Lauf nicht, erst eine Berührung ohne Fenster. Das gilt auch, wenn
// eine Datei `electron` neben ihrem benannten Import mit `import()` oder `createRequire` lädt.
import { readFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

const stub = new URL('./electron-stub.mjs', import.meta.url).href
// Zwei Module, die es nicht als Datei gibt; aus `stub` abgeleitet, damit fallow keine Dateien dahinter sucht. Eigene
// Namen statt einer Abfrage (`?…`): `require` lässt sie weg.
const members = stub.replace('-stub.', '-members.')
const whole = stub.replace('-stub.', '-whole.')
const NAMED_IMPORT = /import\s*\{\s*\w[^}]*\}\s*from\s*["']electron(?:\/[a-z]+)?["']/

/**
 * Die Werte, die `electron` exportiert, aus seinen Typen: Das Paket selbst nennt unter Node nur den Pfad des Programms.
 * Fehlte hier ein Name, bliebe seine Berührung über `import()` unbemerkt; darum bricht eine leere Liste den Lauf ab.
 */
function exportedNames() {
  const types = readFileSync(createRequire(import.meta.url).resolve('electron/electron.d.ts'), 'utf8')
  const block = /^ {2}namespace CrossProcessExports \{$([\s\S]*?)^ {2}\}$/m.exec(types)?.[1] ?? ''
  const names = [...block.matchAll(/^ {4}(?:const|class|function) (\w+)/gm)].map(([, name]) => name)
  if (names.length === 0) throw new Error('electron.d.ts nennt keine Exporte: exportedNames in register.mjs anpassen.')
  return names
}
const exported = exportedNames()

/** Ob die Datei `electron` mit Namen importiert. Ein Anker von `createRequire` muss keine Datei sein: dann nicht. */
function importsNames(url) {
  try {
    return NAMED_IMPORT.test(readFileSync(fileURLToPath(url), 'utf8'))
  } catch {
    return false
  }
}

registerHooks({
  resolve(specifier, context, next) {
    if (!/^electron(\/[a-z]+)?$/.test(specifier)) return next(specifier, context)
    return { url: importsNames(context.parentURL) ? members : whole, format: 'module', shortCircuit: true }
  },
  load(url, context, next) {
    if (url !== members && url !== whole) return next(url, context)
    const source = [
      `import { member, note } from ${JSON.stringify(stub)}`,
      // Ohne benannten Import lädt die Datei das ganze Modul: Schon das lässt den Lauf scheitern.
      ...(url === whole ? [`note('electron als ganzes Modul')`] : []),
      `export default member('default')`,
      ...exported.map((name) => `export const ${name} = member('${name}')`)
    ].join('\n')
    return { format: 'module', source, shortCircuit: true }
  }
})
