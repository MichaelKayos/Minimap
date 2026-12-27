import type { MarkdownBlock } from './markdown-blocks'

export interface TaskChange {
  offset: number
  from: string
  to: string
}
export interface TaskMarker {
  input: HTMLInputElement
  offset: number
  line: number
  value: string
}
export interface TaskList {
  list: HTMLElement
  tasks: TaskMarker[]
}

/** Nur ein vom Parser als Aufgabe erkanntes Listenelement zählt. Die Zeile
 * stammt vom zugehörigen Quellblock, nie von der Suche nach seinem Text. */
export function taskOffset(source: string, block: MarkdownBlock): number | undefined {
  const marker = /^([> \t]*(?:(?:[-+*]|\d{1,9}[.)])[ \t]+)+\[)([ xX])\](?=\s|$)/.exec(
    source.slice(block.start, block.end)
  )
  return marker ? block.start + marker[1]!.length : undefined
}

export function taskLists(article: HTMLElement, source: string, blocks: readonly MarkdownBlock[]): TaskList[] {
  const groups = new Map<HTMLElement, TaskMarker[]>()
  for (const input of article.querySelectorAll<HTMLInputElement>('input.task-list-item-checkbox')) {
    const item = input.closest<HTMLElement>('[data-source-block]')
    const list = item?.closest<HTMLElement>('.task-list-container')
    const block = item && blocks[Number(item.dataset['sourceBlock'])]
    if (!list || !block) continue
    const offset = taskOffset(source, block)
    if (offset === undefined) continue
    const tasks = groups.get(list) ?? []
    tasks.push({ input, offset, line: block.startLine, value: source[offset]! })
    groups.set(list, tasks)
  }
  return Array.from(groups, ([list, tasks]) => ({ list, tasks }))
}

/** Eine einzelne UTF-16-Stelle ändern, ohne Zeilenenden oder Leerraum neu aufzubauen. */
export function applyTask(source: string, change: TaskChange) {
  const { offset, from, to } = change
  if (source[offset] !== from) return undefined
  return source.slice(0, offset) + to + source.slice(offset + 1)
}
