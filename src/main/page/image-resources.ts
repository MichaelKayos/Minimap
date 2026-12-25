/**
 * Bildadressen gehören dem Fenster-Bereich, der sie ausgestellt hat (architecture/48).
 * Wie bei der HTML-Vorschau bekommt das Schema nur die Adresse. Sie enthält
 * weder einen Pfad noch einen Ordner, nur 32 zufällige Bytes. Gemerkt wird das
 * Ziel, die Bilddaten liest erst der Abruf über den Datei-Port.
 */
import { ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { PREVIEW_IMAGE_BYTES, previewClassOf } from '../../shared/explorer'
import { MAX_TICKET_IMAGE_BYTES } from '../../shared/workflow/model'
import { imageTypeOfPath, sniffImageType } from '../../shared/workflow/images'
import type { SchemeResponse } from '../ports/app-shell'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { Connection } from '../ports/connection'
import type { WindowRegistry } from '../ports/window-registry'
import { WindowPart, type ScopeOf } from './connection-scope'

export const IMAGE_SCHEME = 'minimap-image'
/** Grenzen auch für eine Seite, die ihre Adressen nie zurückgibt. */
const MAX_PER_WINDOW = 4096
const missing: SchemeResponse = { status: 404 }

interface ImageTarget {
  root: AbsolutePath
  entry: EntryPath
  /** Nur Ticketbilder: Welcher Ordner enthält die jetzt geltende Fassung? */
  ticketRoot?: () => Promise<AbsolutePath>
}

interface ImageGrant {
  read(): Promise<SchemeResponse>
  current(): boolean
  revoke(): void
}

interface ImageParts {
  files: EnvironmentFiles
  registry: Pick<WindowRegistry, 'environmentOf'>
  scopeOf: ScopeOf
  rootsOf(environment: string): readonly string[]
}

function imageUrl(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return IMAGE_SCHEME + '://' + id + '/'
}

/** In Textwerten, Kommentaren und Verarbeitungsanweisungen sind auch `]` und `>` gewöhnlicher Text. */
function literalEnd(text: string, offset: number): string | undefined {
  const mark = text[offset]
  if (mark === '"' || mark === "'") return mark
  if (text.startsWith('<!--', offset)) return '-->'
  if (text.startsWith('<?', offset)) return '?>'
  return undefined
}

/** Nur das Ende der Deklaration suchen. Keine Entitäten auflösen oder externe DTD laden. */
function doctypeLength(text: string): number {
  const head = /^<!DOCTYPE\s+svg(?=\s|\[|>)/.exec(text)
  if (!head) return 0
  let subset = false
  for (let i = head[0].length; i < text.length; i++) {
    const end = literalEnd(text, i)
    if (end) {
      const close = text.indexOf(end, i + 1)
      if (close < 0) return 0
      i = close + end.length - 1
    } else if (text[i] === '[') subset = true
    else if (text[i] === ']') subset = false
    else if (text[i] === '>' && !subset) return i + 1
  }
  return 0
}

function isSvg(bytes: Uint8Array): boolean {
  const encoding = bytes[0] === 255 ? 'utf-16le' : bytes[0] === 254 ? 'utf-16be' : 'utf-8'
  let start = new TextDecoder(encoding).decode(bytes.subarray(0, 64 * 1024)).trimStart()
  // Nur den Vorspann überspringen, kein eingebettetes SVG in einer HTML-Datei.
  for (;;) {
    const prefix = /^(?:<\?[\s\S]*?\?>|<!--[\s\S]*?-->)/.exec(start)
    const length = prefix?.[0].length ?? doctypeLength(start)
    if (!length) return /^<svg(?:\s|\/?>)/.test(start)
    start = start.slice(length).trimStart()
  }
}

async function readImage(files: EnvironmentFiles, { root, entry, ticketRoot }: ImageTarget): Promise<SchemeResponse> {
  const type = previewClassOf(entry)
  if (type.kind !== 'image' || (ticketRoot && !imageTypeOfPath(entry))) return missing
  const read = await files.readBytes(root, entry, ticketRoot ? MAX_TICKET_IMAGE_BYTES : PREVIEW_IMAGE_BYTES)
  if ('reason' in read) return missing
  const mimeType = type.mimeType === 'image/svg+xml' && isSvg(read.data) ? type.mimeType : sniffImageType(read.data)
  if (!mimeType) return missing
  return {
    status: 200,
    body: read.data,
    headers: {
      'Content-Type': mimeType,
      'Content-Security-Policy':
        "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store'
    }
  }
}

/** Eine Neuanlage am selben Pfad kann zwischen zwei Meldungen des Wächters liegen. */
async function folderIdentity(files: EnvironmentFiles, path: AbsolutePath): Promise<string | undefined> {
  const stat = await files.stat(path, ROOT_ENTRY)
  return 'reason' in stat || stat.kind !== 'folder' ? undefined : stat.identity
}

/** Bei einem Wechsel während der Prüfung oder des Lesens erlischt die Adresse. */
async function allowed(
  target: ImageTarget,
  valid: () => boolean,
  sameFolder: () => Promise<boolean>
): Promise<boolean> {
  if (!valid()) return false
  if (target.ticketRoot && (await target.ticketRoot()) !== target.root) return false
  return (await sameFolder()) && valid()
}

export function createImageResources({ files, registry, scopeOf, rootsOf }: ImageParts) {
  const grants = new Map<string, ImageGrant>()
  const windows = new WindowPart<ReturnType<typeof createOwner>>()

  function createOwner() {
    const urls = new Set<string>()
    function revoke(url: string): void {
      if (urls.delete(url)) grants.delete(url)
    }
    return { urls, revoke, dispose: () => urls.forEach(revoke) }
  }

  return {
    forPage(page: Connection) {
      const scope = scopeOf(page)
      const { urls, revoke } = windows.of(scope, createOwner)
      const environment = registry.environmentOf(page)?.path
      function issue(target: ImageTarget): string | undefined {
        const current = () =>
          scope.alive &&
          !page.isClosed() &&
          environment !== undefined &&
          registry.environmentOf(page)?.path === environment &&
          (target.root === environment || rootsOf(environment).includes(target.root))
        if (!current() || urls.size >= MAX_PER_WINDOW) return undefined
        const original = target.root === environment ? undefined : folderIdentity(files, target.root)
        async function sameFolder(): Promise<boolean> {
          if (!original) return true
          const identity = await original
          return identity !== undefined && (await folderIdentity(files, target.root)) === identity
        }
        const url = imageUrl()
        urls.add(url)
        const read = async () => {
          const valid = () => urls.has(url) && current()
          if (await allowed(target, valid, sameFolder)) {
            const response = await readImage(files, target)
            if (await allowed(target, valid, sameFolder)) return response
          }
          revoke(url)
          return missing
        }
        grants.set(url, { read, current, revoke: () => revoke(url) })
        return url
      }
      return { issue, revoke }
    },
    // Sofort widerrufen, auch wenn vor dem nächsten Abruf ein neuer Worktree denselben Pfad bekommt.
    rootsChanged() {
      for (const grant of grants.values()) if (!grant.current()) grant.revoke()
    },
    respond: async (url: string): Promise<SchemeResponse> => grants.get(url)?.read() ?? missing
  }
}

export type ImageResources = ReturnType<typeof createImageResources>
export type ImageOwner = ReturnType<ImageResources['forPage']>
