// Die reinen Teile der Installation des Windows-Pakets im Workflow
// (release-workflow/02): den Eintrag zum Deinstallieren aus der Ausgabe von
// `reg query` lesen und urteilen, ob Installieren und Deinstallieren taten,
// was sie sollen (Entscheidung 5). Läuft ohne Windows, darum Pfade nach Windows-Regeln.
import { win32 } from 'node:path'
import { parse } from 'yaml'

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const VALUE = /^ {4}(.+?) {4}(REG_[A-Z_]+)(?: {4}(.*))?$/

/** Die Schlüssel aus `reg query <Schlüssel> /s` mit ihren Werten als Text. */
export function uninstallEntries(output) {
  const entries = []
  for (const line of output.split(/\r?\n/)) {
    const [, name, , text = ''] = VALUE.exec(line) ?? []
    const last = entries.at(-1)
    if (name && last) last.values[name] = text
    else if (line.startsWith('HKEY_')) entries.push({ key: line.trim(), values: {} })
  }
  return entries
}

/** Der Eintrag von Minimap: electron-builder schreibt `<productName> <Version>` als Anzeigenamen. */
export function minimapUninstall(entries) {
  return entries.find(({ values }) => /^Minimap( |$)/.test(values.DisplayName ?? ''))
}

/** Die feste GUID des Installers aus dem Text von electron-builder.yml (`nsis.guid`, release-workflow/03). */
export function nsisGuid(builderYaml) {
  const guid = parse(builderYaml)?.nsis?.guid
  if (typeof guid === 'string' && GUID.test(guid)) return { guid }
  return { problem: `In electron-builder.yml steht unter nsis.guid keine GUID: ${guid}` }
}

/**
 * Der Eintrag zum Deinstallieren muss unter der festen GUID liegen: electron-builder nennt den
 * Schlüssel unter `…\Uninstall` nach `nsis.guid`, ohne geschweifte Klammern (NsisTarget, UNINSTALL_APP_KEY).
 */
export function uninstallKeyProblems(entry, guid) {
  const key = (entry?.key ?? '').toLowerCase()
  if (key.endsWith(`\\uninstall\\${guid.toLowerCase()}`)) return []
  return [`Der Eintrag zum Deinstallieren liegt nicht unter der GUID ${guid}: ${entry?.key}`]
}

/** Programm und Argumente für das stille Deinstallieren, dazu der Programmordner, in dem das Programm liegt. */
export function quietUninstall(entry) {
  if (!entry) return { problem: 'In der Registry steht kein Eintrag von Minimap zum Deinstallieren.' }
  const call = entry.values.QuietUninstallString ?? entry.values.UninstallString ?? ''
  const [, program, rest = ''] = /^"([^"]+)"\s*(.*)$/.exec(call) ?? []
  if (!program) return { problem: `Der Eintrag ${entry.key} nennt kein Programm zum Deinstallieren.` }
  // Argumente ohne Anführungszeichen genügen: electron-builder schreibt heute `/currentuser /S`.
  const args = rest.split(/\s+/).filter(Boolean)
  return { program, args: args.includes('/S') ? args : [...args, '/S'], dir: win32.dirname(program) }
}

/** Nach dem Installieren: ein Eintrag im Startmenü, keine Verknüpfung auf dem Schreibtisch. */
export function installProblems({ startMenu, desktop }) {
  const problems = []
  if (!startMenu) problems.push('Der Installer legte keinen Eintrag im Startmenü an.')
  if (desktop) problems.push('Der Installer legte eine Verknüpfung auf dem Schreibtisch an.')
  return problems
}

/**
 * Ist das Deinstallieren fertig? Das Deinstallationsprogramm löscht den
 * Programmordner vor dem Eintrag in der Registry; erst wenn alles weg ist, ist es durch.
 */
export function nothingLeft({ dirLeft, entryLeft, startMenuLeft }) {
  return !dirLeft && !entryLeft && !startMenuLeft
}

/**
 * Nach dem Deinstallieren: Programmordner, Eintrag in der Registry und Eintrag
 * im Startmenü sind weg, Benutzerdaten bleiben (`userDataKept`: eine vorher
 * angelegte Datei darin ist noch da).
 */
export function uninstallProblems({ dirLeft, entryLeft, startMenuLeft, userDataKept }) {
  const problems = []
  if (dirLeft) problems.push('Der Programmordner ist nach dem Deinstallieren noch da.')
  if (entryLeft) problems.push('Der Eintrag in der Registry ist nach dem Deinstallieren noch da.')
  if (startMenuLeft) problems.push('Der Eintrag im Startmenü ist nach dem Deinstallieren noch da.')
  if (!userDataKept) problems.push('Das Deinstallieren hat die Benutzerdaten gelöscht.')
  return problems
}
