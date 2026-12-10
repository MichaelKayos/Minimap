// Kein fester Inline-Stil aus Skript in der Oberfläche (codebase-quality/87): `staticStyle` in eslint.config.js.
// Berechnete Werte, das Leeren und Custom Properties bleiben erlaubt.
import { describe, expect, it } from 'vitest'
import { findings, probe } from './proben'

const MESSAGE = /^no-restricted-syntax: Kein fester Inline-Stil/

const hits = async (file: string, code: string): Promise<number> =>
  (await findings(file, `${code}\n`)).filter((finding) => MESSAGE.test(finding)).length

describe('Feste Inline-Stile in der Oberfläche', { timeout: 30_000 }, () => {
  it.each([
    "box.style.margin = '0'",
    'box.style.margin = `0`',
    "box.style.cssText = 'top: 0'",
    "box.style.setProperty('margin', '0')",
    "box.setAttribute('style', 'top: 0')"
  ])('meldet %s', async (line) => {
    expect([line, await hits(probe.renderer, line)]).toEqual([line, 1])
  })

  it.each([
    'box.style.top = `${y}px`',
    'box.style.top = value',
    "box.style.margin = ''",
    'box.style.margin = null',
    "box.style.setProperty('--x', '1px')",
    "box.style.setProperty('top', `${y}px`)",
    "box.style.setProperty('top', `${a}px ${b}px`)",
    "box.style.setProperty('top', value)",
    "box.setAttribute('class', 'a')"
  ])('lässt %s durch', async (line) => {
    expect([line, await hits(probe.renderer, line)]).toEqual([line, 0])
  })

  it('gilt nur in der Oberfläche', async () => {
    expect(await hits(probe.main, "box.style.margin = '0'")).toBe(0)
  })
})
