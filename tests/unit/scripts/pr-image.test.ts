// Bilder für die Beschreibung eines PRs (`npm run pr:bild`): Ablage unter refs/pr-bilder/<id> gegen ein echtes
// Bare-Repository, und was der Befehl ablehnt.
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { MAX_BYTES, imageType, publishImage, repositoryOf, type Git } from '../../../scripts/lib/pr-image.mjs'

const png = (content: string) => Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from(content)])
const image = { file: 'C:/bilder/Mein Entwurf.PNG', data: png('eins'), id: 'pr-a-1234567', alt: 'Der Entwurf' }
const folders: string[] = []

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true, maxRetries: 5 })
})

/** Ein Klon, dessen origin wie GitHub heißt und auf ein Bare-Repository im Temp-Ordner führt. */
function clone() {
  const root = mkdtempSync(join(tmpdir(), 'pr-bild-'))
  folders.push(root)
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key))),
    GIT_CONFIG_GLOBAL: join(root, 'keine'),
    GIT_CONFIG_NOSYSTEM: '1'
  }
  const inFolder =
    (cwd: string): Git =>
    (args, input) => {
      const result = spawnSync('git', args, { cwd, env, input, encoding: 'utf8', windowsHide: true })
      return { ok: result.status === 0, out: result.stdout.trim(), err: result.stderr.trim() }
    }
  const remote = join(root, 'remote.git')
  const work = join(root, 'work')
  inFolder(root)(['init', '--bare', remote])
  inFolder(root)(['init', work])
  const target = remote.replaceAll('\\', '/')
  appendFileSync(
    join(work, '.git', 'config'),
    `[user]\nname = Test\nemail = test@example.com\n[remote "origin"]\nurl = https://github.com/o/r.git\n` +
      `[url "${target}"]\ninsteadOf = https://github.com/o/r.git\n`
  )
  return { git: inFolder(work), remote: inFolder(remote) }
}

const shaIn = (result: ReturnType<typeof publishImage>) =>
  result.ok ? /\/o\/r\/([0-9a-f]{40})\//.exec(result.markdown)?.[1] : undefined

// Ein Ablauf statt mehrerer Tests und eine eigene Frist: Er startet rund 30-mal git, unter Last je eine halbe Sekunde.
it('legt Bilder neben den Branches ab, hält frühere abrufbar und schreibt dasselbe kein zweites Mal', () => {
  const { git, remote } = clone()
  const result = publishImage(git, image)
  const first = remote(['rev-parse', 'refs/pr-bilder/pr-a-1234567']).out
  expect(result).toEqual({
    ok: true,
    markdown: `![Der Entwurf](https://raw.githubusercontent.com/o/r/${first}/mein-entwurf.png)`
  })
  expect(remote(['cat-file', '-s', `${first}:mein-entwurf.png`]).out).toBe(String(image.data.length))
  const other = { ...image, file: 'zwei.png', data: png('zwei') }
  const second = shaIn(publishImage(git, other))!
  expect(shaIn(publishImage(git, other))).toBe(second)
  expect(remote(['ls-tree', '--name-only', second]).out.split('\n')).toEqual(['mein-entwurf.png', 'zwei.png'])
  expect(remote(['rev-list', second]).out.split('\n')).toEqual([second, first])
  expect(remote(['for-each-ref', 'refs/heads']).out).toBe('')
}, 60_000)

describe('Ablehnen', () => {
  const never: Git = () => {
    throw new Error('git darf nicht laufen')
  }

  it.each([
    ['ohne ID', { ...image, id: undefined }, '--id'],
    ['mit fremder ID', { ...image, id: '../heads/main' }, '--id'],
    ['ohne Alternativtext', { ...image, alt: ' ' }, '--alt'],
    ['mit einem Alternativtext, der den Verweis bricht', { ...image, alt: 'a](b' }, '--alt'],
    ['ohne Bildformat', { ...image, data: Buffer.from('<svg/>') }, 'Kein PNG'],
    ['über der Größe', { ...image, data: png('x'.repeat(MAX_BYTES)) }, 'erlaubt sind 1024 KB']
  ])('%s, bevor git läuft', (_name, input, message) => {
    expect(publishImage(never, input)).toEqual({ ok: false, message: expect.stringContaining(message) })
  })

  it('ohne GitHub als origin und mit der Meldung von git, wenn ein Schritt scheitert', () => {
    const elsewhere: Git = () => ({ ok: true, out: 'https://example.com/o/r.git', err: '' })
    expect(publishImage(elsewhere, image)).toEqual({ ok: false, message: 'origin liegt nicht auf GitHub' })
    const offline: Git = (args) =>
      args[0] === 'config'
        ? { ok: true, out: 'git@github.com:o/r.git', err: '' }
        : { ok: false, out: '', err: 'kein Netz' }
    expect(publishImage(offline, image)).toEqual({ ok: false, message: 'git ls-remote: kein Netz' })
  })
})

it('erkennt die Bildformate am Inhalt und das Repository an der Adresse', () => {
  expect(imageType(Buffer.from('ffd8ffe0', 'hex'))).toBe('jpg')
  expect(imageType(Buffer.from('GIF89a'))).toBe('gif')
  expect(imageType(Buffer.from('RIFF\n\0\0\0WEBPVP8 '))).toBe('webp')
  expect(repositoryOf('git@github.com:o/r.git')).toBe('o/r')
  expect(repositoryOf('https://github.com/o/r')).toBe('o/r')
})
