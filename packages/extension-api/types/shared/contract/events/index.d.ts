// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Der Ereigniskatalog (erweiterungen/14, ADR 0027, ADR 0033): eine geschlossene
 * Liste aus den Ereignissen des Kerns, je Bereich eine Datei, und denen der
 * Kern-Erweiterungen aus `corePlugins` (`events` in `definePlugin`,
 * architecture/123). Ein neues Ereignis: [Rezept](../../../../docs/howto/anfrage-oder-ereignis.md),
 * Abschnitt „Ereignis des Katalogs“. Jede Änderung an Name oder Nutzlast steht in
 * `docs/breaking-changes.md`.
 *
 * Die Typen sind statisch und vollständig, gleich ob eine Kern-Erweiterung gerade
 * läuft. Zur Laufzeit fehlen die Ereignisse einer abgeschalteten: Sie meldet
 * nichts, ein Abo darauf bekommt einen Grund, das Nachlesen überspringt sie
 * (`main/ipc/plugins/plugin-events.ts`).
 */
import * as v from 'valibot';
import type { CoreEvent, CoreEventEntry } from './define';
/** Die Ereignisse des Kerns selbst; keine Erweiterung darf sie senden. */
export declare const kernelEvents: readonly [CoreEventEntry<"session.status-changed", {
    status: "running" | "needs-you" | "free";
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    parent?: (string & v.Brand<"SessionId">) | undefined;
    sessionId: string & v.Brand<"SessionId">;
    kind: "native" | "cli";
    provider?: (string & v.Brand<"NativeProviderId">) | undefined;
}>, CoreEventEntry<"session.run-finished", {
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    result: "failed" | "interrupted" | "unknown" | "completed";
    sessionId: string & v.Brand<"SessionId">;
    kind: "native" | "cli";
    provider?: (string & v.Brand<"NativeProviderId">) | undefined;
}>, CoreEventEntry<"session.ended", {
    sessionId: string & v.Brand<"SessionId">;
    kind: "native" | "cli";
    provider?: (string & v.Brand<"NativeProviderId">) | undefined;
}>, CoreEventEntry<"ticket.created", {
    environment: string & v.Brand<"AbsolutePath">;
    ticket: string & v.Brand<"EntryPath">;
}>, CoreEventEntry<"ticket.moved", {
    environment: string & v.Brand<"AbsolutePath">;
    ticket: string & v.Brand<"EntryPath">;
    from: string & v.Brand<"ColumnId">;
    to: string & v.Brand<"ColumnId">;
}>, CoreEventEntry<"ticket.review-changed", {
    environment: string & v.Brand<"AbsolutePath">;
    ticket?: (string & v.Brand<"EntryPath">) | undefined;
}>, CoreEventEntry<"ticket.changed", {
    environment: string & v.Brand<"AbsolutePath">;
    ticket: string & v.Brand<"EntryPath">;
}>, CoreEventEntry<"environment.opened", {
    environment: string & v.Brand<"AbsolutePath">;
}>, CoreEventEntry<"environment.closed", {
    environment: string & v.Brand<"AbsolutePath">;
}>, CoreEventEntry<"terminal.ended", {
    terminalId: string & v.Brand<"TerminalId">;
    kind: "shell" | "start" | "attach" | "direct";
    end: "exited" | "open-failed" | "start-timeout" | "host-lost" | "killed";
}>, CoreEventEntry<"files.changed", {
    environment: string & v.Brand<"AbsolutePath">;
    folder: string & v.Brand<"EntryPath">;
}>, CoreEventEntry<"extension.enabled", {
    extension: string & v.Brand<"ExtensionId">;
    kind: "core" | "user";
}>, CoreEventEntry<"extension.disabled", {
    extension: string & v.Brand<"ExtensionId">;
    kind: "core" | "user";
    reason: "crashed" | "load-failed" | "incompatible-version" | "invalid-manifest" | "reserved-id" | "too-slow" | "name-conflict" | "switched-off";
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
}>, CoreEventEntry<"extension.reloaded", {
    extension: string & v.Brand<"ExtensionId">;
    kind: "core" | "user";
}>, CoreEventEntry<"workflow.run-started", {
    environment: string & v.Brand<"AbsolutePath">;
    workflow: string & v.Brand<"WorkflowId">;
    run: string & v.Brand<"RunId">;
    trigger: "event" | "manual" | "schedule" | "completion";
    source?: (string & v.Brand<"RunId">) | undefined;
}>, CoreEventEntry<"workflow.run-waiting", {
    for: "human" | "event" | "agent" | "limit" | "timer" | "interceptor";
    limit?: "steps" | "budget" | undefined;
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    run: string & v.Brand<"RunId">;
}>, CoreEventEntry<"workflow.run-resumed", {
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    run: string & v.Brand<"RunId">;
}>, CoreEventEntry<"workflow.run-ended", {
    by?: (string & v.Brand<"InterceptorId">) | undefined;
    reason?: (string & v.Brand<"RejectReason">) | undefined;
    outcome: "failed" | "cancelled" | "unknown" | "stopped" | "rejected" | "completed";
    limit?: "steps" | "budget" | undefined;
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    run: string & v.Brand<"RunId">;
}>, CoreEventEntry<"workflow.task-started", {
    task: string & v.Brand<"WorkflowTaskId">;
    kind: "human" | "prompt" | "agent" | "service" | "call";
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    run: string & v.Brand<"RunId">;
}>, CoreEventEntry<"workflow.task-ended", {
    by?: (string & v.Brand<"InterceptorId">) | undefined;
    reason?: (string & v.Brand<"RejectReason">) | undefined;
    task: string & v.Brand<"WorkflowTaskId">;
    outcome: "failed" | "unknown" | "rejected" | "skipped" | "completed";
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    run: string & v.Brand<"RunId">;
}>, CoreEventEntry<"workflow.activation-changed", {
    environment: string & v.Brand<"AbsolutePath">;
    workflow: string & v.Brand<"WorkflowId">;
    state: "off" | "active" | "paused";
}>, ...CoreEventEntry<"mcp-endpoint.token-renewed", Record<never, never>>[], CoreEventEntry<"access.requested", {
    level: "view" | "see" | "control";
    holder: {
        kind: "agent";
        agentId: string & v.Brand<"AgentId">;
    } | {
        kind: "client";
        clientId: string & v.Brand<"ClientId">;
    };
    environment: string & v.Brand<"AbsolutePath">;
}>, CoreEventEntry<"access.granted", {
    level: "view" | "see" | "control";
    duration: "app" | "15m" | "1h";
    holder: {
        kind: "agent";
        agentId: string & v.Brand<"AgentId">;
    } | {
        kind: "client";
        clientId: string & v.Brand<"ClientId">;
    };
    environment: string & v.Brand<"AbsolutePath">;
}>, CoreEventEntry<"access.ended", {
    level: "view" | "see" | "control";
    ending: "expired" | "revoked" | "declined";
    holder: {
        kind: "agent";
        agentId: string & v.Brand<"AgentId">;
    } | {
        kind: "client";
        clientId: string & v.Brand<"ClientId">;
    };
    environment: string & v.Brand<"AbsolutePath">;
}>];
/** Der ganze Katalog: die Ereignisse des Kerns, dann die der Kern-Erweiterungen in der Folge von `corePlugins`. */
export declare const coreEvents: (CoreEventEntry<"git.branch-changed", {
    from: string & v.Brand<"BranchName">;
    to: string & v.Brand<"BranchName">;
    environment: string & v.Brand<"AbsolutePath">;
    checkout: string & v.Brand<"CheckoutId">;
}> | CoreEventEntry<"git.head-moved", {
    from: string & v.Brand<"CommitHash">;
    to: string & v.Brand<"CommitHash">;
    branch: string & v.Brand<"BranchName">;
    environment: string & v.Brand<"AbsolutePath">;
    checkout: string & v.Brand<"CheckoutId">;
}> | CoreEventEntry<"git.status-changed", {
    state: "conflict" | "changes" | "clean" | "operation";
    environment: string & v.Brand<"AbsolutePath">;
    checkout: string & v.Brand<"CheckoutId">;
}> | CoreEventEntry<"git.upstream-changed", {
    state: "diverged" | "none" | "in-sync" | "ahead" | "behind";
    environment: string & v.Brand<"AbsolutePath">;
    checkout: string & v.Brand<"CheckoutId">;
}> | CoreEventEntry<"system-monitor.pressure-changed", {
    level: "high" | "normal" | "critical";
}> | CoreEventEntry<"inbox.message-received", {
    environment: string & v.Brand<"AbsolutePath">;
    message: string & v.Brand<"InboxMessageId">;
    from: "human" | "workflow" | "agent";
}> | CoreEventEntry<"inbox.message-answered", {
    environment: string & v.Brand<"AbsolutePath">;
    message: string & v.Brand<"InboxMessageId">;
}> | CoreEventEntry<"canvas.saved", {
    environment: string & v.Brand<"AbsolutePath">;
    canvas: string & v.Brand<"EntryPath">;
}> | CoreEventEntry<"worktrees.added", {
    environment: string & v.Brand<"AbsolutePath">;
    checkout: string & v.Brand<"CheckoutId">;
    branch: string & v.Brand<"BranchName">;
}> | CoreEventEntry<"worktrees.removed", {
    environment: string & v.Brand<"AbsolutePath">;
    checkout: string & v.Brand<"CheckoutId">;
    branch: string & v.Brand<"BranchName">;
}> | (CoreEventEntry<"interactions.changed", Record<never, never>> | CoreEventEntry<"interactions.access-changed", Record<never, never>> | CoreEventEntry<"interactions.library-changed", Record<never, never>> | CoreEventEntry<"interactions.links-changed", Record<never, never>> | CoreEventEntry<"interactions.pins-changed", Record<never, never>>) | CoreEventEntry<"pull-requests.label-added", {
    label: string & v.Brand<"LabelName">;
    environment: string & v.Brand<"AbsolutePath">;
    number: string & v.Brand<"PullRequestNumber">;
    branch: string & v.Brand<"BranchName">;
    base: string & v.Brand<"BranchName">;
    commit: string & v.Brand<"CommitHash">;
}> | CoreEventEntry<"pull-requests.opened", {
    environment: string & v.Brand<"AbsolutePath">;
    number: string & v.Brand<"PullRequestNumber">;
    branch: string & v.Brand<"BranchName">;
    base: string & v.Brand<"BranchName">;
    commit: string & v.Brand<"CommitHash">;
}> | CoreEventEntry<"pull-requests.ready-for-review", {
    environment: string & v.Brand<"AbsolutePath">;
    number: string & v.Brand<"PullRequestNumber">;
    branch: string & v.Brand<"BranchName">;
    base: string & v.Brand<"BranchName">;
    commit: string & v.Brand<"CommitHash">;
}> | CoreEventEntry<"pull-requests.checks-finished", {
    result: "failed" | "passed";
    environment: string & v.Brand<"AbsolutePath">;
    number: string & v.Brand<"PullRequestNumber">;
    branch: string & v.Brand<"BranchName">;
    base: string & v.Brand<"BranchName">;
    commit: string & v.Brand<"CommitHash">;
}> | CoreEventEntry<"pull-requests.review-submitted", {
    verdict: "approved" | "changes";
    environment: string & v.Brand<"AbsolutePath">;
    number: string & v.Brand<"PullRequestNumber">;
    branch: string & v.Brand<"BranchName">;
    base: string & v.Brand<"BranchName">;
    commit: string & v.Brand<"CommitHash">;
}> | CoreEventEntry<"pull-requests.merged", {
    environment: string & v.Brand<"AbsolutePath">;
    number: string & v.Brand<"PullRequestNumber">;
    branch: string & v.Brand<"BranchName">;
    base: string & v.Brand<"BranchName">;
    commit: string & v.Brand<"CommitHash">;
}> | CoreEventEntry<"session.status-changed", {
    status: "running" | "needs-you" | "free";
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    parent?: (string & v.Brand<"SessionId">) | undefined;
    sessionId: string & v.Brand<"SessionId">;
    kind: "native" | "cli";
    provider?: (string & v.Brand<"NativeProviderId">) | undefined;
}> | CoreEventEntry<"session.run-finished", {
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    result: "failed" | "interrupted" | "unknown" | "completed";
    sessionId: string & v.Brand<"SessionId">;
    kind: "native" | "cli";
    provider?: (string & v.Brand<"NativeProviderId">) | undefined;
}> | CoreEventEntry<"session.ended", {
    sessionId: string & v.Brand<"SessionId">;
    kind: "native" | "cli";
    provider?: (string & v.Brand<"NativeProviderId">) | undefined;
}> | CoreEventEntry<"ticket.created", {
    environment: string & v.Brand<"AbsolutePath">;
    ticket: string & v.Brand<"EntryPath">;
}> | CoreEventEntry<"ticket.moved", {
    environment: string & v.Brand<"AbsolutePath">;
    ticket: string & v.Brand<"EntryPath">;
    from: string & v.Brand<"ColumnId">;
    to: string & v.Brand<"ColumnId">;
}> | CoreEventEntry<"ticket.review-changed", {
    environment: string & v.Brand<"AbsolutePath">;
    ticket?: (string & v.Brand<"EntryPath">) | undefined;
}> | CoreEventEntry<"ticket.changed", {
    environment: string & v.Brand<"AbsolutePath">;
    ticket: string & v.Brand<"EntryPath">;
}> | CoreEventEntry<"environment.opened", {
    environment: string & v.Brand<"AbsolutePath">;
}> | CoreEventEntry<"environment.closed", {
    environment: string & v.Brand<"AbsolutePath">;
}> | CoreEventEntry<"terminal.ended", {
    terminalId: string & v.Brand<"TerminalId">;
    kind: "shell" | "start" | "attach" | "direct";
    end: "exited" | "open-failed" | "start-timeout" | "host-lost" | "killed";
}> | CoreEventEntry<"files.changed", {
    environment: string & v.Brand<"AbsolutePath">;
    folder: string & v.Brand<"EntryPath">;
}> | CoreEventEntry<"extension.enabled", {
    extension: string & v.Brand<"ExtensionId">;
    kind: "core" | "user";
}> | CoreEventEntry<"extension.disabled", {
    extension: string & v.Brand<"ExtensionId">;
    kind: "core" | "user";
    reason: "crashed" | "load-failed" | "incompatible-version" | "invalid-manifest" | "reserved-id" | "too-slow" | "name-conflict" | "switched-off";
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
}> | CoreEventEntry<"extension.reloaded", {
    extension: string & v.Brand<"ExtensionId">;
    kind: "core" | "user";
}> | CoreEventEntry<"workflow.run-started", {
    environment: string & v.Brand<"AbsolutePath">;
    workflow: string & v.Brand<"WorkflowId">;
    run: string & v.Brand<"RunId">;
    trigger: "event" | "manual" | "schedule" | "completion";
    source?: (string & v.Brand<"RunId">) | undefined;
}> | CoreEventEntry<"workflow.run-waiting", {
    for: "human" | "event" | "agent" | "limit" | "timer" | "interceptor";
    limit?: "steps" | "budget" | undefined;
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    run: string & v.Brand<"RunId">;
}> | CoreEventEntry<"workflow.run-resumed", {
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    run: string & v.Brand<"RunId">;
}> | CoreEventEntry<"workflow.run-ended", {
    by?: (string & v.Brand<"InterceptorId">) | undefined;
    reason?: (string & v.Brand<"RejectReason">) | undefined;
    outcome: "failed" | "cancelled" | "unknown" | "stopped" | "rejected" | "completed";
    limit?: "steps" | "budget" | undefined;
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    run: string & v.Brand<"RunId">;
}> | CoreEventEntry<"workflow.task-started", {
    task: string & v.Brand<"WorkflowTaskId">;
    kind: "human" | "prompt" | "agent" | "service" | "call";
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    run: string & v.Brand<"RunId">;
}> | CoreEventEntry<"workflow.task-ended", {
    by?: (string & v.Brand<"InterceptorId">) | undefined;
    reason?: (string & v.Brand<"RejectReason">) | undefined;
    task: string & v.Brand<"WorkflowTaskId">;
    outcome: "failed" | "unknown" | "rejected" | "skipped" | "completed";
    environment?: (string & v.Brand<"AbsolutePath">) | undefined;
    run: string & v.Brand<"RunId">;
}> | CoreEventEntry<"workflow.activation-changed", {
    environment: string & v.Brand<"AbsolutePath">;
    workflow: string & v.Brand<"WorkflowId">;
    state: "off" | "active" | "paused";
}> | CoreEventEntry<"mcp-endpoint.token-renewed", Record<never, never>> | CoreEventEntry<"access.requested", {
    level: "view" | "see" | "control";
    holder: {
        kind: "agent";
        agentId: string & v.Brand<"AgentId">;
    } | {
        kind: "client";
        clientId: string & v.Brand<"ClientId">;
    };
    environment: string & v.Brand<"AbsolutePath">;
}> | CoreEventEntry<"access.granted", {
    level: "view" | "see" | "control";
    duration: "app" | "15m" | "1h";
    holder: {
        kind: "agent";
        agentId: string & v.Brand<"AgentId">;
    } | {
        kind: "client";
        clientId: string & v.Brand<"ClientId">;
    };
    environment: string & v.Brand<"AbsolutePath">;
}> | CoreEventEntry<"access.ended", {
    level: "view" | "see" | "control";
    ending: "expired" | "revoked" | "declined";
    holder: {
        kind: "agent";
        agentId: string & v.Brand<"AgentId">;
    } | {
        kind: "client";
        clientId: string & v.Brand<"ClientId">;
    };
    environment: string & v.Brand<"AbsolutePath">;
}>)[];
type Catalog = (typeof coreEvents)[number];
/** Der Name eines Ereignisses des Katalogs. */
export type CoreEventName = Catalog['name'];
/** Der Name eines Ereignisses des Kerns selbst. */
export type KernelEventName = (typeof kernelEvents)[number]['name'];
/** Die Nutzlast des Ereignisses `N`. */
export type PayloadOf<N extends CoreEventName> = Extract<Catalog, {
    name: N;
}> extends CoreEventEntry<N, infer P> ? P : never;
/** Das Ereignis `N` mit Hülle, wie eine Verbindung es bekommt. */
export type CoreEventOf<N extends CoreEventName> = CoreEvent<N, PayloadOf<N>>;
export declare const coreEventNames: [CoreEventName, ...CoreEventName[]];
/** Irgendein Ereignis des Katalogs mit Hülle: so steht es auch im Journal (eine Zeile je Ereignis). */
export declare const coreEventSchema: v.GenericSchema<unknown, CoreEvent>;
/** Wem das Ereignis `name` gehört: `core`, die `id` einer Kern-Erweiterung, oder niemandem im Katalog. */
export declare function eventOwner(name: string): string | undefined;
/** Der Eintrag zu einem Namen des Katalogs. */
export declare function coreEventEntry<N extends CoreEventName>(name: N): CoreEventEntry<N, PayloadOf<N>>;
export type { CoreEvent } from './define';
