// Sagt, wo das Programm des gebauten Pakets liegt (security/08), und prüft den Stand von node-pty darin.
// Rein bis auf das Lesen der Dateien, damit ein Test es ohne Paket prüft.
import { execFileSync } from 'node:child_process'
import { closeSync, existsSync, openSync, readFileSync, readSync } from 'node:fs'
import { join, posix } from 'node:path'

/** Das Windows-Paket muss genau das für die Terminals gebaute Addon enthalten. */
export function jobObjectProblem(packaged, built) {
  if (!existsSync(packaged)) return `Im Paket fehlt das Addon für das Job-Objekt: ${packaged}`
  if (!existsSync(built)) return `Das Addon für den Vergleich fehlt: ${built}`
  if (!readFileSync(packaged).equals(readFileSync(built))) return `Das Addon im Paket weicht von ${built} ab`
  return undefined
}

/** Das ausführbare Programm in der entpackten macOS-App (`Minimap.app`); Pfad nach macOS-Regeln, auch wenn der Test anderswo läuft. */
export function macProgramPath(app, productName = 'Minimap') {
  return posix.join(app, 'Contents', 'MacOS', productName)
}

/**
 * Der Fehler, wenn node-pty im Paket (Ordner `nodePty`) nicht die Version aus
 * package.json hat (`wanted`); sonst `undefined`.
 */
export function nodePtyVersionProblem(nodePty, wanted) {
  const packagedFile = join(nodePty, 'package.json')
  const packaged = existsSync(packagedFile) ? JSON.parse(readFileSync(packagedFile, 'utf8')).version : undefined
  if (packaged === wanted) return undefined
  return `node-pty im Paket ist ${packaged ?? 'nicht vorhanden'}, package.json legt ${wanted} fest`
}

/**
 * Der Fehler, wenn ripgrep (suche/06) im Paket nicht außerhalb des asar-Archivs
 * liegt: `resources` ist der Ordner mit `app.asar`, `target` etwa `win32-x64`;
 * sonst `undefined`. Aus dem Archiv heraus startet kein Programm.
 */
export function ripgrepProblem(resources, target) {
  const program = ripgrepProgram(resources, target)
  return existsSync(program) ? undefined : `Im Paket fehlt ripgrep: ${program}`
}

/** Wo `@vscode/ripgrep` das Programm im Paket sucht (`rgPath`, umgebogen nach `app.asar.unpacked`). */
export function ripgrepProgram(resources, target) {
  const binary = target.startsWith('win32-') ? 'rg.exe' : 'rg'
  return join(resources, 'app.asar.unpacked', 'node_modules', '@vscode', `ripgrep-${target}`, 'bin', binary)
}

/**
 * Der Fehler, wenn das ripgrep im Paket nicht läuft (suche/06): `rg --version`
 * muss mit „ripgrep “ beginnen. Ein Programm für ein anderes System
 * (`target` gegen `host`) startet hier nicht; dann `undefined`.
 */
export function ripgrepRunProblem(program, target, run = versionOf, host = `${process.platform}-${process.arch}`) {
  if (target !== host || !existsSync(program)) return undefined
  try {
    const output = run(program)
    return output.startsWith('ripgrep ') ? undefined : `ripgrep im Paket meldet keine Version: ${output.slice(0, 200)}`
  } catch (error) {
    return `ripgrep im Paket startet nicht: ${program} (${error instanceof Error ? error.message : String(error)})`
  }
}

function versionOf(program) {
  return execFileSync(program, ['--version'], { encoding: 'utf8', timeout: 10_000 })
}

/** Außerhalb des Archivs müssen Programm und Hinweis zur mitgelieferten Laufzeit liegen. */
export function inboxPackageProblems(resources, program) {
  return [join(resources, 'bin', program), join(resources, 'licenses', 'Node-26.15.0.txt')]
    .filter((path) => !existsSync(path))
    .map((path) => 'Im Paket fehlt ' + path)
}

/** Der Fehler, wenn im Archiv die Handyseite von Remote Control oder ihr Skript und Stil fehlt; sonst `undefined`. */
export function phonePageProblem(resources) {
  const archive = join(resources, 'app.asar')
  let page
  try {
    page = asarHeader(archive).files?.out?.files?.phone?.files
  } catch {
    return `${archive} ist nicht lesbar`
  }
  const assets = Object.keys(page?.assets?.files ?? {})
  const complete = page?.['index.html'] && ['.js', '.css'].every((kind) => assets.some((name) => name.endsWith(kind)))
  return complete ? undefined : `In ${archive} fehlt die Handyseite (out/phone)`
}

/** Das Verzeichnis eines asar-Archivs: Nach vier Zahlen, die letzte ist seine Länge, steht es als JSON am Anfang. */
function asarHeader(archive) {
  const file = openSync(archive, 'r')
  try {
    const sizes = Buffer.alloc(16)
    readSync(file, sizes, 0, 16, 0)
    const json = Buffer.alloc(sizes.readUInt32LE(12))
    readSync(file, json, 0, json.length, 16)
    return JSON.parse(json.toString('utf8'))
  } finally {
    closeSync(file)
  }
}
