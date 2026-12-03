import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bundledConptyDll } from './windows-pty-conpty'

describe('mitgeliefertes ConPTY', () => {
  it('liegt in den prebuilds neben conpty.node', () => {
    const packageJson = join('C:', 'app', 'node_modules', 'node-pty', 'package.json')
    expect(bundledConptyDll(packageJson, 'x64')).toBe(
      join('C:', 'app', 'node_modules', 'node-pty', 'prebuilds', 'win32-x64', 'conpty', 'conpty.dll')
    )
  })

  it('liegt in der gepackten App außerhalb des asar-Archivs', () => {
    const packageJson = join('C:', 'Minimap', 'resources', 'app.asar', 'node_modules', 'node-pty', 'package.json')
    expect(bundledConptyDll(packageJson, 'arm64')).toBe(
      join('C:', 'Minimap', 'resources', 'app.asar.unpacked', 'node_modules', 'node-pty', 'prebuilds', 'win32-arm64', 'conpty', 'conpty.dll')
    )
  })
})
