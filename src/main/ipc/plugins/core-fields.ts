// Die Auswahl gilt nur für vertrauenswürdige Kernteile. Ein Blatt ist ein
// fachlicher Dienst, keine Kopie. Die Bündel darüber werden neu aufgebaut.
type Selection = { readonly [name: string]: true | Selection }
export type CoreFields<T> = { readonly [K in keyof T]-?: true | CoreFields<NonNullable<T[K]>> }

function select(source: unknown, fields: Selection): unknown {
  if (!source || typeof source !== 'object') return source
  const view = {}
  for (const [name, selection] of Object.entries(fields)) {
    if (!Object.hasOwn(source, name)) continue
    // Der Dialogadapter kann während einer Registrierung wechseln. Nur für
    // erlaubte Schlüssel den jeweils aktuellen Dienst lesen.
    const get = (): unknown => (Object.hasOwn(source, name) ? Reflect.get(source, name) : undefined)
    Object.defineProperty(view, name, {
      enumerable: true,
      get: selection === true ? get : () => select(get(), selection)
    })
  }
  return Object.freeze(view)
}

// Die Typgrenze der internen Verdrahtung. Die generische öffentliche Plugin-API
// bekommt weder den Zusammenbau noch Zugriff auf die Auswahl.
export function coreFields<T>(parts: T, fields: Selection = {}): T {
  return select(parts, fields) as T
}
