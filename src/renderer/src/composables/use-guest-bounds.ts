import { onMounted, onScopeDispose, watch, type Ref } from 'vue'
import type { ViewportSize } from '../../../shared/browser'
import { api } from '../app/api'
import { useDomEvent } from './use-dom-event'

/** Was die Gastfläche meldet: ihr Rechteck oder dass sie verborgen ist. */
type GuestBounds = Parameters<typeof api.browser.reportBounds>[0]

/**
 * Die Gastfläche meldet ihr Rechteck in CSS-Pixeln des Fensters, ohne Zoom (den
 * rechnet der Hauptprozess, Spike 03), mit steigender Generation: bei
 * `ResizeObserver`, `resize` und Wechsel von `devicePixelRatio`. Ist sie verborgen,
 * leer oder weg, meldet sie `shown: false`, damit die native View nicht über
 * einer anderen Ansicht stehen bleibt. `layout` ist die Layoutgröße eines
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
  let observer: ResizeObserver | undefined
  let media: MediaQueryList | undefined

  function hide(id: string | undefined): void {
    if (id) send({ tabId: id, generation: nextGeneration(), shown: false })
  }

  function report(): void {
    const id = tabId()
    if (reported && reported !== id) hide(reported)
    reported = id
    if (!id) return
    const box = element.value?.getBoundingClientRect()
    if (!shown() || !box || box.width <= 0 || box.height <= 0) return hide(id)
    const size = layout()
    send({
      tabId: id,
      generation: nextGeneration(),
      rect: { x: box.x, y: box.y, width: box.width, height: box.height },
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

  useDomEvent('window', 'resize', report)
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
    hide(reported)
    reported = undefined
  })
  return { report }
}
