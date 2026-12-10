// Die Prüfung der Fuses (technik/102, technik/181): das Urteil über die Ausgabe von `electron-fuses read`, ohne Paket.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { fuseMismatches } from '../../../scripts/lib/fuses.mjs'

/** So gibt `electron-fuses read` die Fuses aus, hier mit allen Werten wie gewollt. */
const wanted = [
  'Fuse Version: v1',
  '  RunAsNode is Disabled',
  '  EnableCookieEncryption is Disabled',
  '  EnableNodeOptionsEnvironmentVariable is Disabled',
  '  EnableNodeCliInspectArguments is Disabled',
  '  EnableEmbeddedAsarIntegrityValidation is Enabled',
  '  OnlyLoadAppFromAsar is Enabled',
  '  LoadBrowserProcessSpecificV8Snapshot is Disabled',
  '  GrantFileProtocolExtraPrivileges is Disabled'
].join('\n')

describe('fuseMismatches', () => {
  it('ist leer, wenn jede Fuse stimmt', () => {
    expect(fuseMismatches(wanted)).toEqual([])
  })

  it('meldet GrantFileProtocolExtraPrivileges, wenn file:// noch Sonderrechte hat (technik/181)', () => {
    const output = wanted.replace(
      'GrantFileProtocolExtraPrivileges is Disabled',
      'GrantFileProtocolExtraPrivileges is Enabled'
    )
    expect(fuseMismatches(output)).toEqual(['Fuse GrantFileProtocolExtraPrivileges ist Enabled, soll Disabled sein'])
  })

  it('meldet eine Fuse, die in der Ausgabe fehlt, als nicht lesbar', () => {
    const output = wanted.replace('  GrantFileProtocolExtraPrivileges is Disabled', '')
    expect(fuseMismatches(output)).toEqual([
      'Fuse GrantFileProtocolExtraPrivileges ist nicht lesbar, soll Disabled sein'
    ])
  })

  it('electron-builder.yml setzt die Fuse, die die Prüfung erwartet', () => {
    const config = readFileSync(join(process.cwd(), 'electron-builder.yml'), 'utf8')
    expect(config).toMatch(/^ {2}grantFileProtocolExtraPrivileges: false$/m)
  })
})
