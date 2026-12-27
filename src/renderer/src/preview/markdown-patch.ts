/** Nur HTML aus dem abgeschotteten Markdown-Renderer. Verglichen wird die
 * Ausgabe des Workers, nicht der durch Faltung oder Bilder veränderte DOM. */
function parse(html: string) {
  const template = document.createElement('template')
  template.innerHTML = html
  return [...template.content.childNodes]
}

/** Eine neue Zeile weiter oben kann die Nummer ändern. Die verschachtelten
 * Nummern einer Liste gehören dagegen zum vollständigen Vergleich. */
function key(node: ChildNode) {
  if (!(node instanceof Element)) return node.nodeValue
  return node.outerHTML.replace(/^(<[^>]*?) data-source-block="\d+"/, '$1')
}

function retained(before: ChildNode[], after: ChildNode[], shown: ChildNode[]) {
  const positions = new Map<string | null, number[]>()
  for (let index = before.length - 1; index >= 0; index--) {
    const id = key(before[index]!)
    const list = positions.get(id) ?? []
    list.push(index)
    positions.set(id, list)
  }
  let previous = -1
  return after.map((node) => {
    // Zeilenumbrüche hinter unveränderten Elementen bleiben ebenfalls stehen.
    if (!(node instanceof Element)) {
      if (!before[previous + 1]?.isEqualNode(node)) return undefined
      return shown[++previous]
    }
    const list = positions.get(key(node))
    while (list?.length) {
      const index = list.pop()!
      if (index <= previous) continue
      previous = index
      return shown[index]
    }
    return undefined
  })
}

function updateNumber(node: ChildNode, after: ChildNode) {
  if (node instanceof HTMLElement && after instanceof HTMLElement && after.hasAttribute('data-source-block')) {
    const id = after.dataset['sourceBlock']!
    if (node.dataset['sourceBlock'] !== id) node.dataset['sourceBlock'] = id
  }
}

/** Vorhandene Elemente bleiben an Ort und Stelle. Auch bei einer geänderten
 * Wortzahl vor dem bearbeiteten Absatz behalten Bilder und Auswahl ihre Knoten. */
export function patchMarkdown(root: HTMLElement, previous: string, current: string) {
  const before = parse(previous)
  const after = parse(current)
  const shown = [...root.childNodes]
  if (shown.length !== before.length) {
    root.replaceChildren(...after)
    return
  }
  const reuse = retained(before, after, shown)
  const keep = new Set(reuse)
  const details = [...root.querySelectorAll('details')]
  for (const node of shown) if (!keep.has(node)) node.remove()
  let boundary = root.firstChild
  for (const [index, node] of after.entries()) {
    const existing = reuse[index]
    if (existing) {
      updateNumber(existing, node)
      boundary = existing.nextSibling
    } else root.insertBefore(node, boundary)
  }
  root.querySelectorAll('details').forEach((element, index) => {
    const old = details[index]
    if (
      old &&
      !keep.has(element) &&
      old.dataset['initial'] === element.dataset['initial'] &&
      old.dataset['kind'] === element.dataset['kind']
    )
      element.open = old.open
  })
}
