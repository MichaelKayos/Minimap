/**
 * Die Version eines Releases und der Name seiner Datei (D4, Festlegung 5). Ohne den YAML-Leser, damit auch die
 * Oberfläche eine Version prüfen kann.
 */

const MAX_VERSION = 100

/** Ein Teil der Vorab-Kennung: eine Zahl ohne führende Null oder ein Wort mit mindestens einem Buchstaben oder `-`. */
const PRERELEASE_PART = String.raw`(?:0|[1-9]\d*|\d*[A-Za-z-][\dA-Za-z-]*)`
const VERSION = new RegExp(
  String.raw`^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}(?:-${PRERELEASE_PART}(?:\.${PRERELEASE_PART})*)?$`
)

/** Ob `value` eine Version nach SemVer 2.0.0 ist, ohne `v` und ohne Build-Metadaten (Festlegung 5). */
export const isReleaseVersion = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= MAX_VERSION && VERSION.test(value)

/** Der Name der Datei zu einer Version (D4). */
export const releaseFileName = (version: string): string => `${version}.md`

/** Der Dateiname ohne `.md`: die Version, wenn die Datei richtig heißt. */
export const versionOfFile = (fileName: string): string => fileName.replace(/\.md$/i, '')
