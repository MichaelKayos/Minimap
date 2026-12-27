import { describe, expect, it } from 'vitest'
import { maskSensitive, sensitiveCause } from '@src/shared/work-contexts/sensitive-text'
import type { ExchangeMaterial } from '@src/shared/work-contexts/exchange'

// Vor dem Markdown-Export (Ticket 67.2): Zugangsdaten und interne Pfade im Eintragstext verlassen den
// Bestand nicht. Der Grund kommt aus einer geschlossenen Menge, der gefundene Wert nie.

const posix = { root: '/home/ana/projekt', internal: ['/home/ana', '/home/ana/.config/Minimap'] }
const windows = {
  root: 'C:\\Projects\\Minimap',
  internal: ['C:\\Users\\Ana', 'C:\\Users\\Ana\\AppData\\Roaming\\Minimap']
}

describe('Zugangsdaten im Eintragstext', () => {
  it.each([
    ['GitHub-Token', 'Token ghp_' + 'a'.repeat(36) + ' im CI'],
    ['feingranularer GitHub-Token', 'github_pat_' + 'A1b2'.repeat(10)],
    ['Anthropic-Schlüssel', 'Schlüssel sk-ant-api03-' + 'x'.repeat(40)],
    ['OpenAI-Schlüssel', 'OPENAI sk-proj-' + 'Y'.repeat(40)],
    ['AWS-Zugangsschlüssel', 'AKIAIOSFODNN7EXAMPLE'],
    ['Slack-Token', 'xoxb-123456789012-abcdefghij'],
    ['Google-API-Schlüssel', 'AIza' + 'b'.repeat(35)],
    ['privater Schlüssel', '-----BEGIN OPENSSH PRIVATE KEY-----'],
    ['JWT', 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'],
    ['Zuweisung', 'api_key = 9f8e7d6c5b4a3210'],
    ['Passwort', 'Passwort: Sommer2026!x'],
    ['Zugang in der Adresse', 'https://ana:geheim123@example.com/repo.git'],
    ['Bearer', 'Authorization: Bearer abcdefghijklmnopqrstuvwxyz012345']
  ])('erkennt %s', (_name, text) => {
    expect(sensitiveCause(text, posix)).toBe('credential')
  })

  it('lässt gewöhnlichen Text, Kennungen und Hashes stehen', () => {
    for (const text of [
      'Token-Grenze in der Kontextanzeige prüfen',
      'Commit 1d348cd70 und Ticket 67',
      'Passwortfeld der Anmeldung gestalten',
      'sk-Taste im Menü',
      'https://example.com/docs/api'
    ])
      expect(sensitiveCause(text, posix)).toBeUndefined()
  })
})

describe('Interne Pfade im Eintragstext', () => {
  it('erkennt Profil- und Nutzerdatenpfade unter POSIX und Windows, auch mit anderem Trenner', () => {
    expect(sensitiveCause('Log unter /home/ana/.config/Minimap/logs', posix)).toBe('internal-path')
    expect(sensitiveCause('siehe C:\\Users\\Ana\\Desktop\\notiz.txt', windows)).toBe('internal-path')
    expect(sensitiveCause('siehe c:/users/ana/AppData/Roaming/Minimap', windows)).toBe('internal-path')
    expect(sensitiveCause('~/.ssh/config', posix)).toBe('internal-path')
  })

  it('erkennt absolute Pfade außerhalb des Projekts, nicht aber relative oder im Projekt', () => {
    expect(sensitiveCause('Kopie in /var/tmp/export.md', posix)).toBe('internal-path')
    expect(sensitiveCause('Kopie in D:\\Backup\\export.md', windows)).toBe('internal-path')
    expect(sensitiveCause('Freigabe \\\\server\\team\\plan.md', windows)).toBe('internal-path')
    expect(sensitiveCause('Datei src/main/app/compose.ts', posix)).toBeUndefined()
    expect(sensitiveCause('Datei C:\\Projects\\Minimap\\src\\main.ts', windows)).toBeUndefined()
    expect(sensitiveCause('und/oder, 1/2, Ein/Aus', posix)).toBeUndefined()
    expect(sensitiveCause('Route /api/v1/items', posix)).toBeUndefined()
  })

  it('nennt Zugangsdaten vor Pfaden', () => {
    expect(sensitiveCause('/var/tmp/.env mit api_key=9f8e7d6c5b4a3210', posix)).toBe('credential')
  })
})

describe('Ausschluss im Material des Exports', () => {
  const material: ExchangeMaterial = {
    title: 'Export',
    revision: 3,
    sections: [
      {
        section: 'notes',
        kind: 'notes',
        entries: [
          { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', text: 'Token ghp_' + 'a'.repeat(36) },
          { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a02', text: 'Notiz ohne Geheimnis' }
        ]
      },
      {
        section: 'tests',
        kind: 'tests',
        entries: [{ id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a03', text: 'Bericht in /home/ana/tmp/out.txt' }]
      }
    ],
    withheld: []
  }

  it('nimmt betroffene Einträge heraus und nennt nur Kennung, Abschnitt und Grund', () => {
    const masked = maskSensitive(material, posix)
    expect(masked.sections).toEqual([{ ...material.sections[0], entries: [material.sections[0]!.entries[1]] }])
    expect(masked.masked).toEqual([
      { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a01', section: 'notes', cause: 'credential' },
      { id: '5d0f2a52-35a1-4d5e-9a3b-2f4f0b0c1a03', section: 'tests', cause: 'internal-path' }
    ])
    // Ein so geleerter Abschnitt bleibt zulässig: Der Abgleich kennt seine Kennung weiter (Ticket 68).
    expect(masked.empty).toEqual(['tests'])
    expect(JSON.stringify(masked)).not.toContain('ghp_')
    expect(JSON.stringify(masked)).not.toContain('/home/ana')
  })

  it('lässt ein Material ohne Fund unverändert', () => {
    const clean = {
      ...material,
      sections: [{ ...material.sections[0]!, entries: [material.sections[0]!.entries[1]!] }]
    }
    expect(maskSensitive(clean, posix)).toBe(clean)
  })
})
