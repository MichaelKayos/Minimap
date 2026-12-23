// Ticket 35: Lokale Adressen, fremde Namen und Zugangsdaten in der Adresse sperren den Netzaufruf, bevor der Host
// ihn vermittelt.
import { describe, expect, it } from 'vitest'
import { isLocalAddress, sameOrigin, targetProblem } from '@src/shared/interactions/network-targets'

describe('Ziele eines Netzaufrufs', () => {
  it('nimmt eine öffentliche https-Adresse an', () => {
    expect(targetProblem('https://api.example.com/v1/stand?x=1')).toBeUndefined()
    expect(targetProblem('https://93.184.216.34/daten')).toBeUndefined()
    expect(targetProblem('https://[2606:2800:220:1::1]/')).toBeUndefined()
  })

  it('lehnt andere Schemata, Zugangsdaten in der Adresse und Unlesbares ab', () => {
    expect(targetProblem('http://api.example.com/')).toBe('invalid')
    expect(targetProblem('file:///etc/passwd')).toBe('invalid')
    expect(targetProblem('https://nutzer:geheim@api.example.com/')).toBe('invalid')
    expect(targetProblem('https://token@api.example.com/')).toBe('invalid')
    expect(targetProblem('kein ziel')).toBe('invalid')
  })

  it('sperrt lokale Namen und lokale Adressen in jeder Schreibung', () => {
    for (const url of [
      'https://localhost/',
      'https://LOCALHOST./',
      'https://app.localhost/',
      'https://drucker.local/',
      'https://dienst.internal/',
      'https://router.home.arpa/',
      'https://intranet/',
      'https://127.0.0.1/',
      'https://2130706433/',
      'https://0x7f.1/',
      'https://10.1.2.3/',
      'https://172.16.0.1/',
      'https://192.168.1.1/',
      'https://169.254.169.254/latest/meta-data',
      'https://100.64.0.1/',
      'https://0.0.0.0/',
      'https://[::1]/',
      'https://[::]/',
      'https://[fe80::1]/',
      'https://[fd00::1]/',
      'https://[::ffff:127.0.0.1]/',
      'https://[::ffff:a9fe:a9fe]/',
      'https://[64:ff9b::a00:1]/'
    ]) {
      expect(targetProblem(url), url).toBe('local')
    }
  })

  it('prüft aufgelöste Adressen; was sich nicht lesen lässt, gilt als lokal', () => {
    expect(isLocalAddress('93.184.216.34')).toBe(false)
    expect(isLocalAddress('2606:2800:220:1:248:1893:25c8:1946')).toBe(false)
    expect(isLocalAddress('127.0.0.53')).toBe(true)
    expect(isLocalAddress('224.0.0.1')).toBe(true)
    expect(isLocalAddress('255.255.255.255')).toBe(true)
    expect(isLocalAddress('2002:7f00:1::')).toBe(true)
    expect(isLocalAddress('fe80::1%eth0')).toBe(true)
    expect(isLocalAddress('999.1.1.1')).toBe(true)
    expect(isLocalAddress('kein-ip')).toBe(true)
  })

  it('vergleicht die Herkunft zweier Adressen', () => {
    expect(sameOrigin('https://api.example.com/a', 'https://api.example.com:443/b?c')).toBe(true)
    expect(sameOrigin('https://api.example.com/a', 'https://evil.example/a')).toBe(false)
    expect(sameOrigin('https://api.example.com/a', 'https://api.example.com:8443/a')).toBe(false)
  })
})
