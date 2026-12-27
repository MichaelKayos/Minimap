// Wer das Testprofil noch hält (testarchitektur/86): Startet Minimap nicht, weil eine frühere Instanz mit demselben
// Profil noch läuft, endet der zweite Start still mit Code 0 (Sperre gegen eine zweite Instanz), und Playwright meldet
// nur „Process failed to launch!“. Am 2026-12-19 scheiterten so 115 Fälle hintereinander (testarchitektur/82).
import { execFile } from 'node:child_process'

/**
 * Die Prozesse, deren Befehlszeile das Profil nennt, als `PID Befehlszeile`; leer, wenn keiner oder die Abfrage scheitert.
 * @param {string} profile
 * @returns {Promise<string[]>}
 */
function profileHolders(profile) {
  const [command, args] =
    process.platform === 'win32'
      ? [
          'powershell',
          [
            '-NoProfile',
            '-Command',
            "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like ('*' + $env:MINIMAP_PROFILE_HOLDER + '*') } | ForEach-Object { [string]$_.ProcessId + ' ' + $_.CommandLine }"
          ]
        ]
      : ['ps', ['-eo', 'pid=,args=']]
  return new Promise((done) =>
    execFile(
      command,
      args,
      { env: { ...process.env, MINIMAP_PROFILE_HOLDER: profile }, maxBuffer: 16 * 1024 * 1024 },
      (error, out) =>
        done(
          error
            ? []
            : String(out)
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(
                  (line) =>
                    line.includes(profile) && !line.includes('MINIMAP_PROFILE_HOLDER') && !line.includes('--type=')
                )
        )
    )
  )
}

/**
 * Die PIDs der Apps dieses Laufs, die das Profil noch halten: Prozesse mit genau diesem `--user-data-dir`. Das Profil
 * liegt im temporären Ordner des Laufs, also hat das Gerüst sie selbst gestartet (testarchitektur/96).
 * @param {string} profile
 */
export const profileOwners = async (profile) =>
  (await profileHolders(profile))
    .filter((line) => line.includes(`--user-data-dir=${profile}`))
    .map((line) => Number.parseInt(line, 10))

/**
 * Ergänzt einen gescheiterten Start um die Prozesse, die das Profil noch halten.
 * @param {unknown} error
 * @param {string} profile
 */
export async function explainLaunchFailure(error, profile) {
  if (!(error instanceof Error) || !error.message.includes('Process failed to launch')) return error
  const holders = await profileHolders(profile)
  if (!holders.length) return error
  error.message += `\nEine frühere Instanz hält das Testprofil noch (Sperre gegen eine zweite Instanz):\n${holders
    .map((line) => `  ${line.slice(0, 300)}`)
    .join('\n')}`
  return error
}
