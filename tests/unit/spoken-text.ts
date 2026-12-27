/** Der Text eines Elements, wie ein Screenreader ihn vorliest: ohne alles mit `aria-hidden`. */
export function spokenText(element: Element): string {
  const copy = element.cloneNode(true) as Element
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
  return copy.textContent.replace(/\s+/g, ' ').trim()
}
