import { ref, shallowRef, watch, useId } from 'vue'
import { api } from '../app/api'
import { documentLink } from '../preview/document-link'
import { useSettingsStore } from '../stores/settings'
import { useDomEvent } from './use-dom-event'

type Excerpt = Awaited<ReturnType<typeof api.search.linkExcerpt>>
export type Preview = Excerpt | { kind: 'external' } | { kind: 'image'; url: string }
type Target = { path: string; target?: { line: number; heading?: string } }
interface Options {
  article: HTMLElement | null
  path: string
  html: string
  resolveWiki: (address: string) => Promise<Target | undefined>
}

async function excerpt(target: Target | undefined): Promise<Preview> {
  if (!target) return { kind: 'missing' }
  if (/\.(png|jpe?g|gif|webp|svg)$/i.test(target.path)) {
    const result = await api.preview.documentImage(target.path)
    if ('reason' in result) return { kind: 'missing' }
    const blob = new Blob([Uint8Array.from(result.data)], { type: result.mimeType })
    return { kind: 'image', url: URL.createObjectURL(blob) }
  }
  return api.search.linkExcerpt({ path: target.path, ...target.target })
}

function release(result: Preview | undefined) {
  if (result?.kind === 'image') URL.revokeObjectURL(result.url)
}

export function useLinkPreview(props: Options) {
  const settings = useSettingsStore()
  const tooltip = useId()
  const shown = shallowRef<Preview>()
  const label = ref('')
  const style = ref({})
  let current: HTMLElement | undefined
  let revision = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function dismiss() {
    revision++
    clearTimeout(timer)
    if (current?.getAttribute('aria-describedby') === tooltip) current.removeAttribute('aria-describedby')
    current = undefined
    release(shown.value)
    shown.value = undefined
  }

  async function display(link: HTMLElement, serial: number) {
    const href = link.getAttribute('href')
    const address = href ?? link.title
    if (!address) return
    const external = /^https?:\/\//i.test(address)
    const target = link.dataset['wiki'] ? await props.resolveWiki(address) : documentLink(props.path, address)
    if (serial !== revision) return
    const preview: Preview = external
      ? { kind: 'external' }
      : await excerpt(target).catch(() => ({ kind: 'missing' }) as const)
    if (serial !== revision) return release(preview)
    const rect = link.getBoundingClientRect()
    const above = rect.bottom > window.innerHeight / 2
    style.value = {
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 376)) + 'px',
      ...(above ? { bottom: window.innerHeight - rect.top + 6 + 'px' } : { top: rect.bottom + 6 + 'px' })
    }
    label.value = address
    link.setAttribute('aria-describedby', tooltip)
    shown.value = preview
  }

  function enter(event: Event) {
    const link = event.target instanceof Element ? event.target.closest('a') : null
    if (!link || !settings.values.markdownLinkPreview) return
    if (link === current && event.type !== 'focusin') return
    dismiss()
    current = link
    const serial = revision
    if (event.type === 'focusin') void display(link, serial)
    else timer = setTimeout(() => void display(link, serial), 350)
  }
  function leave(event: MouseEvent | FocusEvent) {
    if (event.relatedTarget instanceof Node && current?.contains(event.relatedTarget)) return
    dismiss()
  }
  function escape(event: KeyboardEvent) {
    if (current && event.key === 'Escape') {
      event.preventDefault()
      dismiss()
    }
  }
  useDomEvent('window', 'resize', dismiss)
  useDomEvent('window', 'scroll', dismiss, { capture: true })
  watch(
    [() => props.article, () => props.html, () => props.path, () => settings.values.markdownLinkPreview],
    ([root], _, cleanup) => {
      if (!root) return
      for (const link of root.querySelectorAll<HTMLElement>('a[title]:not([href])')) {
        link.tabIndex = 0
        link.setAttribute('role', 'link')
      }
      const controller = new AbortController()
      const options = { signal: controller.signal }
      root.addEventListener('mouseover', enter, options)
      root.addEventListener('focusin', enter, options)
      root.addEventListener('mouseout', leave, options)
      root.addEventListener('focusout', leave, options)
      root.addEventListener('click', dismiss, options)
      root.addEventListener('keydown', escape, options)
      cleanup(() => {
        controller.abort()
        dismiss()
      })
    },
    { immediate: true, flush: 'post' }
  )
  return { shown, label, style, tooltip }
}
