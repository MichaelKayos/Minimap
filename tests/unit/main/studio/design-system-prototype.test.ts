import { documentWords } from '@tests/support/studio-document'
import { createHandoffJournal } from '@src/main/adapters/app-data/handoff-journal'
import { cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles as files } from '@src/main/adapters/node-files/text-files'
import { createHandoffQueue, createHandoffResults } from '@src/main/studio'
import {
  applyFor,
  chooseDesignSystem,
  ignoreDesignSystemChange,
  restoreGuidanceHash,
  setAppliedHash
} from '@src/main/studio/design-system-prototype'
import { readDesignSystem } from '@src/main/studio/design-systems-read'
import type { AppData, AppFile } from '@src/main/ports/app-data'
import { absolutePath, type AbsolutePath } from '@src/shared/brands'
import { LANGUAGES } from '@src/shared/i18n'
import type { ListedNow } from '@src/shared/sessions/listed-activity'
import { prototypeText, readPrototypeText, type DesignSystemLink } from '@src/shared/studio/prototype-file'
import type { PrototypeSource } from '@src/shared/studio/source'
import { fakeFileWatcher } from '@tests/fakes/file-watcher'
import { sid } from '@tests/fakes/session-id'

const fixtures = join(__dirname, '../../../../fixtures/design-systems')
const portal = 'ds-01m9ka00000000000a'
const marketing = 'ds-01m9ka00000000000b'
const prototype = 'pr-01m9fh5nt0garhjtdh'
const handoff = 'ho-01m9k10000000000aa'
const kunde = sid('3f2a9c1e-1b2c-4d5e-8f90-1234567890ab')
const designFile = `.minimap/studio/design-systems/${portal}/DESIGN.md`

function memoryAppData(): AppData {
  const stored = new Map<AppFile, unknown>()
  return {
    removeHistoryVersion: vi.fn(),
    read: (file) => ({ ok: true, value: stored.get(file) as Record<string, unknown> | undefined }),
    setKey: () => ({ ok: true }),
    update: (file, change) => {
      const next = change(stored.get(file))
      if (next === undefined) return { ok: false, reason: 'unchanged' }
      stored.set(file, JSON.parse(JSON.stringify(next)))
      return { ok: true }
    }
  }
}

describe('Prototyp und Designsystem im Hauptprozess (design-systems/09)', () => {
  let directory: string
  let env: AbsolutePath
  const entryFile = () => join(env, '.minimap/studio/prototypes', `${prototype}.json`)

  const fileSource = { kind: 'file' as const, path: 'rechnungen.html' }
  async function putPrototype(designSystem?: DesignSystemLink, source: PrototypeSource = fileSource): Promise<void> {
    const fields = { id: prototype, name: 'Rechnungen', createdAt: '2026-12-18T09:00:00Z' }
    await mkdir(join(env, '.minimap/studio/prototypes'), { recursive: true })
    await writeFile(entryFile(), prototypeText({ ...fields, source, ...(designSystem && { designSystem }) })!)
  }

  const link = async () => {
    const parsed = readPrototypeText(await readFile(entryFile(), 'utf8'))
    return 'kind' in parsed && parsed.kind === 'ok' ? parsed.prototype.designSystem : 'unreadable'
  }
  const version = async () => {
    const read = await files.readText(env, `.minimap/studio/prototypes/${prototype}.json` as never)
    if ('reason' in read) throw new Error(read.reason)
    return read.version
  }
  const currentHash = async () => (await readDesignSystem(files, env, portal))!.guidanceHash!

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-ds-apply-')))
    env = absolutePath(join(directory, 'projekt'))
    await cp(join(fixtures, 'valid'), env, { recursive: true })
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  describe('Wählen (D11, D28)', () => {
    it('verknüpft ohne Hash: Der Prototyp steht danach auf „geändert“', async () => {
      await putPrototype()
      expect(await chooseDesignSystem(files, env, prototype, await version(), portal)).toMatchObject({ ok: true })
      expect(await link()).toEqual({ id: portal, guidanceHash: null })
    })

    it('wechselt ohne Hash, auch wenn der alte gesetzt war', async () => {
      await putPrototype({ id: portal, guidanceHash: 'alt' })
      await chooseDesignSystem(files, env, prototype, await version(), marketing)
      expect(await link()).toEqual({ id: marketing, guidanceHash: null })
    })

    it('„Keins“ löst die Verknüpfung', async () => {
      await putPrototype({ id: portal, guidanceHash: 'alt' })
      expect(await chooseDesignSystem(files, env, prototype, await version(), null)).toMatchObject({ ok: true })
      expect(await link()).toBeUndefined()
    })

    it('schreibt nicht gegen einen fremden Stand und nicht auf ein unbekanntes Designsystem', async () => {
      await putPrototype()
      expect(await chooseDesignSystem(files, env, prototype, 'v-alt', portal)).toEqual({ reason: 'changed' })
      expect(await chooseDesignSystem(files, env, prototype, await version(), 'ds-01m9ka00000000000z')).toEqual({
        reason: 'gone'
      })
      expect(await link()).toBeUndefined()
    })

    it('verknüpft auch eine Dev-URL; Ignorieren und „Übernehmen“ gehen dann wie an einer Datei (D11)', async () => {
      await putPrototype(undefined, { kind: 'url', origin: 'http://localhost:5173', route: '/' })
      expect(await chooseDesignSystem(files, env, prototype, await version(), portal)).toMatchObject({ ok: true })
      expect(await link()).toEqual({ id: portal, guidanceHash: null })
      expect(await applyFor(files, env, prototype)).toEqual({ designSystem: portal, guidanceHash: await currentHash() })
      expect(await ignoreDesignSystemChange(files, env, prototype, await version(), portal)).toMatchObject({ ok: true })
      expect(await link()).toEqual({ id: portal, guidanceHash: await currentHash() })
    })
  })

  describe('Ignorieren und Rückgängig (D17, D30)', () => {
    it('setzt den aktuellen Hash; Rückgängig schreibt den von vorher zurück', async () => {
      await putPrototype({ id: portal, guidanceHash: null })
      const ignored = await ignoreDesignSystemChange(files, env, prototype, await version(), portal)
      expect(ignored).toMatchObject({ ok: true })
      expect(await link()).toEqual({ id: portal, guidanceHash: await currentHash() })
      const after = 'ok' in ignored ? ignored.version : ''
      expect(await restoreGuidanceHash(files, env, prototype, after, portal, null)).toMatchObject({ ok: true })
      expect(await link()).toEqual({ id: portal, guidanceHash: null })
    })

    it('Rückgängig gegen einen inzwischen geänderten Stand: `changed`, nichts geschrieben', async () => {
      await putPrototype({ id: portal, guidanceHash: 'alt' })
      const ignored = await ignoreDesignSystemChange(files, env, prototype, await version(), portal)
      expect(ignored).toMatchObject({ ok: true })
      await putPrototype({ id: portal, guidanceHash: 'fremd' })
      const before = 'ok' in ignored ? ignored.version : ''
      expect(await restoreGuidanceHash(files, env, prototype, before, portal, 'alt')).toEqual({ reason: 'changed' })
      expect(await link()).toEqual({ id: portal, guidanceHash: 'fremd' })
    })

    it('setzt nichts an einem gewechselten Designsystem', async () => {
      await putPrototype({ id: marketing, guidanceHash: null })
      expect(await restoreGuidanceHash(files, env, prototype, await version(), portal, 'x')).toEqual({
        reason: 'changed'
      })
    })
  })

  describe('Hash aus dem Ergebnis eines „Übernehmen“ (D17, D28)', () => {
    it('setzt den gespeicherten Hash, nicht den aktuellen', async () => {
      await putPrototype({ id: portal, guidanceHash: null })
      const apply = { designSystem: portal, guidanceHash: 'gesendet-fuer' }
      expect(await setAppliedHash(files, env, { prototype, apply })).toBe(true)
      expect(await link()).toEqual({ id: portal, guidanceHash: 'gesendet-fuer' })
    })

    it('nichts zu setzen nach einem Wechsel: erledigt, Datei unverändert', async () => {
      await putPrototype({ id: marketing, guidanceHash: null })
      const before = await readFile(entryFile(), 'utf8')
      expect(await setAppliedHash(files, env, { prototype, apply: { designSystem: portal, guidanceHash: 'h' } })).toBe(
        true
      )
      expect(await readFile(entryFile(), 'utf8')).toBe(before)
    })

    it('„Übernehmen“ liest Designsystem und aktuellen Hash selbst; ohne Verknüpfung `gone`', async () => {
      await putPrototype({ id: portal, guidanceHash: null })
      expect(await applyFor(files, env, prototype)).toEqual({ designSystem: portal, guidanceHash: await currentHash() })
      await putPrototype()
      expect(await applyFor(files, env, prototype)).toEqual({ reason: 'gone' })
    })
  })

  describe('Zustellen über die Studio-Warteschlange (D27, N5) und Ergebnis', () => {
    const free: ListedNow = { status: 'free', location: 'background' }
    const line = '─'.repeat(60)
    const screen = (input: string) => {
      const rows = [line, `❯ ${input}`.trimEnd(), line]
      return { rows: rows.map((text) => ({ text, solid: text })), cursorRow: 1, cursorColumn: 2 + input.length }
    }

    function setUp(listed: ListedNow, sessions = [{ id: kunde, cwd: '' }]) {
      const terminal = { input: '', written: [] as string[] }
      const appData = memoryAppData()
      const journal = createHandoffJournal(appData)
      const queue = createHandoffQueue({
        files,
        journal,
        sessionsOf: async () => sessions.map((one) => ({ ...one, cwd: one.cwd || env })),
        listedNow: async () => listed,
        listedAfresh: async () => listed,
        terminalOf: () => ({
          screen: async () => screen(terminal.input),
          write: (data: string) => {
            terminal.written.push(data)
            terminal.input = data === '\r' ? '' : terminal.input + data
            return true
          }
        }),
        isChanging: () => false,
        beginTyping: () => true,
        endTyping: () => {},
        platform: process.platform === 'win32' ? 'win32' : 'posix',
        words: () => documentWords(),
        resultWay: () => ({ kind: 'tool' }),
        now: () => new Date('2026-12-18T10:00:00.000Z'),
        pause: async () => {},
        changed: () => {},
        log: { error: vi.fn() },
        pollMs: 5
      })
      return { queue, journal, terminal }
    }

    it('legt einen Auftrag ohne Rückmeldungen an, mit Verweiszeile und Hash im Journal', async () => {
      await putPrototype({ id: portal, guidanceHash: null })
      const { queue, terminal } = setUp(free)
      const apply = await applyFor(files, env, prototype)
      if ('reason' in apply) throw new Error(apply.reason)
      const sent = await queue.send(env, { id: handoff, prototype, instruction: '', items: [], apply }, kunde)
      expect(sent).toEqual({ ok: true, state: 'sent' })
      expect(terminal.written).toEqual([`Bearbeite den Auftrag .minimap/studio/handoffs/${handoff}.md`, '\r'])
      const text = await readFile(join(env, '.minimap/studio/handoffs', `${handoff}.md`), 'utf8')
      expect(text).toContain(`Designsystem: \`${designFile}\`, verbindlich`)
      expect(text).toContain('items: []')
      expect(text).toContain(documentWords().applyHint)
      // Keine Kopie der DESIGN.md: deren Leitlinien stehen nicht im Auftrag.
      expect(text).not.toContain((await readFile(join(env, designFile), 'utf8')).split('---')[2]!.trim())
      expect(queue.of(env)).toMatchObject([{ id: handoff, notes: [], apply: { designSystem: portal } }])
      expect(queue.of(env)[0]?.via).toBeUndefined()
      queue.dispose()
    })

    it('Session im Worktree: Die Verweiszeile führt in den Ordner des Fensters (D33)', async () => {
      await putPrototype({ id: portal, guidanceHash: null })
      const worktree = join(directory, 'projekt.worktrees', 'feature')
      await mkdir(worktree, { recursive: true })
      const { queue } = setUp(free, [{ id: kunde, cwd: worktree, worktree } as never])
      const apply = await applyFor(files, env, prototype)
      if ('reason' in apply) throw new Error(apply.reason)
      await queue.send(env, { id: handoff, prototype, instruction: '', items: [], apply }, kunde)
      const text = await readFile(join(worktree, '.minimap/studio/handoffs', `${handoff}.md`), 'utf8')
      expect(text).toContain(`Designsystem: \`../../projekt/${designFile}\`, verbindlich`)
      queue.dispose()
    })

    it('ein Ergebnis in der Datei setzt den gesendeten Hash einmal', async () => {
      await putPrototype({ id: portal, guidanceHash: null })
      const { queue, journal } = setUp(free)
      const apply = { designSystem: portal, guidanceHash: 'gesendet-fuer' }
      await queue.send(env, { id: handoff, prototype, instruction: '', items: [], apply }, kunde)
      const file = join(env, '.minimap/studio/handoffs', `${handoff}.md`)
      await writeFile(file, `${await readFile(file, 'utf8')}\nFarben übernommen.\n`)
      const results = createHandoffResults({
        files,
        watcher: fakeFileWatcher(),
        journal,
        sessionsOf: async () => [{ id: kunde, status: 'free' }],
        interruptedNow: async () => false,
        words: () => LANGUAGES.map((language) => documentWords(language)),
        changed: () => {},
        log: { error: vi.fn() },
        wait: async () => {},
        pollMs: 5
      })
      results.show(env)
      await vi.waitFor(async () => expect(await link()).toEqual({ id: portal, guidanceHash: 'gesendet-fuer' }))
      await vi.waitFor(() => expect(journal.of(env)[0]?.apply?.applied).toBe(true))
      results.dispose()
      queue.dispose()
    })

    it('scheitert das Setzen am Stand der Datei (`changed`), versucht es das nächste Nachsehen erneut', async () => {
      await putPrototype({ id: portal, guidanceHash: null })
      const { queue, journal } = setUp(free)
      const apply = { designSystem: portal, guidanceHash: 'gesendet-fuer' }
      await queue.send(env, { id: handoff, prototype, instruction: '', items: [], apply }, kunde)
      const file = join(env, '.minimap/studio/handoffs', `${handoff}.md`)
      await writeFile(file, `${await readFile(file, 'utf8')}\nFarben übernommen.\n`)
      let raced = 0
      // Bei den ersten Versuchen schreibt jemand anderes die Datei des Prototyps; das Setzen bekommt `changed`.
      const racing: typeof files = {
        ...files,
        // `update` ist überladen; der Ersatz nimmt beide Formen und reicht sie unverändert weiter.
        update: (async (...args: Parameters<typeof files.update>) => {
          if (raced < 2 && String(args[1]).endsWith(`${prototype}.json`)) {
            raced++
            const fields = { id: prototype, name: `Umbenannt ${raced}`, createdAt: '2026-12-18T09:00:00Z' }
            const source = { kind: 'file' as const, path: 'rechnungen.html' }
            const designSystem = { id: portal, guidanceHash: null }
            await writeFile(entryFile(), prototypeText({ ...fields, source, designSystem })!)
            return { reason: 'changed' }
          }
          return files.update(...args)
        }) as typeof files.update
      }
      const results = createHandoffResults({
        files: racing,
        watcher: fakeFileWatcher(),
        journal,
        sessionsOf: async () => [{ id: kunde, status: 'free' }],
        interruptedNow: async () => false,
        words: () => LANGUAGES.map((language) => documentWords(language)),
        changed: () => {},
        log: { error: vi.fn() },
        wait: async () => {},
        pollMs: 5
      })
      results.show(env)
      await vi.waitFor(() => expect(raced).toBe(2))
      await vi.waitFor(async () => expect(await link()).toEqual({ id: portal, guidanceHash: 'gesendet-fuer' }))
      await vi.waitFor(() => expect(journal.of(env)[0]?.apply?.applied).toBe(true))
      results.dispose()
      queue.dispose()
    })
  })
})
