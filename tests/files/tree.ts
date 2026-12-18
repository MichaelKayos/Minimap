/**
 * Bäume für Tests des Datei-Ports als Daten (architecture/37, architecture/55): Ein Baum steht
 * als Liste von Knoten in einer JSON-Fixture, `buildTree` legt ihn auf der
 * Platte an, `snapshot` liest ihn als Text zurück. Pfade sind relativ zum
 * Temp-Ordner, mit `/`.
 */
import { chmod, lstat, mkdir, mkdtemp, readdir, readFile, readlink, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative, sep } from 'node:path'
import { tryFileSymlink } from '../file-symlink'

/** Ein Knoten: Datei mit `text` oder `bytes`, Ordner oder Verweis auf `to` (`type: file` nur für Verweise auf Dateien). */
export interface TreeNode {
  path: string
  kind: 'file' | 'folder' | 'link'
  text?: string
  bytes?: number[]
  /** Rechte einer Datei, oktal; unter Windows wirkt nur das Schreibrecht (ohne: Attribut „Schreibgeschützt“). */
  mode?: string
  to?: string
  type?: string
}

/** Ein Pfad aus einer Fixture auf der Platte. */
export const onDisk = (root: string, path: string): string => join(root, ...path.split('/'))

/** Legt einen Knoten an; `false`, wenn ein Datei-Verweis hier nicht geht (Windows ohne Rechte). */
async function create(root: string, node: TreeNode): Promise<boolean> {
  const path = onDisk(root, node.path)
  await mkdir(dirname(path), { recursive: true })
  if (node.kind === 'folder') await mkdir(path, { recursive: true })
  else if (node.kind === 'file') await createFile(path, node)
  else if (node.type === 'file') return tryFileSymlink(onDisk(root, node.to!), path)
  else await symlink(onDisk(root, node.to!), path, process.platform === 'win32' ? 'junction' : 'dir')
  return true
}

async function createFile(path: string, node: TreeNode): Promise<void> {
  await writeFile(path, node.bytes ? Uint8Array.from(node.bytes) : (node.text ?? node.path))
  // Unter Windows setzt Node mit `chmod` ohne Schreibrecht das Attribut „Schreibgeschützt“ (`stat` meldet dann 444, sonst 666);
  // `rm` räumt es beim Löschen des Temp-Ordners selbst ab.
  if (node.mode) await chmod(path, parseInt(node.mode, 8))
}

/** Legt `nodes` unter `root` an; die Pfade der Datei-Verweise, die sich hier nicht anlegen ließen (Windows ohne Rechte), kommen zurück. */
export async function buildTree(root: string, nodes: readonly TreeNode[]): Promise<string[]> {
  const missing: string[] = []
  for (const node of nodes) if (!(await create(root, node))) missing.push(node.path)
  return missing
}

/** Lassen sich Verweise auf Dateien anlegen (Windows: nur mit Rechten)? */
export async function fileLinksWork(): Promise<boolean> {
  const folder = await mkdtemp(join(tmpdir(), 'minimap-file-link-'))
  try {
    await writeFile(join(folder, 'ziel'), '')
    return await tryFileSymlink(join(folder, 'ziel'), join(folder, 'verweis'))
  } finally {
    await rm(folder, { recursive: true, force: true })
  }
}

/** Der Inhalt als Zeichenkette: Text, wenn er gültiges UTF-8 ist, sonst die Bytes. */
function describeContent(data: Uint8Array): string {
  try {
    return JSON.stringify(new TextDecoder('utf-8', { fatal: true }).decode(data))
  } catch {
    return `bytes ${JSON.stringify([...data])}`
  }
}

/** Ein Knoten als eine Zeile zum Vergleichen; `mode` nur, wenn `withMode`. */
export function describeNode(node: TreeNode, withMode: boolean): string {
  if (node.kind === 'folder') return `${node.path}/`
  if (node.kind === 'link') return `${node.path} -> ${node.to}`
  const content = describeContent(
    node.bytes ? Uint8Array.from(node.bytes) : new TextEncoder().encode(node.text ?? node.path)
  )
  return `${node.path} ${content}${withMode && node.mode ? ` (${node.mode})` : ''}`
}

/** Alle Knoten unter `root` außer den Ordnern `hide` selbst, nach Pfad sortiert; Rechte nur mit `modes`. */
export async function snapshot(root: string, hide: readonly string[], modes = false): Promise<TreeNode[]> {
  const found: TreeNode[] = []
  const walk = async (folder: string): Promise<void> => {
    for (const name of await readdir(folder)) {
      const full = join(folder, name)
      const path = relative(root, full).split(sep).join('/')
      const info = await lstat(full)
      if (info.isSymbolicLink()) {
        // Junctions nennt Windows mit dem Vorsatz `\\?\\`.
        const to = relative(root, (await readlink(full)).replace(/^\\\\\?\\/, ''))
          .split(sep)
          .join('/')
        found.push({ path, kind: 'link', to })
      } else if (info.isDirectory()) {
        found.push({ path, kind: 'folder' })
        await walk(full)
      } else {
        const data = await readFile(full)
        const node: TreeNode = { path, kind: 'file', bytes: [...data] }
        if (modes) node.mode = (info.mode & 0o777).toString(8)
        found.push(node)
      }
    }
  }
  await walk(root)
  return found
    .filter((node) => !(node.kind === 'folder' && hide.includes(node.path)))
    .sort((a, b) => a.path.localeCompare(b.path))
}
