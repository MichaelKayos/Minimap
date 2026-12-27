import { nextTick, shallowRef, watch, type Ref } from 'vue'
import { commandKeys } from '../../../shared/commands'
import type { SettingValue } from '../../../shared/settings'
import type { MarkdownBlock } from '../preview/markdown-blocks'
import type { DocumentSelection } from '../preview/document-selection'
import type { LineTarget } from '../preview/line-target'
import type { MenuItem } from '../menus/menu-items'
import { useReadingPositionsStore } from '../stores/reading-positions'
import { useSettingsStore } from '../stores/settings'
import { useDrawerStore } from '../stores/drawer'
import { api } from '../app/api'
import { useKeys } from './use-keys'
import { m } from './use-i18n'

type Mode = SettingValue<'markdownMode'>
interface Options {
  path: string
  mode: Ref<Mode>
  enabled: () => boolean
  active: () => boolean
  body: Readonly<Ref<HTMLElement | null>>
  blocks: Readonly<Ref<MarkdownBlock[] | undefined>>
  reveal: (element: Element) => void
  place: (target: LineTarget) => void
  cursor: () => { anchor: number; head: number; line: number } | undefined
}

const ignore = 'a,button,input,textarea,select,summary,[role="button"],[contenteditable]'

function elementOf(target: EventTarget | null) {
  return target instanceof Element && !target.closest(ignore)
    ? target.closest<HTMLElement>('[data-source-block]')
    : null
}

export function useMarkdownMode(options: Options) {
  const settings = useSettingsStore()
  const drawer = useDrawerStore()
  const menu = shallowRef<{ items: MenuItem[]; x: number; y: number }>()
  const mode = options.mode
  let last: Exclude<Mode, 'read'> = mode.value === 'split' ? 'split' : 'source'
  let destination: number | undefined

  const positions = useReadingPositionsStore()
  watch(
    options.enabled,
    (enabled, _old, cleanup) => {
      if (!enabled) return
      cleanup(
        positions.bindMode(options.path, {
          capture() {
            const cursor = mode.value === 'source' ? options.cursor() : undefined
            return cursor ? { anchor: cursor.anchor, head: cursor.head } : undefined
          },
          restore(source) {
            destination = undefined
            mode.value = source ? 'source' : 'read'
            if (source)
              void nextTick(() => options.place({ line: 1, offsets: { start: source.anchor, end: source.head } }))
          }
        })
      )
    },
    { immediate: true }
  )

  function lineOf(element: HTMLElement | null | undefined) {
    return element ? options.blocks.value?.[Number(element.dataset['sourceBlock'])]?.startLine : undefined
  }

  function readPosition() {
    const root = options.body.value
    if (!root) return undefined
    const selection = window.getSelection()?.anchorNode
    if (selection && root.contains(selection)) {
      const selected = lineOf(elementOf(selection.parentElement))
      if (selected) return selected
    }
    const top = root.getBoundingClientRect().top
    return lineOf(
      [...root.querySelectorAll<HTMLElement>('[data-source-block]')].find(
        (item) => item.getBoundingClientRect().bottom > top
      )
    )
  }

  function restore() {
    const line = destination
    if (!line) return
    const block = options.blocks.value?.findLast((item) => item.startLine <= line) ?? options.blocks.value?.[0]
    if (!block) return
    const element = options.body.value?.querySelector<HTMLElement>('[data-source-block="' + block.id + '"]')
    if (!element) return
    destination = undefined
    options.reveal(element)
    element.scrollIntoView({ block: 'center' })
  }
  watch(options.blocks, restore, { flush: 'post' })

  function switchTo(next: Mode, target?: number | DocumentSelection) {
    const line = typeof target === 'number' ? target : target?.startLine
    if (next === mode.value && line === undefined) return
    if (mode.value !== 'read') last = mode.value
    const fromReader = mode.value === 'read'
    const origin = line ?? (fromReader ? readPosition() : options.cursor()?.line)
    mode.value = next
    if (next !== 'read') last = next
    destination = next === 'source' ? undefined : origin
    void nextTick(() => {
      if (next !== mode.value) return
      if (typeof target === 'object')
        options.place({ line: target.startLine, offsets: { start: target.start, end: target.end } })
      else if (next !== 'read' && origin && (fromReader || line)) options.place({ line: origin })
      restore()
    })
  }

  function fromReader(event: MouseEvent) {
    if (!options.enabled()) return
    const line = lineOf(elementOf(event.target))
    if (!line) return
    if (event.type === 'dblclick') {
      if (settings.values.markdownDoubleClick) switchTo(last, line)
      return
    }
    event.preventDefault()
    event.stopPropagation()
    const item: MenuItem = {
      id: 'document-edit',
      label: m().files.markdown.editBlock,
      key: commandKeys(api.host.id, 'document-edit'),
      run: () => switchTo(last, line)
    }
    menu.value = { x: event.clientX, y: event.clientY, items: [item] }
  }

  useKeys(
    {
      'document-edit': () => {
        if (!options.enabled() || !options.active() || drawer.visible || drawer.rightDrawerVisible) return false
        switchTo(mode.value === 'read' ? last : 'read')
        return true
      }
    },
    { capture: true }
  )
  return { switchTo, fromReader, menu }
}
