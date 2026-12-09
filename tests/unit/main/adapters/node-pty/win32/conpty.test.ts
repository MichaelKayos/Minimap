import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bundledConpty } from '../../../../../../src/main/adapters/node-pty/win32/conpty'

describe('mitgeliefertes ConPTY', () => {
  it('liegt in den prebuilds neben conpty.node', () => {
    const packageJson = join('C:', 'app', 'node_modules', 'node-pty', 'package.json')
    expect(bundledConpty(packageJson, 'x64').dll).toBe(
      join('C:', 'app', 'node_modules', 'node-pty', 'prebuilds', 'win32-x64', 'conpty', 'conpty.dll')
    )
  })

  it('liegt in der gepackten App außerhalb des asar-Archivs', () => {
    const packageJson = join('C:', 'Minimap', 'resources', 'app.asar', 'node_modules', 'node-pty', 'package.json')
    expect(bundledConpty(packageJson, 'arm64')).toEqual({
      console: join(
        'C:',
        'Minimap',
        'resources',
        'app.asar.unpacked',
        'node_modules',
        'node-pty',
        'prebuilds',
        'win32-arm64',
        'conpty',
        'OpenConsole.exe'
      ),
      dll: join(
        'C:',
        'Minimap',
        'resources',
        'app.asar.unpacked',
        'node_modules',
        'node-pty',
        'prebuilds',
        'win32-arm64',
        'conpty',
        'conpty.dll'
      )
    })
  })
})
