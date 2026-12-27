// Die reinen Teile des Paketbaus im Workflow (release-workflow/02, 06): Version des
// Test-Builds oder der Beta, Aufruf von electron-builder, Name des abgelegten Pakets und sein
// Fund in dist/. Ergebnisse statt Ausnahmen: `{ problem }` mit deutscher Meldung.

const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/
const SHA = /^[0-9A-Za-z]{1,40}$/
const FLAGS = new Set(['--version', '--sha', '--out'])
const COMMIT = /^[0-9a-f]{7,40}$/i

/** Je System: was electron-builder baut, woran das Paket in dist/ zu erkennen ist und wie es abgelegt heißt. */
const TARGETS = {
  win32: {
    builder: ['--win', 'nsis', '--x64'],
    extension: '.exe',
    fileName: (version, sha) => `Minimap-Setup-${version}-${sha}-x64.exe`
  },
  darwin: {
    builder: ['--mac', 'zip', '--arm64'],
    extension: '.zip',
    fileName: (version, sha) => `Minimap-${version}-${sha}-arm64-mac.zip`
  },
  linux: {
    builder: ['--linux', 'AppImage', '--x64'],
    extension: '.AppImage',
    fileName: (version, sha) => `Minimap-${version}-${sha}-x86_64.AppImage`
  }
}

/**
 * Die Arten des Laufs (Eingabe `art` von pakete.yml), ihr Kürzel in der Version und ihr Wort im
 * Titel: Test-Build `-ci.<Lauf>` (Entscheidung 7), Beta-Release `-beta.<Lauf>` (Entscheidung 20).
 */
const KINDS = new Map([
  ['Test-Build', { kind: 'ci', label: 'Test-Build' }],
  ['Beta-Release', { kind: 'beta', label: 'Beta' }]
])
const LABELS = new Map([...KINDS.values()].map(({ kind, label }) => [kind, label]))
const RELEASE = /^\d+\.\d+\.\d+$/

/** Die Art des Laufs aus der Eingabe `art`; ein Lauf ohne Eingabe ist ein Test-Build. */
export function runKind(art) {
  const found = KINDS.get(art || 'Test-Build')
  return found ? { kind: found.kind } : { problem: `Unbekannte Art des Laufs: ${art}` }
}

/**
 * Die Version des Pakets: `<Version aus package.json>-<Art>.<Laufnummer>`, Art `ci` (Test-Build) oder
 * `beta`. Eine Beta braucht in package.json eine Version ohne Vorabteil, sonst hieße sie 0.3.0-beta.1-beta.7.
 */
export function ciVersion(packageVersion, runNumber, kind = 'ci') {
  if (!SEMVER.test(String(packageVersion)))
    return { problem: `Die Version aus package.json ist kein SemVer: ${packageVersion}` }
  if (!/^\d+$/.test(String(runNumber ?? ''))) return { problem: `Die Laufnummer ist keine ganze Zahl: ${runNumber}` }
  if (!LABELS.has(kind)) return { problem: `Unbekannte Art des Laufs: ${kind}` }
  if (kind === 'beta' && !RELEASE.test(packageVersion))
    return { problem: `Eine Beta braucht in package.json eine Version ohne Vorabteil: ${packageVersion}` }
  return { version: `${packageVersion}-${kind}.${Number(runNumber)}` }
}

/**
 * Die Ausgaben des Jobs `version` für `$GITHUB_OUTPUT`: Art, Version, Basis aus package.json, Laufnummer,
 * kurzer SHA (7 Zeichen) und Titel des Releases, etwa „Minimap 0.1.0 Beta 7 (9da0949)“ (Entscheidung 21).
 */
export function ciOutputs(packageVersion, runNumber, commit, art) {
  const kind = runKind(art)
  if ('problem' in kind) return kind
  const version = ciVersion(packageVersion, runNumber, kind.kind)
  if ('problem' in version) return version
  if (!COMMIT.test(commit ?? '')) return { problem: `Der Commit ist kein SHA: ${commit}` }
  const [run, sha] = [Number(runNumber), commit.slice(0, 7)]
  const title = `Minimap ${packageVersion} ${LABELS.get(kind.kind)} ${run} (${sha})`
  const outputs = { kind: kind.kind, version: version.version, base: packageVersion, run, sha, title }
  return {
    text: Object.entries(outputs)
      .map(([key, value]) => `${key}=${value}\n`)
      .join('')
  }
}

/** Liest `--version <v>`, `--sha <kurzer SHA>` und `[--out <Ordner>]`. */
export function parseCiArgs(argv) {
  const flags = readFlags(argv)
  if ('problem' in flags) return flags
  if (!SEMVER.test(flags['--version'] ?? ''))
    return { problem: `Die Version fehlt oder ist kein SemVer: ${flags['--version']}` }
  if (!SHA.test(flags['--sha'] ?? '')) return { problem: `Der kurze SHA fehlt oder ist ungültig: ${flags['--sha']}` }
  return { version: flags['--version'], sha: flags['--sha'], out: flags['--out'] ?? 'artifacts/pakete' }
}

function readFlags(argv) {
  const flags = {}
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, value] = [argv[i], argv[i + 1]]
    if (!FLAGS.has(flag)) return { problem: `Unbekannte Angabe: ${flag}` }
    if (value === undefined || value.startsWith('--')) return { problem: `${flag} braucht einen Wert.` }
    flags[flag] = value
  }
  return flags
}

/** Die Argumente für electron-builder: nur das Paket zum Installieren, Version nur für den Bau, nichts veröffentlichen. */
export function builderArgs(platform, version) {
  const target = TARGETS[platform]
  if (!target) return undefined
  return [...target.builder, '--publish', 'never', `-c.extraMetadata.version=${version}`]
}

/** Der Name, unter dem das Paket abgelegt wird: mit Version und kurzem SHA, ohne Leerzeichen. */
export function packageFileName(platform, version, sha) {
  return TARGETS[platform].fileName(version, sha)
}

/** Das gebaute Paket unter den Dateinamen in dist/: die Endung des Systems und genau diese Version. */
export function builtPackage(names, platform, version) {
  const { extension } = TARGETS[platform]
  const exact = new RegExp(`(?<![0-9.])${version.replaceAll('.', '\\.')}(?![0-9])`)
  const found = names.filter((name) => name.endsWith(extension) && exact.test(name))
  if (found.length === 1) return { name: found[0] }
  if (found.length === 0) return { problem: `In dist/ liegt kein ${extension}-Paket mit Version ${version}.` }
  return { problem: `In dist/ liegen mehrere ${extension}-Pakete mit Version ${version}: ${found.join(', ')}` }
}
