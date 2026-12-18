import { computed, type Ref } from 'vue'
import type { MarkdownBlock } from '../preview/markdown-blocks'
import type { LineTarget } from '../preview/line-target'
import { useMarkdownMode } from './use-markdown-mode'
import { usePreviewJump, type JumpServices } from './use-preview-jump'

/** Wie die Datei sich zeigt (`useFileViews`), soweit Moduswechsel und Sprung sie brauchen. */
type PlaceViews = Parameters<typeof usePreviewJump>[0] & {
  blocks: Readonly<Ref<MarkdownBlock[] | undefined>>
  modeSwitch: Readonly<Ref<boolean>>
  pending: Readonly<Ref<boolean>>
}

/** Der Inhalt der Vorschau (`FilePreviewContent`), soweit Moduswechsel und Sprung ihn brauchen. */
type PlaceContent = NonNullable<ReturnType<Parameters<typeof usePreviewJump>[1]['content']>> & {
  splitReader: HTMLElement | null
  cursor: () => { anchor: number; head: number; line: number } | undefined
}

interface PlaceInputs {
  path: string
  active: () => boolean
  jump: Parameters<typeof usePreviewJump>[1]['jump']
  preview: () => unknown
  content: () => PlaceContent | null | undefined
  body: Readonly<Ref<HTMLElement | null>>
  /** Klappt den Abschnitt eines Elements in der Gliederung auf. */
  reveal: (element: Element) => void
}

/**
 * Die Stelle im Dokument einer Vorschau (infrastructure/27): Der Wechsel zwischen Lesen und Quelltext
 * hält sie (`useMarkdownMode`), ein Sprung von außen führt einmal zu ihr (`usePreviewJump`). Die
 * gelesene Seite ist in der geteilten Ansicht die rechte Hälfte, sonst der Körper der Vorschau.
 */
export function usePreviewPlace(views: PlaceViews, inputs: PlaceInputs, services: JumpServices) {
  const readerBody = computed(() => inputs.content()?.splitReader ?? inputs.body.value)
  const mode = useMarkdownMode({
    path: inputs.path,
    mode: views.mode,
    enabled: () => views.isMarkdown && views.modeSwitch.value && !views.paged.value,
    active: inputs.active,
    blocks: views.blocks,
    reveal: inputs.reveal,
    body: inputs.body,
    place: (target: LineTarget) => inputs.content()?.place(target),
    cursor: () => inputs.content()?.cursor()
  })
  usePreviewJump(
    views,
    {
      path: inputs.path,
      jump: inputs.jump,
      preview: inputs.preview,
      pending: () => views.pending.value,
      content: inputs.content,
      body: () => inputs.body.value,
      reveal: inputs.reveal
    },
    services
  )
  return { readerBody, ...mode }
}
