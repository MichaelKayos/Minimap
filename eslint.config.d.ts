// Typen für die Listen, die tests/lint aus eslint.config.js liest (tsc liest .js ohne allowJs nicht).
type ModuleRow = { paths?: string[]; patterns?: unknown; allowed?: string[]; in?: string[]; message: string }
type ModuleName =
  | 'sdk'
  | 'claudeFiles'
  | 'platform'
  | 'electron'
  | 'nodePty'
  | 'chokidar'
  | 'node'
  | 'fs'
  | 'childProcess'
  | 'adapters'
  | 'explorer'
  | 'vue'
export declare const allowedModules: Record<ModuleName, ModuleRow>
export declare const appShellAdapter: string
export declare const platformChoice: string
export declare const parentPortOwners: string[]
export declare const electronExceptions: string[]
export declare const envReaders: string[]
export declare const envHandoffReaders: string[]
export declare const windowKeyFile: string
export declare const domEventFile: string
export declare const commandKeysFile: string
export declare const ownWindowKeys: string[]
export declare const nodeGlobalNames: string[]
export declare const ptyHandleOwners: string[]
declare const config: import('eslint').Linter.Config[]
export default config
