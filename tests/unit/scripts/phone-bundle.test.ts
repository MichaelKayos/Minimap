// Der echte Bau der Handyseite (remote-control/03): Er passt zur strengen Inhaltsrichtlinie des lokalen Servers.
import { execFile } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { promisify } from 'node:util'
import { afterAll, beforeAll, expect, it } from 'vitest'

let folder: string
let html: string
let files: string[]
const text = (ending: string) =>
  Promise.all(
    files.filter((name) => name.endsWith(ending)).map((name) => readFile(join(folder, 'assets', name), 'utf8'))
  )

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'minimap-phone-bundle-'))
  await promisify(execFile)(process.execPath, ['scripts/package/phone-bundle.mjs', relative('.', folder)])
  html = await readFile(join(folder, 'index.html'), 'utf8')
  files = await readdir(join(folder, 'assets'))
}, 60_000)
afterAll(() => rm(folder, { recursive: true, force: true }))

it('hat kein Skript und keinen Stil in der Seite und lädt nur eigene Dateien', () => {
  expect(html).not.toMatch(/<style|\sstyle=|\son\w+=|<script(?![^>]*\ssrc=)/)
  const targets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]!)
  expect(targets.length).toBeGreaterThan(2)
  expect(targets.filter((target) => !/^\/[\w./-]+$/.test(target))).toEqual([])
  expect(html).toContain('<html lang="de" data-scope="">')
})

it('bindet Schriften als Dateien ein, nichts als data: oder aus dem Internet', async () => {
  const targets = (await text('.css')).flatMap((css) => [...css.matchAll(/url\(([^)]+)\)/g)].map((match) => match[1]!))
  expect(targets.length).toBeGreaterThan(0)
  expect(targets.filter((target) => !target.replaceAll(/["']/g, '').startsWith('/assets/'))).toEqual([])
})

it('kommt ohne eval aus und bringt weder Syntaxfarben noch Formeln mit', async () => {
  const scripts = await text('.js')
  // Ein Bündel: Shiki, KaTeX und Diagramme kämen als viele nachgeladene Teile.
  expect(scripts).toHaveLength(1)
  expect(scripts[0]).not.toMatch(/\beval\(|new Function\(/)
})
