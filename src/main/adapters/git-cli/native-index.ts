import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { relativePath } from '../../../shared/workflow/paths'
import type { HostPlatform } from '../../ports/host-platform'
import type { IndexFile, NativeIndex } from '../../ports/native-index'
import type { GitHubClient } from '../../ports/github-client'
import { nativePublish } from './native-publish'

type Run = (cwd: string, args: string[]) => Promise<string | undefined>
const limit = 131072
const mode = /^100644\b/

function safe(path: string) {
  return (
    path.length > 0 &&
    relativePath(path) === path &&
    !path.includes('\uFFFD') &&
    !/["\\:\r\n\t]/.test(path) &&
    !/(^|\/)\.git(\/|$)/i.test(path)
  )
}
function tracked(record: string, entry: IndexFile['entry'], staged: boolean): IndexFile | undefined {
  const state = record[staged ? 0 : 1]
  if (state === ' ' || (staged && state === '?')) return
  return { entry, staged, added: state === 'A' || state === '?', deleted: state === 'D' }
}
function changes(text: string) {
  const files: IndexFile[] = []
  let partial = false
  for (const record of text.split('\0')) {
    if (!record) continue
    const path = record.slice(3)
    const entry = relativePath(path)
    if (!entry || !safe(path) || !/^(?:[ MAD][ MAD]|\?\?) /.test(record) || files.length >= 64) {
      partial = true
      continue
    }
    for (const staged of [true, false]) {
      const item = tracked(record, entry, staged)
      if (item) files.push(item)
    }
  }
  return { files, partial }
}

function exactFile(data: string | undefined, path: string): data is string {
  return !!data && mode.test(data) && data.endsWith('\t' + path + '\0') && data.split('\0').length === 2
}
async function blob(run: Run, cwd: string, path: string, head: boolean) {
  const data = await run(cwd, head ? ['ls-tree', '-z', 'HEAD', '--', path] : ['ls-files', '--stage', '-z', '--', path])
  if (data === '') return null
  if (!exactFile(data, path)) return
  const oid = /^100644 (?:blob )?([a-f0-9]{40}(?:[a-f0-9]{24})?)(?: 0)?\t/.exec(data)?.[1]
  if (!oid) return
  return readBlob(run, cwd, oid)
}

async function readBlob(run: Run, cwd: string, oid: string) {
  const size = Number(await run(cwd, ['cat-file', '-s', oid]))
  if (!Number.isSafeInteger(size) || size > limit) return
  const text = await run(cwd, ['cat-file', 'blob', oid])
  if (text !== undefined && Buffer.byteLength(text) === size && !/[\0\uFFFD]/.test(text)) return text
}

function body(text: string | null, prefix: string) {
  if (!text) return { count: 0, patch: '' }
  const lines = text.split('\n')
  const complete = text.endsWith('\n')
  if (complete) lines.pop()
  const patch = lines.map((line) => prefix + line + '\n').join('') + (complete ? '' : '\\ No newline at end of file\n')
  return { count: lines.length, patch }
}
function patch(path: string, before: string | null, after: string | null) {
  const old = body(before, '-'),
    next = body(after, '+')
  const header = ['diff --git "a/' + path + '" "b/' + path + '"']
  if (before === null) header.push('new file mode 100644')
  if (after === null) header.push('deleted file mode 100644')
  if (old.count || next.count) {
    header.push(
      '--- ' + (before === null ? '/dev/null' : '"a/' + path + '"'),
      '+++ ' + (after === null ? '/dev/null' : '"b/' + path + '"'),
      '@@ -' + Number(!!old.count) + ',' + old.count + ' +' + Number(!!next.count) + ',' + next.count + ' @@'
    )
  }
  return header.join('\n') + '\n' + old.patch + next.patch
}

// Der Patch wird nur aus frisch gelesenen lokalen Fassungen aufgebaut.
// Git prüft den vollständigen alten Indexinhalt unter der eigenen Sperre.
export async function withIndexPatch<T>(
  content: string,
  consume: (file: string) => Promise<T>
): Promise<T | undefined> {
  let dir: string | undefined
  try {
    dir = await mkdtemp(join(tmpdir(), 'minimap-index-'))
    const file = join(dir, 'change.patch')
    await writeFile(file, content, { flag: 'wx', mode: 0o600 })
    return await consume(file)
  } catch {
    return undefined
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => undefined)
  }
}
async function apply(run: Run, cwd: string, content: string) {
  return (
    (await withIndexPatch(content, (file) => run(cwd, ['apply', '--cached', '--whitespace=nowarn', '--', file]))) !==
    undefined
  )
}

// Nur den von Git bestätigten Inhalt verwenden. Insbesondere auf Windows
// können die Zeilenenden im Index von der Arbeitskopie abweichen.
async function clean(run: Run, cwd: string, path: string, raw: string) {
  if (!safe(path)) return
  const attributes = await run(cwd, ['check-attr', '-z', 'filter', 'working-tree-encoding', 'ident', '--', path])
  if (!attributes) return
  const parts = attributes.split('\0')
  if (
    parts.length !== 10 ||
    ![parts[2], parts[5], parts[8]].every((value) => value === 'unspecified' || value === 'unset')
  )
    return
  const oid = (await run(cwd, ['hash-object', '--', path]))?.trim()
  if (!oid) return
  for (const candidate of [raw, raw.replaceAll('\r\n', '\n')]) {
    const hash: string = createHash(oid.length === 64 ? 'sha256' : 'sha1')
      .update('blob ' + Buffer.byteLength(candidate) + '\0')
      .update(candidate)
      .digest('hex')
    if (hash === oid) return candidate
  }
}

export function nativeIndex(platform: Pick<HostPlatform, 'runGit'>, github: GitHubClient): NativeIndex {
  const run: Run = async (cwd, args) => {
    const result = await platform.runGit(
      [
        '--no-optional-locks',
        '--literal-pathspecs',
        '-c',
        'core.fsmonitor=false',
        '-c',
        'core.hooksPath=',
        '-c',
        'core.quotePath=false',
        ...args
      ],
      { cwd, timeoutMs: 10000 }
    )
    if (!('reason' in result) && result.exitCode === 0) return result.stdout
  }
  return {
    publish: nativePublish(platform, github),
    clean: (cwd, path, raw) => clean(run, cwd, path, raw),
    async list(cwd) {
      if ((await run(cwd, ['rev-parse', '--show-prefix']))?.replace(/\r?\n$/, '') !== '') return
      const text = await run(cwd, ['status', '--porcelain=v1', '--no-renames', '--untracked-files=all', '-z'])
      if (text !== undefined) return changes(text)
    },
    read(cwd, entry, side) {
      return safe(entry) ? blob(run, cwd, entry, side === 'head') : Promise.resolve(undefined)
    },
    async apply(cwd, entry, before, after) {
      if (!safe(entry) || before === after || (await blob(run, cwd, entry, false)) !== before) return false
      if (!(await apply(run, cwd, patch(entry, before, after)))) return false
      return (await blob(run, cwd, entry, false)) === after
    }
  }
}
