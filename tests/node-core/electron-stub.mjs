// Ersatz für das Modul `electron` im Lauf `kern` (run.mjs): `provided` ist die Liste der Glieder, die der Kern ohne
// Fenster berühren darf, je mit der Antwort, die auch eine Hülle unter reinem Node gäbe. Jedes andere Glied antwortet mit
// einem Aufzeichner, damit der Lauf alle auf einmal nennt; er scheitert dann am Ende.
//
// Wer hier etwas ergänzt, sagt damit: Ein Kern unter Node hätte das selbst. Was ein Fenster, die Zwischenablage oder das
// Betriebssystem braucht, gehört stattdessen hinter einen Port (docs/architecture.md, „Zielarchitektur“).
import { appendFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const profile = process.env.NODE_CORE_PROFILE
const report = process.env.NODE_CORE_REPORT
if (!profile || !report) throw new Error('NODE_CORE_PROFILE und NODE_CORE_REPORT fehlen: Start nur über start.mjs.')

const noted = new Set()
/** Schreibt jede erste Berührung sofort: Auch nach einem Absturz ist die Liste da. */
export function note(path, known = false) {
  if (noted.has(path)) return
  noted.add(path)
  appendFileSync(report, JSON.stringify({ path, known }) + '\n')
}

function folder(name) {
  const path = join(profile, name === 'userData' ? '' : name)
  mkdirSync(path, { recursive: true })
  return path
}

const provided = {
  app: {
    isPackaged: false,
    // Das Dock gibt es nur unter macOS.
    dock: undefined,
    getPath: folder,
    getAppPath: () => process.cwd(),
    getVersion: () => '0.0.0-kern',
    getPreferredSystemLanguages: () => ['de-DE'],
    isReady: () => true,
    whenReady: () => Promise.resolve(),
    on() {},
    removeListener() {},
    exit: (code = 0) => process.exit(code)
  },
  // Ohne Fenster gibt es keine.
  BrowserWindow: { getAllWindows: () => [], getFocusedWindow: () => null }
}

/** `quiet` unter dem Ergebnis eines unbekannten Aufrufs: Der Aufruf steht schon in der Liste. */
function recorder(path, known = {}, quiet = false) {
  const touch = (child, isKnown) => {
    if (!quiet) note(child, isKnown)
  }
  return new Proxy(function () {}, {
    get(_target, prop) {
      if (prop === 'then' || typeof prop === 'symbol') return undefined
      const isKnown = Object.hasOwn(known, prop)
      touch(`${path}.${prop}`, isKnown)
      return isKnown ? known[prop] : recorder(`${path}.${prop}`, {}, quiet)
    },
    set(_target, prop) {
      touch(`${path}.${String(prop)} =`, false)
      return true
    },
    apply() {
      // Ein Glied steht schon seit dem Lesen in der Liste, ein ganzes Modul noch nicht.
      if (!noted.has(path)) touch(`${path}()`, false)
      return recorder(path, {}, true)
    },
    construct() {
      touch(`new ${path}`, false)
      return recorder(path, {}, true)
    }
  })
}

const members = new Map()
/** Das Glied `name` von `electron`, für jeden Importeur dasselbe. */
export function member(name) {
  const known = Object.hasOwn(provided, name) ? provided[name] : {}
  if (!members.has(name)) members.set(name, recorder(name, known))
  return members.get(name)
}
