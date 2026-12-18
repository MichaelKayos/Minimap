// Windows im Workflow (release-workflow/02, Entscheidungen 5 und 6): Den
// Installer still installieren, die installierte App prüfen und starten, still
// deinstallieren und prüfen, dass Programmordner und Eintrag in der Registry
// weg sind, Benutzerdaten aber bleiben. Der Eintrag zum Deinstallieren muss unter
// der festen GUID aus electron-builder.yml liegen (release-workflow/03). Die Urteile
// stehen in win-install.mjs.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { ciFail, packageScript, report, step } from './ci-steps.mjs'
import { until } from './devtools.mjs'
import {
  installProblems,
  minimapUninstall,
  nothingLeft,
  nsisGuid,
  quietUninstall,
  uninstallEntries,
  uninstallKeyProblems,
  uninstallProblems
} from './win-install.mjs'

/** Ein Ordner aus der Umgebung; fehlt er, zeigen die Pfade ins Leere und die Prüfungen schlagen an. */
const envDir = (name) => process.env[name] ?? ''

const UNINSTALL_KEY = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall'
/**
 * Das Deinstallationsprogramm kopiert sich nach %TEMP% und kehrt sofort zurück;
 * Programmordner, Registry und Startmenü räumt es danach auf. So lange darf es dauern.
 */
const UNINSTALL_TIMEOUT = 120_000

function minimapEntry() {
  const read = spawnSync('reg', ['query', UNINSTALL_KEY, '/s'], { encoding: 'utf8' })
  return minimapUninstall(uninstallEntries(read.stdout ?? ''))
}

/** Verknüpfungen, wie electron-builder sie pro Benutzer anlegt (`shortcutName` ist productName). */
function shortcuts() {
  const startMenu = join(envDir('APPDATA'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Minimap.lnk')
  const desktop = join(envDir('USERPROFILE'), 'Desktop', 'Minimap.lnk')
  return { startMenu: existsSync(startMenu), desktop: existsSync(desktop) }
}

/** Was vom installierten Paket in `dir` noch da ist. */
function leftovers(dir) {
  return { dirLeft: existsSync(dir), entryLeft: minimapEntry() !== undefined, startMenuLeft: shortcuts().startMenu }
}

/** Wartet mit einer Frist für alles, bis nichts mehr da ist; sonst der letzte Stand. */
async function settledLeftovers(dir) {
  return (await until(() => leftovers(dir), nothingLeft, UNINSTALL_TIMEOUT)) ?? leftovers(dir)
}

/**
 * Legt in den Benutzerdaten (`%APPDATA%\Minimap`, userData von Electron) eine
 * Datei an, die das Deinstallieren überstehen muss. Gibt das Aufräumen zurück.
 */
function markUserData() {
  const dir = join(envDir('APPDATA'), 'Minimap')
  const existed = existsSync(dir)
  const marker = join(dir, 'ci-benutzerdaten.txt')
  mkdirSync(dir, { recursive: true })
  writeFileSync(marker, 'Muss das Deinstallieren überstehen.\n')
  const clean = () => rmSync(existed ? marker : dir, { recursive: true, force: true })
  return { kept: () => existsSync(marker), clean }
}

/** Die feste GUID des Installers, gelesen aus electron-builder.yml statt hier ein zweites Mal geschrieben. */
function fixedGuid() {
  const builder = readFileSync(resolve(import.meta.dirname, '..', '..', 'electron-builder.yml'), 'utf8')
  const read = nsisGuid(builder)
  if ('problem' in read) ciFail(read.problem)
  return read.guid
}

export async function verifyWindows(installer) {
  const guid = fixedGuid()
  step('Installer still ausführen (/S)', installer, ['/S'])
  const entry = minimapEntry()
  const uninstall = quietUninstall(entry)
  if ('problem' in uninstall) ciFail(uninstall.problem)
  console.log(`Installiert in ${uninstall.dir}, Eintrag ${entry?.key}`)
  report([...installProblems(shortcuts()), ...uninstallKeyProblems(entry, guid)])
  packageScript('Installierte App prüfen', 'check-win-package.mjs', [uninstall.dir])
  packageScript('Installierte App starten', 'smoke-win-package.mjs', [uninstall.dir])
  const userData = markUserData()
  step('Still deinstallieren', uninstall.program, uninstall.args)
  const found = { ...(await settledLeftovers(uninstall.dir)), userDataKept: userData.kept() }
  userData.clean()
  report(uninstallProblems(found))
  console.log('Installiert, geprüft, gestartet und still deinstalliert; Benutzerdaten blieben.')
}
