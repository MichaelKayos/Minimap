import { readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, isAbsolute, resolve } from 'node:path'
import MarkdownIt, { type Token } from 'markdown-it'
import * as v from 'valibot'
import { containsPath, pathPlatformFor } from '../../src/shared/path-containment'
import type { ManualArticle, ManualFile } from '../../src/renderer/src/manual/bundle'

const pathSchema = v.pipe(v.string(), v.nonEmpty(), v.regex(/\.md$/i))
const schema = v.strictObject({
  articles: v.pipe(
    v.array(
      v.strictObject({
        id: v.pipe(v.string(), v.trim(), v.nonEmpty()),
        type: v.picklist(['tutorial', 'how-to', 'reference', 'explanation']),
        files: v.strictObject({ en: pathSchema, de: v.exactOptional(pathSchema) })
      })
    ),
    v.nonEmpty()
  )
})
const platform = pathPlatformFor(process.platform)
const parser = new MarkdownIt()
const manifest = 'user-manuals-manifest.json'

function fail(source: string, reason: string): never {
  throw new Error(source + ' – ' + reason)
}

function checkedPath(root: string, base: string, target: string) {
  const path = resolve(base, target)
  if (isAbsolute(target) || !containsPath(root, path, platform)) fail(target, 'Pfad außerhalb des Repos')
  const canonical = statSync(path, { throwIfNoEntry: false })?.isFile()
    ? realpathSync.native(path)
    : fail(target, 'Datei fehlt')
  if (!containsPath(root, canonical, platform)) fail(target, 'Verweis außerhalb des Repos')
  return canonical
}

function loadManifest(root: string) {
  const path = checkedPath(root, root, manifest)
  const parsed = v.safeParse(v.pipe(v.string(), v.parseJson(), schema), readFileSync(path, 'utf8'))
  if (!parsed.success) {
    const issue = parsed.issues[0]
    fail(manifest, (v.getDotPath(issue) ?? 'JSON') + ' – ' + issue.message)
  }
  return parsed.output.articles
}

function referencedPath(root: string, source: string, url: string) {
  try {
    const name = decodeURIComponent(url.split(/[?#]/)[0] ?? '')
    return checkedPath(root, dirname(source), name)
  } catch (error) {
    fail(source + ' → ' + url, String(error))
  }
}

function titleOf(tokens: Token[], source: string) {
  const index = tokens.findIndex((t) => t.type === 'heading_open' && t.tag === 'h1')
  const title = index < 0 ? '' : tokens[index + 1]?.content.trim()
  return title || fail(source, 'Erste H1 fehlt oder ist leer')
}

function localLink(token: Token) {
  const href = token.attrGet('href')
  return token.type === 'link_open' && href && !/^(?:https?:|mailto:|#)/i.test(href) ? href : undefined
}

function readPage(root: string, source: string, ids: Map<string, string>): ManualFile {
  const markdown = readFileSync(source, 'utf8')
  const tokens = parser.parse(markdown, {})
  const links = new Map<string, string>()
  const images = new Map<string, string>()
  for (const token of tokens.flatMap((t) => t.children ?? [])) {
    const address = token.attrGet('src')
    if (token.type === 'image' && typeof address === 'string') {
      if (!/\.(gif|jpe?g|png|webp)$/i.test(address)) fail(source + ' → ' + address, 'Unbekanntes Bildformat')
      images.set(address, referencedPath(root, source, address))
    }
    const href = localLink(token)
    if (href) {
      const path = referencedPath(root, source, href)
      links.set(href, ids.get(path) ?? fail(source + ' → ' + href, 'Ziel fehlt im Manifest'))
    }
  }
  return {
    title: titleOf(tokens, source),
    markdown,
    links: Object.fromEntries(links),
    images: Object.fromEntries(images)
  }
}

/** Erst alle Dateinamen erfassen, damit auch Verweise auf spätere Artikel auflösbar sind. */
export function readManual(directory: string): ManualArticle[] {
  const root = realpathSync.native(directory)
  const ids = new Map<string, string>()
  const seen = new Set<string>()
  const entries = loadManifest(root)
  for (const { id, files } of entries) {
    if (seen.has(id)) fail(id, 'Doppelte Artikel-ID')
    seen.add(id)
    for (const name of Object.values(files)) {
      const path = checkedPath(root, root, name)
      if (ids.has(path)) fail(name, 'Datei mehrfach zugeordnet')
      ids.set(path, id)
    }
  }
  const page = (name: string) => readPage(root, checkedPath(root, root, name), ids)
  return entries.map(({ id, type, files }) => ({
    id,
    type,
    files: { en: page(files.en), ...(files.de ? { de: page(files.de) } : {}) }
  }))
}
