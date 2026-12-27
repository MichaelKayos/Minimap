import { shallowRef, watch, type Ref } from 'vue'
import { imageAddress } from '../../../shared/external-image'
import { PREVIEW_IMAGE_BYTES } from '../../../shared/explorer'
import type { FilesMessages } from '../../../shared/i18n/de/files'
import { api } from '../app/api'
import { documentImage, type DocumentImage } from '../preview/document-image'
import type { MarkdownContext } from '../preview/markdown-profile'
import { useMessages } from './use-i18n'

type Picture = { data: Uint8Array; mimeType: string; path?: string }
export interface RemoteTarget {
  id: number
  host: HTMLElement
  address: string
  show: (image: Picture) => void
  reset: () => void
}

type Labels = FilesMessages['markdown']
const maxImages = 64
const totalLimit = PREVIEW_IMAGE_BYTES * 2

function resetTrigger(node: HTMLElement) {
  for (const name of ['tabindex', 'aria-label', 'role', 'aria-haspopup']) node.removeAttribute(name)
}

function fallback(node: HTMLElement, texts: Labels, reason: keyof Labels['imageProblem']) {
  const alt = node.dataset['alt'] || node.title
  resetTrigger(node)
  node.className = 'image-note'
  node.textContent = texts.image(alt) + ' · ' + texts.imageProblem[reason]
}

function show(node: HTMLElement, source: DocumentImage, texts: Labels, signal: AbortSignal, onLoad: () => void) {
  const { element, url, alt, title } = source
  element.alt = alt
  if (title) element.title = title
  element.decoding = 'async'
  element.addEventListener('load', onLoad, { once: true, signal })
  element.addEventListener('error', () => fallback(node, texts, 'failed'), { once: true, signal })
  element.src = url
  node.className = 'document-image'
  node.replaceChildren(element)
}

export function useDocumentImages(
  article: Readonly<Ref<HTMLElement | null>>,
  props: { html: string; context: MarkdownContext }
) {
  const messages = useMessages()
  const images = shallowRef<DocumentImage[]>([])
  const remote = shallowRef<RemoteTarget[]>([])
  let serial = 0
  watch(
    [() => article.value, () => props.context.path, () => props.context.profile, messages],
    ([root, path, profile, t], _, cleanup) => {
      images.value = []
      remote.value = []
      if (!root || profile === 'inbox') return
      const container = root
      const texts = t.files.markdown
      const controller = new AbortController()
      const records: DocumentImage[] = []
      const requested = new WeakSet<HTMLElement>()
      let remaining = totalLimit
      cleanup(() => {
        stop()
        controller.abort()
        for (const target of remote.value) target.host.remove()
        for (const { element, url, alt } of records) {
          const note = element.parentElement
          if (note) {
            resetTrigger(note)
            note.className = 'image-note'
            note.textContent = texts.image(alt || note.title)
          }
          URL.revokeObjectURL(url)
        }
      })

      async function load(node: HTMLElement) {
        if (node.hasAttribute('data-oversize')) return fallback(node, texts, 'too-large')
        const result = await documentImage(node.dataset['imageSource']!, path, (address) =>
          api.preview.documentImage(address)
        )
        if (controller.signal.aborted || !container.contains(node)) return
        if ('reason' in result) {
          if (result.reason === 'external') return offer(node)
          return fallback(node, texts, result.reason)
        }
        display(node, result)
      }

      function release(index: number) {
        const record = records[index]!
        remaining += record.blob.size
        URL.revokeObjectURL(record.url)
        records.splice(index, 1)
        images.value = records.filter((record) => record.element.dataset['loaded'] === 'true')
      }

      function offer(node: HTMLElement) {
        const url = imageAddress(node.dataset['imageSource']!)
        if (!url) return fallback(node, texts, 'outside')
        const host = node.ownerDocument.createElement('span')
        node.after(host)
        remote.value = [
          ...remote.value,
          {
            id: ++serial,
            host,
            address: url.href,
            show: (result: Picture) => {
              if (!controller.signal.aborted && container.contains(node)) display(node, result)
            },
            reset: () => {
              const at = records.findIndex((record) => record.element.parentElement === node)
              if (at >= 0) release(at)
              resetTrigger(node)
              node.className = 'image-note'
              node.textContent = texts.image(node.dataset['alt'] || url.hostname)
            }
          }
        ]
      }

      function display(node: HTMLElement, result: Picture) {
        if (remaining < result.data.byteLength || records.length >= maxImages) return fallback(node, texts, 'too-large')
        remaining -= result.data.byteLength
        const blob = new Blob([Uint8Array.from(result.data)], { type: result.mimeType })
        const url = URL.createObjectURL(blob)
        const image: DocumentImage = {
          element: node.ownerDocument.createElement('img'),
          url,
          alt: node.dataset['alt'] ?? '',
          title: node.dataset['caption'] ?? '',
          blob,
          ...(result.path ? { path: result.path } : {})
        }
        records.push(image)
        show(node, image, texts, controller.signal, () => {
          if (controller.signal.aborted || !container.contains(image.element)) return
          image.element.dataset['loaded'] = 'true'
          node.tabIndex = 0
          node.setAttribute('role', 'button')
          node.setAttribute('aria-haspopup', 'dialog')
          node.setAttribute('aria-label', t.imageViewer.open(image.alt || image.title || t.imageViewer.title))
          images.value = records.filter((record) => record.element.dataset['loaded'] === 'true')
        })
      }

      async function loadAll(nodes: NodeListOf<HTMLElement>) {
        for (const [index, node] of nodes.entries()) {
          if (controller.signal.aborted) break
          if (requested.has(node) || !container.contains(node)) continue
          requested.add(node)
          if (index >= maxImages || remaining <= 0) fallback(node, texts, 'too-large')
          else await load(node)
        }
      }
      // Nur entfernte Elemente verlieren ihre Blob-Adresse. Dieselbe Datei
      // mit geändertem Absatz behält auch noch laufende Bildanfragen.
      const stop = watch(
        () => props.html,
        (html) => {
          remote.value = remote.value.filter((target) => container.contains(target.host))
          for (let i = records.length - 1; i >= 0; i--) {
            const record = records[i]!
            if (container.contains(record.element)) continue
            release(i)
          }
          images.value = records.filter((record) => record.element.dataset['loaded'] === 'true')
          if (html.includes('data-image-source='))
            void loadAll(container.querySelectorAll<HTMLElement>('[data-image-source]'))
        },
        { immediate: true, flush: 'post' }
      )
    },
    { flush: 'post' }
  )
  return { images, remote }
}
