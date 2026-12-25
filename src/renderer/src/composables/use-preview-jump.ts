import { nextTick, watch, type Ref } from 'vue'
import type { SettingValue } from '../../../shared/settings'
import { headingFor } from '../preview/document-link'
import {
  jumpDue,
  jumpStillDue,
  jumpViewChange,
  scrollToCaret,
  type CaretSpot,
  type LineTarget
} from '../preview/line-target'

/** Ein Sprung, der auf das Feld wartet (`useViewOpenStore().jumpOf`). */
type Jump = LineTarget & { path: string }

/** Der Inhalt der Vorschau (`FilePreviewContent`), soweit ein Sprung ihn braucht. */
interface JumpContent {
  jumpPage: (target: LineTarget) => unknown
  place: (target: LineTarget) => CaretSpot | undefined
  area: HTMLElement | null | undefined
}

/** Wie die Datei sich zeigt (`useFileViews`), soweit ein Sprung sie umschaltet. */
interface JumpViews {
  isMarkdown: boolean
  isHtml: boolean
  asMarkdown: Readonly<Ref<boolean>>
  markdownSource: Readonly<Ref<boolean>>
  paged: Readonly<Ref<unknown>>
  mode: Ref<SettingValue<'markdownMode'>>
  showSource: Ref<boolean>
}

interface JumpInputs {
  path: string
  jump: () => Jump | undefined
  /** Der Stand der Vorschau dieser Datei; ohne ihn wartet der Sprung. */
  preview: () => unknown
  /** Ob das gerenderte Markdown noch aussteht. */
  pending: () => boolean
  content: () => JumpContent | null | undefined
  body: () => HTMLElement | null | undefined
  /** Klappt den Abschnitt der Überschrift in der Gliederung auf. */
  reveal: (heading: Element) => void
}

/** Was der Sprung meldet; die Vorschau reicht Stores und den Hinweis herein. */
export interface JumpServices {
  /** Der Sprung ist erledigt und wartet nicht mehr. */
  take: (target: Jump) => void
  /** Ein Link in derselben Datei zählt im Verlauf (`useViewHistoryStore().jump`). */
  remember: () => void
  /** Die Überschrift fehlt. */
  missingHeading: () => void
}

/**
 * Der Sprung zu einer Zeile oder Überschrift (terminal/60), sobald die Vorschau dieser Datei
 * steht, und nur einmal: Danach bewegt sich die Schreibmarke frei, und ein Neuladen springt nicht
 * zurück. Eine Zeile zeigt Markdown als Quelltext und HTML als Code, eine Überschrift Markdown
 * gelesen. Große Dokumente haben eine eigene abschnittsweise Navigation.
 */
export function usePreviewJump(views: JumpViews, inputs: JumpInputs, services: JumpServices) {
  /** Schaltet die Ansicht für das Ziel um (`jumpViewChange`). */
  function prepare(target: LineTarget): void {
    const change = jumpViewChange(target, {
      isMarkdown: views.isMarkdown,
      isHtml: views.isHtml,
      asMarkdown: views.asMarkdown.value,
      markdownSource: views.markdownSource.value,
      paged: views.paged.value
    })
    if (change.remember) services.remember()
    if (change.mode) views.mode.value = change.mode
    if (change.showSource) views.showSource.value = true
  }

  function showHeading(root: HTMLElement, fragment: string, withinDocument = false): void {
    const heading = headingFor(root, fragment)
    if (!heading) return services.missingHeading()
    if (withinDocument) services.remember()
    inputs.reveal(heading)
    heading.scrollIntoView({ block: 'start' })
  }

  function land(target: Jump): void {
    const content = inputs.content()
    if (views.paged.value) return void content?.jumpPage(target)
    const body = inputs.body()
    if (target.heading && body) return showHeading(body, target.heading, target.withinDocument)
    const spot = content?.place(target)
    if (spot) scrollToCaret(spot, content?.area, body ?? null)
  }

  async function jumpToLine(): Promise<void> {
    const target = inputs.jump()
    if (!jumpDue(target, inputs.path, !!inputs.preview())) return
    prepare(target)
    await nextTick()
    if (!jumpStillDue(target, inputs.jump(), { asMarkdown: views.asMarkdown.value, pending: inputs.pending() })) return
    services.take(target)
    land(target)
  }

  watch([inputs.jump, inputs.preview, inputs.pending], () => void jumpToLine(), { immediate: true })
}
