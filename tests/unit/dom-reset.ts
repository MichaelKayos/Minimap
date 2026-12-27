/**
 * Im Projekt `dom` teilen sich die Testdateien eines Workers ein happy-dom (ohne Isolation, infrastructure/27).
 * `snapshotDom` merkt sich vor einer Datei, was Tests gern umbiegen (eigene Eigenschaften der Prototypen von Elementen,
 * `document` und `<html>`, Attribute von `<html>` und `<body>`, den Titel), und gibt eine Funktion zurück, die das nach der Datei wiederherstellt und das Dokument,
 * die Speicher und die Zwischenablage leert. So sieht jede Datei das Dokument, das sie mit eigenem Worker sähe.
 */
type Descriptors = Record<PropertyKey, PropertyDescriptor>

const same = (a: PropertyDescriptor, b: PropertyDescriptor | undefined): boolean =>
  b !== undefined && a.value === b.value && a.get === b.get && a.set === b.set

function restoreOwnProperties(target: object, before: Descriptors): void {
  const now = Object.getOwnPropertyDescriptors(target) as Descriptors
  for (const key of Reflect.ownKeys(now)) {
    if (!(key in before)) Reflect.deleteProperty(target, key)
  }
  for (const key of Reflect.ownKeys(before)) {
    const descriptor = before[key] as PropertyDescriptor
    if (!same(descriptor, now[key])) Object.defineProperty(target, key, descriptor)
  }
}

const attributesOf = (element: Element): [string, string][] =>
  Array.from(element.attributes, ({ name, value }) => [name, value])

function restoreAttributes(element: Element, before: [string, string][]): void {
  for (const name of element.getAttributeNames()) element.removeAttribute(name)
  for (const [name, value] of before) element.setAttribute(name, value)
}

export function snapshotDom(): () => Promise<void> {
  const targets: object[] = [
    Node.prototype,
    Element.prototype,
    HTMLElement.prototype,
    document,
    document.documentElement
  ]
  const before = targets.map((target) => Object.getOwnPropertyDescriptors(target) as Descriptors)
  const root = attributesOf(document.documentElement)
  const body = attributesOf(document.body)
  const title = document.title
  return async () => {
    targets.forEach((target, index) => restoreOwnProperties(target, before[index] as Descriptors))
    restoreAttributes(document.documentElement, root)
    restoreAttributes(document.body, body)
    document.body.innerHTML = ''
    document.title = title
    ;(document.activeElement as HTMLElement | null)?.blur()
    localStorage.clear()
    sessionStorage.clear()
    await navigator.clipboard.write([])
  }
}
