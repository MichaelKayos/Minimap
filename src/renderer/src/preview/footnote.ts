/** Referenzen gelten nur innerhalb dieses Artikels, auch wenn die andere Hälfte dieselbe Datei zeigt. */
export function visitFootnote(event: MouseEvent) {
  const marker = (event.target as Element).closest<HTMLElement>('.footnote-ref button,button.footnote-backref')
  const root = event.currentTarget
  if (!marker || !(root instanceof Element)) return false
  event.preventDefault()
  const back = marker.dataset['back']
  const key = back ?? marker.dataset['note']
  if (!key || !/^\d+(?:-\d+)?$/.test(key)) return true
  const selector = back ? `button[data-ref="${key}"]` : `li[data-footnote="${key}"]`
  const target = root.querySelector<HTMLElement>(selector)
  target?.focus({ preventScroll: true })
  target?.scrollIntoView?.({ block: 'center' })
  return true
}
