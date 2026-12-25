import { describe, expect, it } from 'vitest'
import {
  checkedConnection,
  connectionText,
  organizationUrl,
  readConnection,
  sameConnection
} from '@src/shared/azure-devops/connection'

const valid = { organization: 'nordlicht', project: 'Übersicht Süd' }

describe('Verbindung zu Azure DevOps (azure-devops/02)', () => {
  it('nimmt Name und Projekt und baut die Adresse nur aus dem Namen', () => {
    expect(checkedConnection(valid)).toEqual(valid)
    expect(organizationUrl('nordlicht')).toBe('https://dev.azure.com/nordlicht')
  })

  it.each([
    'https://dev.azure.com/nordlicht',
    'dev.azure.com/nordlicht',
    'evil.example',
    'evil.example/nordlicht',
    'nordlicht/../evil',
    'nordlicht@evil.example',
    'nordlicht?x=1',
    'nordlicht#x',
    'nordlicht:443',
    '@C:/geheim.txt',
    '-nordlicht',
    'nordlicht-',
    'nörd',
    'nord licht',
    'nordlicht\n',
    ' nordlicht',
    '',
    'a'.repeat(51)
  ])('weist %j als Organisation ab', (organization) => {
    expect(checkedConnection({ ...valid, organization })).toBeUndefined()
  })

  it.each([
    '@C:/geheim.txt',
    '@/etc/passwd',
    'x=@geheim.txt',
    'a@b',
    'a/b',
    'a\\b',
    'a:b',
    'a"b',
    "a'b",
    'a\nb',
    'a\u0000b',
    'a\u202eb',
    '_intern',
    '.punkt',
    'punkt.',
    ' links',
    'rechts ',
    '',
    'a'.repeat(65)
  ])('weist %j als Projekt ab', (project) => {
    expect(checkedConnection({ ...valid, project })).toBeUndefined()
  })

  it.each(['a', 'Nordlicht 2.0', '-vorn', 'Straße (alt)', '東京', 'a'.repeat(64)])(
    'nimmt %j als Projekt',
    (project) => {
      expect(checkedConnection({ ...valid, project })).toEqual({ ...valid, project })
    }
  )

  it('liest aus der Datei, was es schrieb, auch mit BOM und unbekannten Feldern', () => {
    expect(JSON.parse(connectionText(valid))).toEqual({ version: 1, ...valid })
    expect(readConnection(connectionText(valid))).toEqual(valid)
    expect(readConnection(`\uFEFF${JSON.stringify({ version: 1, ...valid, note: 'x' })}`)).toEqual(valid)
  })

  it.each([
    '',
    'kein json',
    'null',
    JSON.stringify(valid),
    JSON.stringify({ version: 2, ...valid }),
    JSON.stringify({ version: 1, ...valid, organization: 'https://evil.example' }),
    JSON.stringify({ version: 1, ...valid, project: '@C:/geheim.txt' }),
    '<<<<<<< HEAD\n{}\n=======\n{}\n>>>>>>> x'
  ])('eine ungültige Datei ist keine Verbindung: %j', (text) => {
    expect(readConnection(text)).toBeUndefined()
  })

  it('vergleicht Organisation und Projekt, ohne auf Groß- und Kleinschreibung zu achten', () => {
    expect(sameConnection(valid, { ...valid })).toBe(true)
    const loud = { organization: valid.organization.toUpperCase(), project: valid.project.toUpperCase() }
    expect(sameConnection(valid, loud)).toBe(true)
    expect(sameConnection(valid, { ...valid, project: 'Nord' })).toBe(false)
    expect(sameConnection(valid, { ...valid, organization: 'andere' })).toBe(false)
    expect(sameConnection(valid, undefined)).toBe(false)
  })
})
