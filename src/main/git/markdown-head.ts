import path from 'node:path'
import { is } from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { locateGit } from '../../shared/git/git-location'
import { markdownObject, type MarkdownHead } from '../../shared/git/markdown-object'
import { markdownPath } from '../../shared/markdown-draft'
import { stripBom, toLf } from '../../shared/text-shape'
import type { GitCli } from '../ports/git-cli'
import type { GitFiles } from '../ports/git-files'

/** Dieselbe Arbeitskopie wie die Umgebung, auch wenn sie in einem Unterordner liegt. */
export async function readMarkdownHead(
  files: GitFiles,
  cli: Pick<GitCli, 'headEntry' | 'readBlob'>,
  root: AbsolutePath,
  entry: string
): Promise<MarkdownHead> {
  const failed = { reason: 'unavailable' } as const
  if (!is(markdownPath, entry)) return failed
  try {
    const repo = await locateGit(root, files, path)
    if (!repo?.gitDir) return { reason: 'noRepository' }
    const relative = path.relative(repo.folder, path.join(root, entry)).split(path.sep).join('/')
    const tree = await cli.headEntry(repo.folder, relative)
    if ('reason' in tree) return tree.reason === 'missing' ? { reason: 'noGit' } : failed
    if (tree.exitCode !== 0) return failed
    const object = markdownObject(tree.stdout, relative)
    if ('reason' in object) return object
    const body = await cli.readBlob(repo.folder, object.id)
    if ('reason' in body || body.exitCode !== 0) return failed
    if (
      body.stdout.includes('\0') ||
      body.stdout.includes('\ufffd') ||
      Buffer.byteLength(body.stdout, 'utf8') !== object.size
    )
      return { reason: 'notText' }
    return { path: entry, revision: object.id, text: toLf(stripBom(body.stdout)) }
  } catch {
    return failed
  }
}
