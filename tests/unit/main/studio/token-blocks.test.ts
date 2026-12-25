import { cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import type { EnvironmentFiles } from '@src/main/ports/environment-files'
import { createTokenBlocks, type TokenBlockParts, type TokenBlocks } from '@src/main/studio/token-blocks'
import { absolutePath, type AbsolutePath, type SessionId } from '@src/shared/brands'
import type { SessionStatus } from '@src/shared/session'
import { designSystemPrototype } from '@src/shared/studio/design-system-link'
import { designSystemPreviewPath, prototypeText, type Prototype } from '@src/shared/studio/prototype-file'
import { tokenBlock } from '@src/shared/studio/token-block'
import { sid } from '@tests/fakes/session-id'

const fixtures = join(__dirname, '../../../../fixtures/design-systems')
const ds = 'ds-01m9ka00000000000a'
const marketing = 'ds-01m9ka00000000000b'
const proto = 'pr-01m9fh5nt0garhjtdh'
const source = 'proto/index.html'
const css = '/* t */\n:root {\n  --ds-color-brand: #2e86de;\n}\n'
const newer = css.replace('#2e86de', '#00aa55')
const settled = { timeout: 4_000, interval: 10 }

const page = (block: string) =>
  `<!doctype html>\n<html><head>\n<title>ä</title>\n${block}\n</head>\n<body>x</body></html>\n`

describe('Token-Blöcke verknüpfter Prototypen (design-systems/08, D16, D20, D23)', () => {
  let directory: string
  let env: AbsolutePath
  let session: SessionId
  let status: SessionStatus | undefined
  let changing: boolean
  let assigned: Record<string, SessionId>
  let worktree: string | undefined
  let blocks: TokenBlocks | undefined
  let handoff: boolean
  const changed = vi.fn()

  function create(overrides: Partial<TokenBlockParts> = {}): TokenBlocks {
    blocks = createTokenBlocks({
      files: environmentFiles,
      assignments: { of: () => assigned },
      sessionsOf: async () => [{ id: session, worktree }],
      listedNow: async () => (status ? { status } : undefined),
      listedAfresh: async () => (status ? { status } : undefined),
      isChanging: () => changing,
      handoffPending: () => handoff,
      changed,
      log: { error: vi.fn() },
      pollMs: 10,
      ...overrides
    })
    return blocks
  }

  async function putPrototype(fields: Partial<Prototype> = {}, id = proto): Promise<void> {
    const prototype: Prototype = {
      id,
      name: 'Kundenliste',
      createdAt: '2026-12-18T09:00:00Z',
      source: { kind: 'file', path: source },
      designSystem: { id: ds, guidanceHash: null },
      ...fields
    }
    const folder = join(env, '.minimap', 'studio', 'prototypes')
    await mkdir(folder, { recursive: true })
    await writeFile(join(folder, `${id}.json`), prototypeText(prototype)!)
  }

  async function putSource(text: string, root: string = env): Promise<void> {
    await mkdir(dirname(join(root, source)), { recursive: true })
    await writeFile(join(root, source), text)
  }

  const sourceOf = (root: string = env) => readFile(join(root, source), 'utf8')
  const tokens = (text = newer) => new Map([[ds, text]])

  beforeEach(async () => {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'minimap-token-blocks-')))
    env = absolutePath(join(directory, 'projekt'))
    await mkdir(env)
    session = sid('11111111-1111-4111-8111-111111111111')
    status = undefined
    changing = false
    handoff = false
    assigned = {}
    worktree = undefined
    changed.mockClear()
    await putPrototype()
    await putSource(page(tokenBlock(ds, css)))
  })

  afterEach(async () => {
    blocks?.dispose()
    blocks = undefined
    await rm(directory, { recursive: true, force: true })
  })

  it('ohne Session: ersetzt sofort nur den Block, der Rest bleibt Byte für Byte', async () => {
    const before = await sourceOf()
    expect(await create().sync(env, tokens())).toEqual([])
    expect(await sourceOf()).toBe(before.replace(tokenBlock(ds, css), tokenBlock(ds, newer)))
    // Gleicher Stand: kein zweites Schreiben.
    const update = vi.spyOn(environmentFiles, 'update')
    expect(await blocks!.sync(env, tokens())).toEqual([])
    expect(update).not.toHaveBeenCalled()
    update.mockRestore()
  })

  it('Session läuft: „Tokens warten“, nichts geschrieben; beim nächsten *frei* geschrieben', async () => {
    assigned = { [proto]: session }
    status = 'running'
    const before = await sourceOf()
    expect(await create().sync(env, tokens())).toEqual([proto])
    expect(await sourceOf()).toBe(before)
    status = 'free'
    await vi.waitFor(async () => expect(await sourceOf()).toContain(tokenBlock(ds, newer)), settled)
    await vi.waitFor(() => expect(changed).toHaveBeenCalledWith(env), settled)
    expect(await blocks!.sync(env, tokens())).toEqual([])
  })

  it('braucht dich, beendet oder von der App gerade geändert: wartet', async () => {
    assigned = { [proto]: session }
    for (const now of ['needs-you', 'ended', undefined] as const) {
      status = now
      expect(await create().sync(env, tokens())).toEqual([proto])
      blocks!.dispose()
    }
    status = 'free'
    changing = true
    expect(await create().sync(env, tokens())).toEqual([proto])
    expect(await sourceOf()).toContain(tokenBlock(ds, css))
  })

  it('fragt unmittelbar vor dem Schreiben frisch nach, nicht den alten Stand', async () => {
    assigned = { [proto]: session }
    const listedAfresh = vi.fn(async () => ({ status: 'running' as const }))
    const listedNow = vi.fn(async () => ({ status: 'free' as const }))
    expect(await create({ listedAfresh, listedNow }).sync(env, tokens())).toEqual([proto])
    expect(listedAfresh).toHaveBeenCalledWith(session)
  })

  it('wartet oder geht gerade ein Auftrag an die Session hinaus: „Tokens warten“, danach geschrieben (N5)', async () => {
    assigned = { [proto]: session }
    status = 'free'
    handoff = true
    const handoffPending = vi.fn(() => handoff)
    const before = await sourceOf()
    expect(await create({ handoffPending }).sync(env, tokens())).toEqual([proto])
    expect(handoffPending).toHaveBeenCalledWith(env, proto, session)
    expect(await sourceOf()).toBe(before)
    // Zurückgehalten oder zugestellt, ohne dass sich der Stand der Session zeigt: Das Nachsehen merkt es.
    handoff = false
    await vi.waitFor(async () => expect(await sourceOf()).toContain(tokenBlock(ds, newer)), settled)
  })

  it('kommt ein Auftrag nach dem Fragen hinzu, prüft es unmittelbar vor dem Schreiben noch einmal', async () => {
    assigned = { [proto]: session }
    const listedAfresh = vi.fn(async () => {
      handoff = true
      return { status: 'free' as const }
    })
    const before = await sourceOf()
    expect(await create({ listedAfresh }).sync(env, tokens())).toEqual([proto])
    expect(await sourceOf()).toBe(before)
  })

  /** Dateien, bei denen jemand anderes die Quelle ändert, gleich nachdem Minimap sie gelesen hat; `times` Mal. */
  function changedAfterRead(change: (text: string) => string, times = 1): EnvironmentFiles {
    let left = times
    return {
      ...environmentFiles,
      readText: async (root, entry, options) => {
        const read = await environmentFiles.readText(root, entry, options)
        if (entry === source && left-- > 0 && !('reason' in read))
          await writeFile(join(root, source), change(read.text))
        return read
      }
    }
  }

  it('schreibt mit expect auf den gelesenen Stand; eine Ablehnung lässt warten und versucht es erneut', async () => {
    const update = vi.spyOn(environmentFiles, 'update')
    const files = changedAfterRead((text) => `${text}<!-- fremd -->`)
    assigned = { [proto]: session }
    status = 'free'
    expect(await create({ files }).sync(env, tokens())).toEqual([proto])
    expect(update).toHaveBeenCalledWith(
      env,
      source,
      expect.any(Function),
      expect.objectContaining({ expect: { version: expect.any(String) } })
    )
    expect(await sourceOf()).not.toContain(tokenBlock(ds, newer))
    // Die Session bleibt frei: Die App versucht es von selbst noch einmal und liest neu.
    await vi.waitFor(async () => expect(await sourceOf()).toContain(tokenBlock(ds, newer)), settled)
    expect(await sourceOf()).toContain('<!-- fremd -->')
    update.mockRestore()
  })

  it('ändert jemand die Datei zwischen Lesen und Schreiben, gewinnt seine Fassung', async () => {
    const files = changedAfterRead(() => 'fremd', 10)
    expect(await create({ files }).sync(env, tokens())).toEqual([proto])
    expect(await sourceOf()).toBe('fremd')
  })

  it('nie zwei Schreiber zugleich an einer Datei: Versuche je Prototyp nacheinander', async () => {
    const starts: number[] = []
    let lists = 0
    const files: EnvironmentFiles = {
      ...environmentFiles,
      // Das erste Lesen der Prototypen braucht am längsten: Der Abgleich mit den älteren Tokens
      // darf sich trotzdem nicht hinter die späteren stellen; es zählt die Reihenfolge der Aufrufe.
      list: async (root, entry, options) => {
        if (lists++ === 0) await new Promise((resolve) => setTimeout(resolve, 60))
        return environmentFiles.list(root, entry, options)
      },
      readText: async (root, entry, options) => {
        if (entry !== source) return environmentFiles.readText(root, entry, options)
        starts.push(performance.now())
        await new Promise((resolve) => setTimeout(resolve, 30))
        return environmentFiles.readText(root, entry, options)
      }
    }
    const own = create({ files })
    const runs = await Promise.all([own.sync(env, tokens(css)), own.sync(env, tokens()), own.sync(env, tokens())])
    expect(runs).toEqual([[], [], []])
    expect(starts).toHaveLength(3)
    for (let at = 1; at < starts.length; at += 1) expect(starts[at]! - starts[at - 1]!).toBeGreaterThanOrEqual(25)
    expect(await sourceOf()).toContain(tokenBlock(ds, newer))
  })

  it('ungültige Tokens schreiben nichts und lassen niemanden warten (D20)', async () => {
    assigned = { [proto]: session }
    status = 'running'
    const own = create()
    expect(await own.sync(env, tokens())).toEqual([proto])
    const before = await sourceOf()
    // Das Designsystem hat keine gültigen Tokens mehr: Es fehlt in der Liste.
    expect(await own.sync(env, new Map([[marketing, css]]))).toEqual([])
    status = 'free'
    await new Promise((resolve) => setTimeout(resolve, 80))
    expect(await sourceOf()).toBe(before)
  })

  /**
   * Zwei Prototypen warten auf `newer`; die Session wird frei, und der Versuch für den ersten steht bei der
   * Frage, ob sie frei ist, bis `release`. `updated` nennt je fertigem
   * Schreibversuch die Datei und ob er schrieb.
   */
  async function heldAttempt() {
    const second = { id: 'pr-01m9fh5nt0garhjtdj', path: 'proto/zwei.html' }
    await putPrototype({ source: { kind: 'file', path: second.path } }, second.id)
    await writeFile(join(env, second.path), page(tokenBlock(ds, css)))
    assigned = { [proto]: session, [second.id]: session }
    status = 'running'
    // Das Nachsehen beginnt erst, wenn beide warten: Es versucht den ersten und hat den zweiten noch vor sich.
    let lookNow = () => {}
    const looking = new Promise<void>((resolve) => (lookNow = resolve))
    const listedNow = async () => {
      await looking
      return { status: 'free' as const }
    }
    let release = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    let held = false
    const listedAfresh = async () => {
      if (status !== 'free') return { status: 'running' as const }
      held = true
      await gate
      return { status: 'free' as const }
    }
    const updated: { entry: string; written: boolean }[] = []
    const files: EnvironmentFiles = {
      ...environmentFiles,
      update: (async (...given: Parameters<EnvironmentFiles['update']>) => {
        const result = await environmentFiles.update(...given)
        updated.push({ entry: given[1], written: 'written' in result && result.written })
        return result
      }) as EnvironmentFiles['update']
    }
    const own = create({ files, listedAfresh, listedNow })
    expect(await own.sync(env, tokens())).toEqual([proto, second.id])
    status = 'free'
    lookNow()
    await vi.waitFor(() => expect(held).toBe(true), settled)
    return { own, release, updated, secondOf: () => readFile(join(env, second.path), 'utf8') }
  }

  it('verlieren die Tokens ihre Gültigkeit, während ein Versuch läuft, schreibt er nicht mehr (14)', async () => {
    const { own, release, updated, secondOf } = await heldAttempt()
    expect(await own.sync(env, new Map())).toEqual([])
    release()
    // `changed` meldet das Nachsehen erst, wenn es mit beiden Wartenden fertig ist.
    await vi.waitFor(() => expect(changed).toHaveBeenCalledWith(env), settled)
    expect(await sourceOf()).toBe(page(tokenBlock(ds, css)))
    expect(await secondOf()).toBe(page(tokenBlock(ds, css)))
    expect(updated).toEqual([{ entry: source, written: false }])
  })

  it('kommen neuere gültige Tokens, während ein Versuch läuft, stehen danach sie in der Datei (14)', async () => {
    const { own, release, secondOf } = await heldAttempt()
    const newest = css.replace('#2e86de', '#aa0055')
    const synced = own.sync(env, tokens(newest))
    release()
    expect(await synced).toEqual([])
    expect(await sourceOf()).toBe(page(tokenBlock(ds, newest)))
    expect(await secondOf()).toBe(page(tokenBlock(ds, newest)))
  })

  it('„Tokens warten“ übersteht einen Neustart: abgeleitet aus dem Block in der Datei', async () => {
    assigned = { [proto]: session }
    status = 'running'
    expect(await create().sync(env, tokens(css))).toEqual([])
    blocks!.dispose()
    expect(await create().sync(env, tokens(newer))).toEqual([proto])
  })

  it('schreibt in den Worktree der Session (S12), nicht in den Ordner des Fensters', async () => {
    const tree = join(directory, 'baum')
    await putSource(page(tokenBlock(ds, css)), tree)
    worktree = tree
    assigned = { [proto]: session }
    status = 'free'
    const before = await sourceOf()
    expect(await create().sync(env, tokens())).toEqual([])
    expect(await sourceOf(tree)).toContain(tokenBlock(ds, newer))
    expect(await sourceOf()).toBe(before)
  })

  it('neu verknüpft ohne Block: fügt ihn vor </head> ein; ein Block eines anderen Designsystems wird umgestellt', async () => {
    await putSource('<html><head><title>t</title></head><body></body></html>')
    expect(await create().sync(env, tokens())).toEqual([])
    expect(await sourceOf()).toBe(`<html><head><title>t</title>${tokenBlock(ds, newer)}\n</head><body></body></html>`)
    await putSource(`<head>${tokenBlock(marketing, css)}</head>`)
    expect(await blocks!.sync(env, tokens())).toEqual([])
    expect(await sourceOf()).toBe(`<head>${tokenBlock(ds, newer)}</head>`)
  })

  it('Dev-URL, Datei des Designsystems, zwei Blöcke oder fehlende Datei: nichts geschrieben, kein Warten', async () => {
    await putSource(`<head>${tokenBlock(ds, css)}${tokenBlock(ds, css)}</head>`)
    const two = await sourceOf()
    expect(await create().sync(env, tokens())).toEqual([])
    expect(await sourceOf()).toBe(two)
    await putPrototype({ source: { kind: 'url', origin: 'http://localhost:5173', route: '/' } })
    expect(await blocks!.sync(env, tokens())).toEqual([])
    const preview = designSystemPreviewPath(ds)
    await mkdir(dirname(join(env, preview)), { recursive: true })
    await writeFile(join(env, preview), '<head></head>')
    await putPrototype({ prototypeKind: 'design-system', source: { kind: 'file', path: preview } })
    expect(await blocks!.sync(env, tokens())).toEqual([])
    expect(await readFile(join(env, preview), 'utf8')).toBe('<head></head>')
    expect(await sourceOf()).toBe(two)
    await putPrototype({ source: { kind: 'file', path: 'fehlt.html' } })
    expect(await blocks!.sync(env, tokens())).toEqual([])
  })

  describe('tokens.css neben der Musterseite im Worktree der Session des Designsystems (S12, D22)', () => {
    const record = 'pr-01m9fh5nt0garhjtds'
    const preview = designSystemPreviewPath(ds)
    const tokensAt = (root: string) => join(root, dirname(preview), 'tokens.css')
    let tree: string

    beforeEach(async () => {
      tree = join(directory, 'baum')
      const fields = { id: record, name: 'Marke', createdAt: '2026-12-18T09:00:00Z' }
      await writeFile(
        join(env, '.minimap', 'studio', 'prototypes', `${record}.json`),
        prototypeText(designSystemPrototype(fields, ds))!
      )
      await mkdir(dirname(join(tree, preview)), { recursive: true })
      await writeFile(join(tree, preview), '<link rel="stylesheet" href="tokens.css">')
      worktree = tree
      assigned = { [record]: session }
    })

    it('Session frei: legt sie im Worktree an und ersetzt sie gegen den gelesenen Stand; der Ordner des Fensters bleibt', async () => {
      status = 'free'
      expect(await create().sync(env, tokens(), new Map([[ds, css]]))).toEqual([])
      expect(await readFile(tokensAt(tree), 'utf8')).toBe(css)
      await expect(readFile(tokensAt(env))).rejects.toThrow()
      expect(await blocks!.sync(env, tokens(), new Map([[ds, newer]]))).toEqual([])
      expect(await readFile(tokensAt(tree), 'utf8')).toBe(newer)
    })

    it('Session läuft oder ein Auftrag steht aus: nichts geschrieben; beim nächsten *frei* geschrieben', async () => {
      status = 'running'
      const own = create()
      expect(await own.sync(env, tokens(), new Map([[ds, css]]))).toEqual([])
      await expect(readFile(tokensAt(tree))).rejects.toThrow()
      status = 'free'
      handoff = true
      await new Promise((resolve) => setTimeout(resolve, 40))
      await expect(readFile(tokensAt(tree))).rejects.toThrow()
      handoff = false
      await vi.waitFor(async () => expect(await readFile(tokensAt(tree), 'utf8')).toBe(css), settled)
    })

    it('ohne Musterseite im Worktree oder ohne Worktree: keine tokens.css', async () => {
      status = 'free'
      await rm(join(tree, preview))
      expect(await create().sync(env, tokens(), new Map([[ds, css]]))).toEqual([])
      await expect(readFile(tokensAt(tree))).rejects.toThrow()
      worktree = undefined
      expect(await blocks!.sync(env, tokens(), new Map([[ds, css]]))).toEqual([])
      await expect(readFile(tokensAt(env))).rejects.toThrow()
    })
  })

  it('syncPrototype liest die Tokens selbst und meldet danach (für „Wählen“, D28)', async () => {
    await cp(join(fixtures, 'valid'), env, { recursive: true })
    const outcome = await create().syncPrototype(env, proto)
    expect(outcome).toBe('written')
    expect(await sourceOf()).toContain('--ds-color-accent-fill: #2f6fde;')
    expect(changed).toHaveBeenCalledWith(env)
    expect(await blocks!.syncPrototype(env, 'pr-01m9fh5nt0garhjtzz')).toBe('skipped')
  })
})
