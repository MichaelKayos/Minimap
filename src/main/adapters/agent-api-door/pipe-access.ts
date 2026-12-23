/**
 * Die Zugriffsliste der Tür unter Windows (agenten-zugriff/16.4, Nachtrag zu ADR 0024). `net` von Node legt die Pipe
 * mit der Vorgabe von Windows an: Lesen für Everyone und ANONYMOUS LOGON, ohne `PIPE_REJECT_REMOTE_CLIENTS`, und kann
 * keine eigene setzen; AF_UNIX gibt es unter Windows in libuv nicht. Darum setzt gleich nach dem Lauschen ein kurzer
 * Lauf von Windows PowerShell (.NET `PipeSecurity`, ohne natives Modul) die Liste neu, geschützt vor Vererbung:
 * volles Recht nur für das eigene Konto, Verbot für NETWORK (S-1-5-2), also auch für das eigene Konto über das Netz.
 * Die Liste gilt für die ganze Pipe, auch für Instanzen, die libuv danach anlegt (gemessen 2026-12-21).
 *
 * Der Lauf liest die Liste zurück; die App prüft sie (`isOwnerOnly`) an SIDs, nicht an Namen (die Namen der Konten
 * sind übersetzt). Scheitert etwas, gilt die Tür als nicht offen (scheitert geschlossen), nie als halb geschützt.
 */
import { execFile } from 'node:child_process'
import { join } from 'node:path'

/** Macht die Pipe unter `address` nur dem eigenen Konto zugänglich; `false`, wenn das nicht nachweislich gelang. */
export type PipeAccess = (address: string) => Promise<boolean>

/** Führt Windows PowerShell mit einem Skript aus; die Ausgabe auf stdout, oder `undefined` bei Fehler oder Frist. */
type RunPowerShell = (script: string) => Promise<string | undefined>

const PIPE_ADDRESS = /^\\\\\.\\pipe\\(minimap-[a-z-]+-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/
const SID = /^S-1-\d+(-\d+)+$/
/** Volles Recht auf eine Pipe, wie .NET (`PipeAccessRights.FullControl`) und SDDL es schreiben. */
const FULL = new Set(['FA', '0x1f019f', '0x1f01ff'])
const NETWORK = new Set(['NU', 'S-1-5-2'])

/** Der Name der Pipe aus einer Adresse der Tür, oder `undefined`, wenn sie nicht so aussieht. */
export function pipeNameOf(address: string): string | undefined {
  return PIPE_ADDRESS.exec(address)?.[1]
}

/**
 * Ist die Zugriffsliste (SDDL, nur `D:`) vor Vererbung geschützt und hat genau zwei Einträge: Verbot für NETWORK und
 * volles Recht für `user`? Jede andere Form gilt als nicht geschützt.
 */
export function isOwnerOnly(sddl: string, user: string): boolean {
  if (!SID.test(user)) return false
  const match = /^D:P((?:\([^()]*\))+)$/.exec(sddl.trim())
  if (!match?.[1]) return false
  const aces = match[1]
    .slice(1, -1)
    .split(')(')
    .map((ace) => ace.split(';'))
  if (aces.length !== 2) return false
  const [deny, allow] = aces
  const plain = (ace: string[] | undefined) => ace?.length === 6 && ace[1] === '' && ace[3] === '' && ace[4] === ''
  return (
    plain(deny) &&
    plain(allow) &&
    deny?.[0] === 'D' &&
    NETWORK.has(deny[5] ?? '') &&
    FULL.has(deny[2] ?? '') &&
    allow?.[0] === 'A' &&
    allow[5] === user &&
    FULL.has(allow[2] ?? '')
  )
}

/** Die Ausgabe des Laufs: erste Zeile die SID des Kontos, zweite die zurückgelesene Liste. */
export function confirmsOwnerOnly(output: string | undefined): boolean {
  if (output === undefined) return false
  const [user = '', sddl = '', ...rest] = output.trim().split(/\r?\n/)
  return rest.length === 0 && isOwnerOnly(sddl, user.trim())
}

/**
 * Das Skript für eine Pipe: verbindet sich als Client mit dem Recht, die Liste zu ändern (der Besitzer darf das), setzt
 * sie und gibt SID und Liste aus. Der Name ist geprüft (`pipeNameOf`), er enthält kein Zeichen, das PowerShell deutet.
 */
export function ownerOnlyScript(name: string): string {
  return [
    "$ErrorActionPreference = 'Stop'",
    "$rights = [System.IO.Pipes.PipeAccessRights]'ReadData, WriteData, ReadAttributes, ReadPermissions, ChangePermissions'",
    `$pipe = New-Object System.IO.Pipes.NamedPipeClientStream('.', '${name}', $rights, 'None', 'Identification', 'None')`,
    '$pipe.Connect(5000)',
    'try {',
    '  $me = [System.Security.Principal.WindowsIdentity]::GetCurrent().User',
    "  $network = New-Object System.Security.Principal.SecurityIdentifier('S-1-5-2')",
    '  $security = New-Object System.IO.Pipes.PipeSecurity',
    '  $security.SetAccessRuleProtection($true, $false)',
    "  $security.AddAccessRule((New-Object System.IO.Pipes.PipeAccessRule($network, 'FullControl', 'Deny')))",
    "  $security.AddAccessRule((New-Object System.IO.Pipes.PipeAccessRule($me, 'FullControl', 'Allow')))",
    '  $pipe.SetAccessControl($security)',
    '  $acl = $pipe.GetAccessControl()',
    "  $sddl = $acl.GetSecurityDescriptorSddlForm('Access')",
    // SDDL kürzt den lokalen Administrator als LA ab. Nur die tatsächlich hinterlegte SID
    // der zweiten ACE einsetzen. Die Prüfung gegen das laufende Konto bleibt unverändert.
    "  if ($sddl.EndsWith(';;;LA)')) {",
    '    $raw = [System.Security.AccessControl.RawSecurityDescriptor]::new($acl.GetSecurityDescriptorBinaryForm(), 0)',
    '    $trustee = $raw.DiscretionaryAcl[1].SecurityIdentifier.Value',
    "    $sddl = $sddl.Replace(';;;LA)', ';;;' + $trustee + ')')",
    '  }',
    '  [Console]::Out.Write($me.Value + [char]10 + $sddl)',
    '} finally { $pipe.Dispose() }'
  ].join('\n')
}

/** So lange darf der Lauf dauern; der erste Start von PowerShell braucht unter Last einige Sekunden. */
const WITHIN_MS = 20_000

/** Windows PowerShell aus dem Systemordner, ohne Profil, ohne Rückfrage, das Skript kodiert (kein Quoting). */
export const windowsPowerShell: RunPowerShell = (script) =>
  new Promise((done) => {
    const root = process.env['SystemRoot'] || 'C:\\Windows'
    const program = join(root, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    const encoded = Buffer.from(script, 'utf16le').toString('base64')
    execFile(
      program,
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
      { windowsHide: true, timeout: WITHIN_MS, encoding: 'utf8' },
      (error, stdout) => done(error ? undefined : stdout)
    )
  })

/** Die Zugriffsliste nur für das eigene Konto, gesetzt und nachgeprüft (`run` für Tests). */
export function ownerOnlyPipeAccess(run: RunPowerShell = windowsPowerShell): PipeAccess {
  return async (address) => {
    const name = pipeNameOf(address)
    if (name === undefined) return false
    return confirmsOwnerOnly(await run(ownerOnlyScript(name)).catch(() => undefined))
  }
}
