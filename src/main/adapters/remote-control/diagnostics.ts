import { remotePaths } from '../../../shared/remote'
import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { request } from 'node:https'
import type { RemoteDetails } from '../../../shared/remote'

/** Liest nur Anwendungsregeln des aktiven Profils. Ein fehlender Treffer beweist keine Erreichbarkeit. */
export function firewall(address: string, port: number): Promise<RemoteDetails['firewall']> {
  if (address === '127.0.0.1') return Promise.resolve('unknown')
  const app = process.execPath.replaceAll("'", "''")
  const script = `
 $ErrorActionPreference='Stop'
 $ip=Get-NetIPAddress -IPAddress '${address}'
 $profile=(Get-NetConnectionProfile -InterfaceIndex $ip.InterfaceIndex).NetworkCategory.ToString().Replace('DomainAuthenticated','Domain')
 $rules=Get-NetFirewallApplicationFilter -PolicyStore ActiveStore -Program '${app}' | Get-NetFirewallRule
 foreach($rule in $rules){
   if($rule.Enabled -ne 'True' -or $rule.Direction -ne 'Inbound' -or $rule.Action -ne 'Block'){continue}
   if($rule.Profile -ne 'Any' -and $rule.Profile.ToString() -notmatch $profile){continue}
   $filter=$rule | Get-NetFirewallPortFilter
   if($filter.Protocol -in @('Any','TCP') -and ('Any' -in $filter.LocalPort -or '${port}' -in $filter.LocalPort)){ 'blocked';exit }
 }
 'no-match'`
  return new Promise((resolve) =>
    execFile(
      join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { timeout: 8000, windowsHide: true, maxBuffer: 16384 },
      (error, stdout) => {
        const result = stdout.trim()
        resolve(!error && (result === 'blocked' || result === 'no-match') ? result : 'unknown')
      }
    )
  )
}

export function checkLocal(url: string, cert: string): Promise<boolean> {
  return new Promise((resolve) => {
    const req = request(
      url + remotePaths.health,
      { method: 'HEAD', ca: cert, allowPartialTrustChain: true, agent: false, timeout: 3000 },
      (res) => {
        res.resume()
        resolve(res.statusCode === 204)
      }
    )
    req.once('timeout', () => req.destroy())
    req.once('error', () => resolve(false))
    req.end()
  })
}
