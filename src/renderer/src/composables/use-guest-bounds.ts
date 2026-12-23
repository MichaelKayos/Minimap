import { onMounted, onScopeDispose, watch, type Ref } from 'vue'
import type { ViewportSize } from '../../../shared/browser'
import { api } from '../app/api'
import { sameRect, visiblePart, type ClientRect } from './guest-clip'
import { useDomEvent } from './use-dom-event'

/** Was die Gastfläche meldet: ihr Rechteck oder dass sie verborgen ist. */
type GuestBounds = Parameters<typeof api.browser.reportBounds>[0]

/**
 * Die Gastfläche meldet ihr Rechteck in CSS-Pixeln des Fensters, ohne Zoom (den
 * rechnet der Hauptprozess, Spike 03), mit steigender Generation: bei
 * `ResizeObserver`, `resize` und Wechsel von `devicePixelRatio`; rollt ein Vorfahr oder das
 * Dokument, einmal je Frame und nur, wenn sich Rechteck oder sichtbarer Teil geändert haben. Ist sie verborgen,
 * leer oder weg, meldet sie `shown: false`, damit die native View nicht über
 * einer anderen Ansicht stehen bleibt. Liegt ein Teil unter dem Rand eines rollenden Vorfahren oder des Fensters, geht
 * der sichtbare Teil als `clip` mit (`guest-clip.ts`); ist nichts sichtbar, gilt sie als verborgen. `layout` ist die Layoutgröße eines
 * Viewport-Presets (design-studio/12); sie geht mit jedem Rechteck mit.
 * `send` meldet an den Browser-Host des Studios; die Interaktionsseiten
 * (agent-driven-interactions/04) geben ihren eigenen Weg.
 */
export function useGuestBounds(
  element: Readonly<Ref<HTMLElement | null>>,
  tabId: () => string | undefined,
  shown: () => boolean,
  nextGeneration: () => number,
  layout: () => ViewportSize | undefined = () => undefined,
  send: (bounds: GuestBounds) => void = (bounds) => void api.browser.reportBounds(bounds)
): { report(): void } {
  let reported: string | undefined
  /** Das zuletzt gemeldete Rechteck mit sichtbarem Teil; Rollen meldet nur, wenn es sich geändert hat. */
  let lastRect: string | undefined
  let scrollFrame: number | undefined
  let observer: ResizeObserver | undefined
  let media: MediaQueryList | undefined

  function hide(id: string | undefined): void {
    if (id) send({ tabId: id, generation: nextGeneration(), shown: false })
  }

  /** Rechteck und sichtbarer Teil der Fläche; `undefined`, wenn sie leer, weg oder ganz verdeckt ist. */
  function measure(): { rect: ClientRect; clip?: ClientRect } | undefined {
    const surface = element.value
    const box = surface?.getBoundingClientRect()
    if (!surface || !box || box.width <= 0 || box.height <= 0) return undefined
    const rect = { x: box.x, y: box.y, width: box.width, height: box.height }
    const visible = visiblePart(surface, rect)
    if (visible.width <= 0 || visible.height <= 0) return undefined
    return sameRect(visible, rect) ? { rect } : { rect, clip: visible }
  }

  function report(): void {
    const id = tabId()
    if (reported && reported !== id) hide(reported)
    reported = id
    if (!id) return
    const measured = shown() ? measure() : undefined
    lastRect = JSON.stringify(measured)
    if (!measured) return hide(id)
    const size = layout()
    send({
      tabId: id,
      generation: nextGeneration(),
      ...measured,
      ...(size && { layout: { width: size.width, height: size.height } })
    })
  }

  /** `devicePixelRatio` wechselt: neu melden und auf den nächsten Wechsel hören. */
  function watchRatio(): void {
    media?.removeEventListener('change', onRatio)
    media = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
    media.addEventListener('change', onRatio)
  }
  function onRatio(): void {
    watchRatio()
    report()
  }

  /** Rollt ein Vorfahr der Fläche oder das Dokument, wandert sie mit: im nächsten Frame melden, wenn sie sich bewegt hat. */
  function onScroll(event: Event): void {
    const scrolled = event.target
    const surface = element.value
    if (!surface || !shown() || scrollFrame !== undefined) return
    if (!(scrolled instanceof Node) || !scrolled.contains(surface)) return
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = undefined
      if (JSON.stringify(measure()) !== lastRect) report()
    })
  }

  useDomEvent('window', 'resize', report)
  useDomEvent('window', 'scroll', onScroll, { capture: true, passive: true })
  watch([tabId, shown], report, { flush: 'post' })
  onMounted(() => {
    observer = new ResizeObserver(report)
    if (element.value) observer.observe(element.value)
    watchRatio()
    report()
  })
  onScopeDispose(() => {
    observer?.disconnect()
    media?.removeEventListener('change', onRatio)
    if (scrollFrame !== undefined) cancelAnimationFrame(scrollFrame)
    scrollFrame = undefined
    hide(reported)
    reported = undefined
  })
  return { report }
}
