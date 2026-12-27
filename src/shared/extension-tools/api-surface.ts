/**
 * Die Fläche der API v1, wie eine Erweiterung sie nutzt (`ExtensionApi` in `../extension-api/api.ts`), als Daten für
 * das MCP-Werkzeug `describe_api` (erweiterungen/17): je Bereich ein Satz, je Methode ihre Signatur und ihre Gründe.
 * Die Typen halten die Tabelle bei der API: Jeder Bereich und jede Methode von `ExtensionApi` muss hier stehen, keine
 * andere, und die Gründe einer Methode sind genau die ihres Ergebnisses (bei `follow` und `poll` die des Handlers).
 * Die Texte sind Englisch wie die Beschreibungen der Werkzeuge (`./tools.ts`); Kanäle des Hosts stehen hier nicht.
 */
import type { ExtensionApi } from '../extension-api/api'
import { CALL_REASONS } from '../extension-api/own-contract'

type Reason<T> = T extends { readonly reason: infer R extends string } ? R : never

/** Die Gründe einer Methode: aus ihrem Ergebnis und, bei `follow` und `poll`, aus dem Stand, den der Handler bekommt. */
type ReasonOf<F> = F extends (...args: infer P) => infer R
  ? | Reason<Awaited<R>>
    | (P extends readonly [unknown, unknown, (state: infer S) => void, ...unknown[]] ? Reason<S> : never)
  : never

/** Eine Methode: Signatur mit Ergebnis, und alle Gründe, aus denen sie nicht geht. */
interface MethodSpec<F> {
  readonly signature: string
  readonly reasons: readonly ReasonOf<F>[]
}

type Area = Exclude<keyof ExtensionApi, 'id'>

interface AreaSpec<T> {
  readonly about: string
  readonly methods: { readonly [M in keyof T]-?: MethodSpec<T[M]> }
}

/** Prüft, dass `reasons` jeden Grund von `F` nennt: Fehlt einer, passt der Typ nicht. */
const all =
  <F>() =>
  <const T extends readonly ReasonOf<F>[]>(
    signature: string,
    reasons: T & ([ReasonOf<F>] extends [T[number]] ? unknown : { missing: Exclude<ReasonOf<F>, T[number]> })
  ): MethodSpec<F> => ({ signature, reasons })

type Api<A extends Area, M extends keyof NonNullable<ExtensionApi[A]>> = NonNullable<ExtensionApi[A]>[M]

const READ = ['not-open', 'missing', 'not-a-file', 'outside', 'too-large', 'not-text', 'failed'] as const
const WRITE = ['expect-required', 'blocked', 'locked', 'changed', 'exists', 'denied', 'no-space', 'read-only'] as const
const TICKET = [
  'not-open',
  'changed',
  'blocked',
  'criteria',
  'closed',
  'column',
  'triage',
  'outside',
  'unsupported',
  'gone',
  'limit',
  'sunset',
  'missing',
  'failed'
] as const

export const API_SURFACE: { readonly [A in Area]: AreaSpec<NonNullable<ExtensionApi[A]>> } = {
  environment: {
    about: 'The active folder: of the window, in the extension host the one of the focused window.',
    methods: {
      active: all<Api<'environment', 'active'>>()('active() → { environment }', ['none'])
    }
  },
  files: {
    about:
      'Text files of an environment; entry is relative with /. update needs the read version or "absent". ' +
      'Files of Claude Code (.claude/, .mcp.json, CLAUDE.md …) are blocked.',
    methods: {
      read: all<Api<'files', 'read'>>()('read(environment, entry) → { text, version }', READ),
      update: all<Api<'files', 'update'>>()('update(environment, entry, text, { expect }) → { version }', [
        ...READ,
        ...WRITE
      ]),
      follow: all<Api<'files', 'follow'>>()(
        'follow(environment, entry, handler(state)) → unsubscribe; reports each new state, folders a window shows',
        READ
      ),
      poll: all<Api<'files', 'poll'>>()(
        'poll(environment, entry, handler(state), { everyMs? }) → unsubscribe; at least 1000 ms, default 5000',
        READ
      )
    }
  },
  sessions: {
    about:
      'Sessions of an environment, CLI and native (Claude, Codex), status as a word; start opens the "New session" dialog.',
    methods: {
      list: all<Api<'sessions', 'list'>>()(
        'list(environment) → { sessions: { id, kind, provider, status, title?, lastRun? }[] }',
        ['not-open']
      ),
      status: all<Api<'sessions', 'status'>>()('status(environment, sessionId) → { status }', ['not-open', 'unknown']),
      start: all<Api<'sessions', 'start'>>()('start(environment, { template }) → { asked: true }', [
        'not-open',
        'unknown-template'
      ])
    }
  },
  tickets: {
    about: 'Tickets of the board; write only through writeTicket with the read hash.',
    methods: {
      list: all<Api<'tickets', 'list'>>()('list(environment) → { tickets: TicketInfo[] }', ['not-open']),
      read: all<Api<'tickets', 'read'>>()('read(environment, path) → { ticket }', ['not-open', 'missing']),
      writeTicket: all<Api<'tickets', 'writeTicket'>>()(
        'writeTicket(environment, path, { hash, change }) → { ticket }',
        TICKET
      )
    }
  },
  commands: {
    about: 'Own commands <id>.<command>, and app menu commands for view and navigation only.',
    methods: {
      run: all<Api<'commands', 'run'>>()('run(id) → { ran: true }', [
        'no-window',
        'unknown-command',
        'not-allowed',
        'failed'
      ])
    }
  },
  settings: {
    about: 'Settings declared in the manifest; folder settings need the environment.',
    methods: {
      get: all<Api<'settings', 'get'>>()('get(environment?) → { [key]: value }, defaults for missing values', []),
      set: all<Api<'settings', 'set'>>()('set(key, value, environment?) → { saved: true }', [
        'unknown-setting',
        'invalid-value',
        ...READ,
        ...WRITE
      ])
    }
  },
  data: {
    about: 'A JSON object of the extension in the user data folder; no localStorage.',
    methods: {
      loadData: all<Api<'data', 'loadData'>>()('loadData() → { data }', ['unreadable']),
      saveData: all<Api<'data', 'saveData'>>()('saveData(data) → { saved: true }, up to 1 MB', ['failed', 'too-large'])
    }
  },
  diagnostics: {
    about:
      'Optional for a main part with named diagnostics in its manifest. The host supplies identity and timing. Never send text or paths.',
    methods: {
      start: all<Api<'diagnostics', 'start'>>()("start(operation) → finish('ok' | 'failed') or undefined", [])
    }
  },
  logger: {
    about: 'Lines in the app log with the extension id; no user content.',
    methods: {
      error: all<Api<'logger', 'error'>>()('error(text)', []),
      warn: all<Api<'logger', 'warn'>>()('warn(text)', []),
      info: all<Api<'logger', 'info'>>()('info(text)', []),
      debug: all<Api<'logger', 'debug'>>()('debug(text)', [])
    }
  },
  events: {
    about: 'Read core events and own ext.<id>.* (and those of extensions in uses); see list_events.',
    methods: {
      on: all<Api<'events', 'on'>>()(
        'on(name, handler(event), { where }) → unsubscribe; where: payload fields, a word or { prefix }',
        []
      ),
      once: all<Api<'events', 'once'>>()('once(name, handler(event), { where }) → unsubscribe; first match only', []),
      since: all<Api<'events', 'since'>>()('since(cursor) → { events, more }', ['expired']),
      publish: all<Api<'events', 'publish'>>()('publish(name, payload) → { id }; only own ext.<id>.*', [
        'not-own',
        'not-running',
        'unknown-event',
        'invalid-payload'
      ])
    }
  },
  git: {
    about:
      'Read Git with named functions only, no writing and no free git command; the same ids and words as git.* events.',
    methods: {
      state: all<Api<'git', 'state'>>()(
        "state(environment, checkout?) → { checkout, branch, head, status, upstream }; checkout '' is the main folder",
        ['unknown-environment', 'no-git', 'not-a-repository', 'unknown-checkout', 'failed']
      )
    }
  },
  ext: {
    about: 'The own contract ext.<id>.*: the renderer part calls the main part in the extension host.',
    methods: {
      call: all<Api<'ext', 'call'>>()('call(entry, input) → { output }', CALL_REASONS)
    }
  },
  workflows: {
    about:
      'Intercept workflows before a run and before each task (main part only, levels from intercepts in the ' +
      'manifest). Answer { allow: true }, { allow: true, change } or { reject: reason } within 5 s.',
    methods: {
      intercept: all<Api<'workflows', 'intercept'>>()('intercept(level, handler(step)) → unsubscribe', [
        'not-declared',
        'not-main'
      ])
    }
  },
  status: {
    about:
      'One word of the own catalog in the status bar of an environment (keys from contributes.status.words), at ' +
      'most one per extension, no own colour; the last one set applies.',
    methods: {
      set: all<Api<'status', 'set'>>()('set(word | undefined) → { set: true }', ['unknown-word', 'not-running'])
    }
  }
}
