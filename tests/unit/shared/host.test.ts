import { expect, it } from 'vitest'
import { hostInfo } from '../../../src/shared/host'

it('liest die Build-Nummer aus der Windows-Version', () => {
  expect(hostInfo('win32', '10.0.26300')).toEqual({ id: 'win32', windowsBuild: 26300 })
})

it('lässt eine unlesbare Build-Nummer weg, statt eine falsche zu raten', () => {
  expect(hostInfo('win32', '10.0')).toEqual({ id: 'win32' })
})

it('führt alles außer Windows wie bisher als macOS', () => {
  expect(hostInfo('darwin', '15.3')).toEqual({ id: 'darwin' })
})

it('erkennt Linux', () => {
  expect(hostInfo('linux', '6.8.0')).toEqual({ id: 'linux' })
})
