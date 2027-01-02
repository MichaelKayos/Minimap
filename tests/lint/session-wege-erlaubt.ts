/**
 * Die Wege am Session-Dienst vorbei, die es heute noch gibt (sessions/103, E381). Die Listen werden nur kürzer: Ein neuer
 * Weg gehört in den Dienst (ADR 0066), nicht hierher. Das genannte Ticket baut seine Zeilen ab und löscht sie hier.
 * `session-wege.ts` sagt, was als Weg zählt; `session-wege.test.ts` vergleicht genau, in beide Richtungen.
 */
import type { Kind } from './session-wege'

interface Row {
  /** Pfad unter `src/main`. */
  readonly file: string
  readonly calls: readonly string[]
}
/** Ein Weg, den ein Ticket abbaut. */
export interface Temporary extends Row {
  readonly ticket: `${string}/${number}`
}
/** Ein Aufruf, der kein eigener Weg ist und bleiben darf, mit Grund. */
export interface Kept extends Row {
  readonly reason: string
}

const REGISTER: readonly Temporary[] = [
  // Der zweite Schreiber der Datei: die alten Ablagen unter `links`, am Register vorbei.
  { file: 'adapters/app-data/session-links.ts', calls: ['APP_FILES.sessionRegister'], ticket: 'sessions/99' }
]

const START: readonly Temporary[] = [
  { file: 'sessions/native-verification.ts', calls: ['NativeConversation.start'], ticket: 'sessions/87' },

  // Der Lauf hinter `agent-inbox/delivery-turn.ts`: Zustellungen bleiben Läufe, bis das Ticket sie umstellt.
  { file: 'agent-inbox/turn-outcome.ts', calls: ['harnessTurn'], ticket: 'agent-inbox/72' }
]

const STOP: readonly Temporary[] = [
  // Archivieren und löschen.
  { file: 'ipc/routes/native.ts', calls: ['NativeSessions.deleteHistory'], ticket: 'sessions/126' },
  { file: 'ipc/routes/sessions.ts', calls: ['archiveSession'], ticket: 'sessions/126' }
]

export const TEMPORARY: Readonly<Record<Kind, readonly Temporary[]>> = { register: REGISTER, start: START, stop: STOP }

export const KEPT: Readonly<Record<Kind, readonly Kept[]>> = {
  register: [
    {
      file: 'sessions/session-service.ts',
      calls: [
        'abandoned',
        'activity',
        'background',
        'change',
        'commit',
        'discardStart',
        'finish',
        'forget',
        'markFirst',
        'markWriter',
        'moved',
        'project',
        'process',
        'providerEnded',
        'settle',
        'starterCurrent',
        'previousTerminal',
        'start',
        'terminal'
      ].map((name) => 'SessionRegister.' + name),
      reason: 'Nur der Session-Dienst besitzt den schreibenden Zugriff (sessions/105).'
    },
    {
      file: 'adapters/app-data/profile.ts',
      calls: ['APP_FILES.sessionRegister'],
      reason: 'Reicht dem Register seine Datei; geschrieben wird erst dort.'
    }
  ],
  start: [
    {
      file: 'sessions/ticket-turn.ts',
      calls: ['harnessTurn'],
      reason: 'Der gebundene Anbieter eröffnet den Ticketlauf über beginTurn und das Startertor.'
    },
    {
      file: 'sessions/autopilot-reply.ts',
      calls: ['BackgroundTurnControl.resume'],
      reason: 'Das Startertor prüft auch nach dem Erneuern des Session-Tokens die Herkunft.'
    },
    {
      file: 'sessions/session-control.ts',
      calls: ['resumeSession', 'resumeWithPrompt', 'NativeConversation.resume', 'NativeConversation.acceptLogin'],
      reason: 'Fortsetzen im Session-Dienst (sessions/108).'
    },
    {
      file: 'sessions/resume.ts',
      calls: ['AgentSessions.resumeInBackground'],
      reason: 'Der Dienst übergibt die geprüfte Fortsetzung dem Anbieter.'
    },
    {
      file: 'sessions/native-starts.ts',
      calls: [
        'NativeSessions.open',
        'NativeSessions.openLinked',
        'NativeSessions.fork',
        'startNative',
        'NativeConversation.start'
      ],
      reason:
        'Die nativen Befehle des Dienstes reservieren vor dem Öffnen und unterscheiden Ablehnung und ungewisse Übergabe.'
    },
    {
      file: 'sessions/start-native.ts',
      calls: ['NativeConversation.start'],
      reason: 'Kontext und Rechte werden direkt vor der Übergabe im Dienst geprüft.'
    },
    {
      file: 'ipc/routes/native.ts',
      calls: [
        'createNativeAutomations.command',
        'createHandoffs.send',
        'createNativeMail.command',
        'createNativeTeam.launch'
      ],
      reason: 'Fachbefehle für Post, Team und Übergabe. Nur der Dienst öffnet ihre Chats.'
    },
    {
      file: 'sessions/terminal-starts.ts',
      calls: ['startNewSession'],
      reason: 'Der Dienst bereitet den Arbeitsort vor und speichert den Start vor dem Aufruf.'
    },
    {
      file: 'sessions/terminal-launch.ts',
      calls: ['launchDirect'],
      reason: 'Start des vorbereiteten Befehls innerhalb des Dienstes.'
    },
    {
      file: 'sessions/launch-background.ts',
      calls: ['AgentSessions.startInBackground'],
      reason: 'Anbieteraufruf des Dienstes für den Hintergrundstart.'
    },
    {
      file: 'ipc/routes/shell.ts',
      calls: ['startDirect'],
      reason: 'Prüft den Fensterkontext für terminalStarts.direct.'
    },
    {
      file: 'ipc/routes/handoff-terminal.ts',
      calls: ['startDirect'],
      reason: 'Prüft die Freigabe zur Übergabe vor terminalStarts.direct.'
    },

    {
      file: 'agent-api/sessions/turns.ts',
      calls: ['NativeSessions.sendTurn'],
      reason: 'Der Handler von `sessions.send` steht hinter dem Tor.'
    },
    {
      file: 'app/account-sessions.ts',
      calls: ['AgentSessions.resumeInBackground', 'AgentSessions.startInBackground', 'BackgroundTurnControl.resume'],
      reason: 'Hüllt den Port des Anbieters ein und wählt das Konto; ruft nie von sich aus.'
    },
    {
      file: 'app/session-parts.ts',
      calls: ['AgentSessions.resumeInBackground', 'AgentSessions.startInBackground'],
      reason: 'Reicht den Port des Anbieters an die Starts weiter.'
    },
    {
      file: 'providers/account-turns.ts',
      calls: ['harnessTurn'],
      reason: 'Wählt das Konto für einen Lauf, den ein anderer beginnt.'
    },
    {
      file: 'providers/policy.ts',
      calls: ['harnessTurn'],
      reason: 'Die Freigabe selbst: letzte Station vor dem Anbieter, sie trägt den Lauf ein.'
    },
    {
      file: 'providers/read-only-reply.ts',
      calls: ['harnessTurn'],
      reason: 'Einzelner Lauf für Assistenten oder Routinen mit den Rechten des geprüften Profils.'
    },
    {
      file: 'agents/thought.ts',
      calls: ['harnessTurn'],
      reason: 'Ein Gedanke eines Agenten ist ein Lauf mit Nur-Lesen; die Freigabe trägt ihn ein.'
    }
  ],
  stop: [
    {
      file: 'sessions/session-control.ts',
      calls: ['NativeConversation.close', 'NativeConversation.stop', 'stopRunning'],
      reason: 'Anhalten im Session-Dienst (sessions/108).'
    },
    {
      file: 'sessions/end-native.ts',
      calls: ['NativeConversation.close'],
      reason: 'Der Dienst wartet vor dem Schließen auf den Abbruch.'
    },
    {
      file: 'sessions/native-starts.ts',
      calls: ['NativeSessions.deleteHistory'],
      reason: 'Nur der Dienst räumt eine abgelehnte erste Nachricht auf.'
    }
  ]
}
