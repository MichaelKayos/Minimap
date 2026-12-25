/**
 * Die Zeile, die ein Agent markiert (agenten-zugriff/10), im gelesenen Markdown: der Block, in dem sie steht. Das HTML
 * kommt fertig aus `preview/markdown.ts`, darum setzt dieses Modul `data-agent-mark` am Element selbst.
 */
import { onBeforeUnmount, watch } from 'vue'
import type { MarkdownBlock } from '../preview/markdown-blocks'

interface MarkedBlockParts {
  line(): number | undefined
  blocks(): readonly MarkdownBlock[]
  /** Wo das gelesene Markdown steht; ohne Leseansicht `undefined`. */
  root(): Element | null | undefined
}

/** Der kleinste Block um die Zeile, etwa die Zelle in ihrer Tabelle. */
export function blockAt(blocks: readonly MarkdownBlock[], line: number): MarkdownBlock | undefined {
  const around = blocks.filter(({ startLine, endLine }) => startLine <= line && line <= endLine)
  return around.sort((a, b) => a.endLine - a.startLine - (b.endLine - b.startLine))[0]
}

export function useMarkedBlock({ line, blocks, root }: MarkedBlockParts): void {
  let marked: Element | null | undefined
  function clear(): void {
    marked?.removeAttribute('data-agent-mark')
    marked = undefined
  }
  watch(
    [line, blocks, root],
    ([now, known, element]) => {
      clear()
      const block = now === undefined ? undefined : blockAt(known, now)
      marked = block && element?.querySelector(`[data-source-block="${block.id}"]`)
      marked?.setAttribute('data-agent-mark', '')
    },
    { flush: 'post' }
  )
  onBeforeUnmount(clear)
}
