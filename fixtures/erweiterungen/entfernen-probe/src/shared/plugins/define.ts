export interface Plugin {
  readonly id: string
  readonly uses?: readonly string[]
}

export const definePlugin = <const P extends Plugin>(plugin: P): P => plugin

export const checkedPlugins = <const L extends readonly Plugin[]>(list: L): L => list
