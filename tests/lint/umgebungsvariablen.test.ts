// Umgebungsvariablen nur über den Katalog (architecture/119, Q32): `process.env` meldet ESLint (`processEnv` in
// eslint.config.js) im Hauptprozess und im Preload-Skript außer in den Adaptern und den Lesern des Katalogs
// (`envReaders`); `MINIMAP_*` aus `process.env` meldet `minimapEnv` auch in den Adaptern, außer beim Einzelprogramm
// `inbox` (`envHandoffReaders`). Jeder Fall prüft den Text, als stünde er in der genannten Datei.
import { describe, expect, it } from 'vitest'
import { envHandoffReaders, envReaders } from '../../eslint.config.js'
import { findings, probe } from './proben'

const PROCESS_ENV =
  /^no-restricted-properties: 'process.env' is restricted from being used. process.env nur in den Adaptern/
const MINIMAP_ENV = /^no-restricted-syntax: MINIMAP_\* nicht aus process.env lesen/

const count = async (file: string, code: string, message: RegExp): Promise<number> =>
  (await findings(file, `${code}\n`)).filter((finding) => message.test(finding)).length

describe('Umgebungsvariablen nur über den Katalog', { timeout: 30_000 }, () => {
  it.each([
    "export const home = process.env['HOME']",
    'export const env = { ...process.env }',
    'export const { PATH } = process.env'
  ])('meldet %s mitten im Hauptprozess und im Preload-Skript', async (line) => {
    for (const file of [probe.main, probe.mainRoot, probe.app, probe.ipcRoute, probe.windows, probe.preload]) {
      expect([file, await count(file, line, PROCESS_ENV)]).toEqual([file, 1])
    }
  })

  it('lässt process.env in den Adaptern und bei den Lesern des Katalogs durch', async () => {
    const line = "export const env = { ...process.env, PATH: process.env['PATH'] }"
    for (const file of [probe.platformAdapter, probe.ptyAdapter, probe.electronAdapter, ...envReaders]) {
      expect([file, await count(file, line, PROCESS_ENV)]).toEqual([file, 0])
    }
  })

  it.each([
    "export const language = process.env['MINIMAP_LANGUAGE']",
    'export const level = process.env.MINIMAP_LOG_LEVEL',
    "export const hide = process.env['MINIMAP_E2E_HIDE_CONPTY'] === '1'"
  ])('meldet %s auch in den Adaptern und bei den Lesern', async (line) => {
    for (const file of [probe.main, probe.platformAdapter, probe.ptyAdapter, ...envReaders]) {
      expect([file, await count(file, line, MINIMAP_ENV)]).toEqual([file, 1])
    }
  })

  it('lässt das Einzelprogramm inbox seine Übergaben selbst abnehmen', async () => {
    const line = "export const turn = process.env['MINIMAP_INBOX_TURN']"
    for (const file of envHandoffReaders) expect([file, await count(file, line, MINIMAP_ENV)]).toEqual([file, 0])
  })

  it('lässt import.meta.env und fremde Objekte namens env durch', async () => {
    const line = "export const seams = import.meta.env.MINIMAP_E2E_SEAMS === 'on' && io.env['MINIMAP_STUDIO_PIPE']"
    for (const file of [probe.main, probe.ptyAdapter]) {
      expect([file, await count(file, line, MINIMAP_ENV)]).toEqual([file, 0])
    }
  })

  it('lässt Tests durch', async () => {
    const line = "export const language = process.env['MINIMAP_LANGUAGE']"
    for (const file of [probe.mainTest, probe.unitTest, probe.testHelper]) {
      expect([file, await count(file, line, PROCESS_ENV)]).toEqual([file, 0])
      expect([file, await count(file, line, MINIMAP_ENV)]).toEqual([file, 0])
    }
  })
})
