/**
 * Der Katalog der Fähigkeiten des Kerns (erweiterungen/26): je Name seine Erklärung. Name und Eintrag passen per Typ
 * zusammen; ein Name ohne Eintrag oder ein Eintrag ohne Namen übersetzt nicht.
 *
 * Neben Beiträgen (viele, addiert, `src/main/ipc/plugins/contributions.ts` und die Behälter des Rahmens) sind
 * Fähigkeiten der zweite Weg, auf dem der Kern einen Dienst einer Erweiterung nutzt: Der Kern legt Name,
 * Schnittstelle und Regel fest und kennt keinen Anbieter. Eine Erweiterung nennt die Fähigkeit in ihren Daten
 * (`capabilities: ['<name>']`) und gibt die Umsetzung in ihrem Teil (`capabilities: { '<name>': … }`).
 */
import { agentDirectory } from './agent-directory'
import { agentProfiles } from './agent-profiles'
import type { CapabilitySpec, SideImpl } from './define'
import { designStudioTabs } from './design-studio-tabs'
import { inboxChats } from './inbox-chats'
import { messageDelivery } from './message-delivery'
import type { CapabilityName, OFFERED_BY } from './names'
import { pullRequestHandover } from './pull-request-handover'
import { pullRequestSource } from './pull-request-source'
import { pullRequestSessions } from './pull-request-sessions'
import { pullRequestView } from './pull-request-view'
import { reviewThreads } from './review-threads'
import { sessionTools } from './session-tools'
import { trustExemption } from './trust-exemption'
import { visualCheck } from './visual-check'
import { worktreeView } from './worktree-view'

export const capabilities = {
  'message-delivery': messageDelivery,
  'agent-directory': agentDirectory,
  'worktree-view': worktreeView,
  'review-threads': reviewThreads,
  'trust-exemption': trustExemption,
  'session-tools': sessionTools,
  'visual-check': visualCheck,
  'design-studio.tabs': designStudioTabs,
  'pull-request-source': pullRequestSource,
  'pull-request-view': pullRequestView,
  'pull-request-sessions': pullRequestSessions,
  'pull-request-handover': pullRequestHandover,
  'inbox-chats': inboxChats,
  'agent-profiles': agentProfiles
} as const satisfies { readonly [N in CapabilityName]: CapabilitySpec<N> }

type Catalog = typeof capabilities

/** Die Seite einer Fähigkeit: Haupt oder Renderer. */
export type CapabilitySideName = 'main' | 'renderer'

/** Die Namen der Fähigkeiten mit einer Seite `W`. */
type CapabilityOn<W extends CapabilitySideName> = {
  [N in CapabilityName]: Catalog[N] extends { readonly [K in W]: object } ? N : never
}[CapabilityName]

export type MainCapabilityName = CapabilityOn<'main'>
export type RendererCapabilityName = CapabilityOn<'renderer'>

/** Was ein Anbieter für Fähigkeit `N` auf Seite `W` gibt. */
export type ImplOf<N extends CapabilityName, W extends CapabilitySideName> = Catalog[N] extends {
  readonly [K in W]: infer S
}
  ? SideImpl<S>
  : never

/** Je Name seine Regel, für die Wahl der Anbieter (`./choose.ts`). */
export const capabilityRules: Readonly<Record<string, 'one' | 'many'>> = Object.fromEntries(
  Object.values(capabilities).map((spec) => [spec.name, spec.rule])
)

/** `true`, wenn eine Methode der Seite `main` von `S` synchron antwortet. */
type SyncMain<S> = S extends { readonly main: { readonly methods: infer M } }
  ? true extends { [K in keyof M]: M[K] extends { readonly sync: infer Sync } ? Sync : never }[keyof M]
    ? true
    : false
  : false

/**
 * Was `OFFERED_BY` für einen Katalog `C` erlaubt (erweiterungen/35): Eine Fähigkeit mit synchroner Haupt-Methode
 * bleibt `core`, denn über den Erweiterungs-Host geht nur, was ein Promise gibt.
 */
export type UserOfferable<C extends Readonly<Record<CapabilityName, CapabilitySpec>> = Catalog> = {
  readonly [N in CapabilityName]: SyncMain<C[N]> extends true ? 'core' : 'any' | 'core'
}

/** Übersetzt nur, wenn `OFFERED_BY` die Typsperre hält. */
type Offered<T extends UserOfferable> = T

/**
 * Die Haupt-Fähigkeiten, die Nutzer-Erweiterungen über den Erweiterungs-Host anbieten (erweiterungen/35): mit Seite
 * `main` und `OFFERED_BY` `any`.
 */
export type HostCapabilityName = {
  [N in MainCapabilityName]: Offered<typeof OFFERED_BY>[N] extends 'any' ? N : never
}[MainCapabilityName]
