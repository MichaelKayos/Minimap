import type { AbsolutePath } from '../../shared/brands'
import type { ExtensionTarget, ExtensionReason, ExtensionTool } from '../../shared/sessions/native-extensions'
import type { Refused } from '../../shared/file-problem'
export type ExtensionFailure = Refused<ExtensionReason>
export interface ExtensionServer {
  command: string
  transport: 'stdio' | 'http'
  fingerprint: string
}
export interface Catalog {
  tools: ExtensionTool[]
  partial: boolean
  digest: string
}
export interface ToolInvocation {
  name: string
  json: string
  digest: string
}
export interface NativeExtensions {
  inspect(provider: string, cwd: AbsolutePath, target: ExtensionTarget): Promise<ExtensionFailure | ExtensionServer>
  execute(input: {
    provider: string
    cwd: AbsolutePath
    target: ExtensionTarget
    fingerprint: string
    signal: AbortSignal
    allowed: () => boolean
    call?: ToolInvocation | undefined
  }): Promise<ExtensionFailure | Catalog | { text: string; failed: boolean; partial: boolean }>
}
