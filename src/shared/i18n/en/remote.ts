import { routines } from './remote-routines'
import { remoteAbout } from './remote-about'
import { remoteAgents } from './remote-agents'
import { remoteAsks } from './remote-asks'
import { remoteImages } from './remote-images'
import { remoteMentions } from './remote-mentions'
import { remoteChecks } from './remote-checks'
import { remoteChats } from './remote-chats'
import { remoteActivity } from './remote-activity'
import { remoteEnding } from './remote-ending'
import { remoteGroups } from './remote-groups'
import { remoteOwners } from './remote-owners'
import { remoteLinks } from './remote-links'
import { remotePages } from './remote-pages'
import { remoteProjects } from './remote-projects'
import { remotePulls } from './remote-pulls'
import { remoteQuestions } from './remote-questions'
import { remoteRefused } from './remote-refused'
import { remoteInbox } from './remote-inbox'
import { remoteUpdateText } from './remote-update'
import { remoteTarget } from './remote-target'
import { remoteTree } from './remote-tree'
import { remoteWork } from './remote-work'
import { remoteVerdict } from './remote-verdict'
import { remoteStarting } from './remote-start'
import { remoteLapsed } from './remote-lapsed'
import { remoteLoading } from './remote-loading'
import { remoteWaiting } from './remote-waiting'
import { remoteWake } from './remote-wake'
import { remoteMenu } from './remote-menu'
import { sessionStart } from './session-start'

export const remote = {
  tool: 'Tool',
  branch: 'Start a branch',
  events: 'Let this chat wake itself',
  pages: 'Publish reports',
  links: 'Change a link',
  notification: 'Minimap needs your attention.',
  notifications: 'Notify me',
  whileOpen: 'While the page is open',
  sight: { title: 'View', tell: 'Share the open session' },
  notAllowed: 'Not allowed in the browser',
  reconnecting: 'Reconnecting',
  installHelp:
    'Open the browser menu and choose Install or Add to Home Screen. Some browsers require a trusted certificate. Pair again if the installed app uses separate storage.',
  install: 'Install',
  keyWarning: 'Send this key to the running terminal?',
  keys: 'Keyboard',
  interrupt: 'Ctrl+C',
  backspace: 'Delete',
  tab: 'Tab',
  escape: 'Esc',
  enter: 'Enter',
  type: 'Insert text',
  question: 'Question',
  file: 'File change',
  command: 'Command',
  confirmAll: 'Allow everything else in this chat?',
  reply: 'Reply',
  ownAnswer: 'Your own answer',
  recommended: 'Recommended',
  deny: 'Decline',
  approve: 'Approve once',
  held: {
    'credential-file': (count: number, names: string) =>
      `Content not shown: ${count === 1 ? 'file' : 'files'} with credentials${names && ` (${names})`}. Review and approve on the PC.`,
    'unclear-files': () => 'Content not shown: affected files unclear. Review and approve on the PC.'
  },
  pairing: 'Checking the local network…',
  custom: 'Custom certificate. Check its address and issuer on the phone.',
  self: 'Local certificate. Compare this fingerprint with the browser certificate before trusting it.',
  fingerprint: 'Certificate · SHA-256',
  clear: 'No matching app block found.',
  unknown: 'Firewall status unknown.',
  blocked: 'Windows reports an inbound block for this app. Your phone may not connect.',
  checked: 'HTTPS works on this PC. Phone access still needs a check.',
  ...remoteActivity,
  expires: 'Expires',
  limit: 'Remove a device before pairing another.',
  allow: 'Allow approvals and terminal input',
  allowStart: 'Allow starting sessions',
  device: 'Device',
  remove: 'Revoke',
  devices: 'Paired devices',
  add: 'Pair another device',
  addFirst: 'Pair a device',
  title: 'Remote Control',
  trust: 'Unavailable. This may require a trusted certificate.',
  test: 'Connection test',
  scan: 'Scan on the same Wi-Fi and send a test message. This test has no access to projects or agents.',
  connected: 'Phone connected. Send a test message from your phone.',
  received: 'Test message received. The connection works.',
  testEnd: 'Close this window to stop. The test ends automatically after 30 minutes.',
  on: 'Sharing',
  paired: 'Device paired',
  forget: 'Forget all and stop',
  unsaved: 'Browser storage unavailable. Pair again on your next visit.',
  intro:
    'Allow this phone to view all live sessions on this computer and the pull requests of open projects, and to message chats in open projects, including later ones. In idea chats, the agent changes files in its own worktree without asking.',
  /** Ohne den Haken `autoStart`. */
  ends: 'Sharing stays on until you stop it or quit Minimap.',
  start: 'Enable Remote Control',
  stop: 'Stop Remote Control',
  autoStart: 'Enable when Minimap starts',
  gone: 'This session is no longer available.',
  followUp: 'Send follow-up',
  afterwards: 'Draft for later',
  waiting: remoteWaiting,
  lapsed: remoteLapsed,
  instructions: 'Scan on the same Wi-Fi. Each code pairs one device.',
  certificate: 'Could not set up HTTPS. Check ~/.minimap-remote.',
  'certificate-changed': 'Certificate changed: Remote Control starts only after you confirm it.',
  'certificate-not-saved': 'Remote Control did not start: the certificate could not be recorded in the profile.',
  certificateChange: {
    ask: 'Accept it only if you know about the change: a certificate you provided or another Minimap profile on this computer.',
    now: 'New certificate · SHA-256',
    before: 'Previous certificate · SHA-256',
    unknown: 'The previous certificate is not known.',
    accept: 'Accept certificate and turn on'
  },
  network: 'Could not start HTTPS. Check your network address and whether port 47831 is in use.',
  'removal-unsaved': 'Disconnected, but not saved: after Minimap restarts, the pairing applies again.',
  'right-unsaved': 'Permission revoked, but not saved: after Minimap restarts, it applies again.',
  'right-not-granted': 'Permission not granted: it could not be saved.',
  /** Chats mit einer Erlaubnis, deren Gerät sie nicht mehr geben dürfte (`RemoteLeft`). */
  left: {
    title: 'Permissions still in effect',
    removed: 'Removed device',
    takeBack: 'Revoke',
    takeBackFrom: (chat: string): string => `Revoke permissions: ${chat}`
  },
  notice: {
    unpaired: (device: string): string => `Device ${device} is not valid: entered outside Minimap.`,
    removed: (device: string): string => `Device ${device} is not valid: already removed.`,
    right: (device: string): string => `A permission of device ${device} is not valid: not granted in Minimap.`,
    unreadable: 'The device list cannot be read. No device is paired.',
    'journal-unreadable': 'The journal of access grants cannot be read. No device is paired.',
    'old-devices': 'Pair existing devices again once.'
  },
  unbuilt: 'The phone page is missing from this installation. Please reinstall Minimap.',
  loadingHelp: 'Page keeps loading?',
  firewall:
    'Check that both devices use the same Wi-Fi and that the PC firewall allows this app to receive TCP connections on port 47831 from your local network.',
  unavailable: 'Remote Control is unavailable.',
  pairTitle: 'Connect to your computer',
  code: 'Access code',
  codeMissing: (digits: number): string => (digits === 1 ? 'One digit left' : `${digits} digits left`),
  codeNotFound: 'There is no six-digit code in it.',
  openInSafari: 'Open in Safari',
  connectHere: 'Connect here',
  send: 'Send',
  placeholder: 'Message',
  denied: 'Check the access code.',
  offline: 'Disconnected. Check the PC and network.',
  refused: 'Send not confirmed. Check the chat before retrying.',
  inputRefused: remoteRefused,
  working: 'Working',
  steps: {
    sending: 'Sending …',
    offline: 'No connection, retrying …',
    starting: 'Received, starting agent …',
    thinking: 'Agent is thinking …',
    received: 'Received'
  },
  sending: 'Sending',
  images: remoteImages,
  waits: remoteLoading,
  mentions: remoteMentions,
  /** Projekte wählen und am Rechner öffnen (remote-control/83). */
  projects: remoteProjects,
  save: 'Save',
  rename: 'Rename',
  chatName: 'Chat name',
  chats: remoteChats,
  groups: remoteGroups,
  owners: remoteOwners,
  /** Unten kam etwas dazu, während man weiter oben liest. */
  newBelow: 'New message',
  news: 'New',
  copyAnswer: 'Copy answer',
  copyText: 'Copy text',
  ending: remoteEnding,
  you: 'You',
  agent: 'Agent',
  empty: 'Waiting for the first message',
  close: 'Close',
  busy: 'Connecting…',
  // Nur auf der Handyseite (src/renderer/src/phone/).
  asOf: (time: string): string => `As of ${time}`,
  disconnected: 'Connection lost',
  cut: 'Offline',
  since: (time: string): string => `Since ${time}`,
  byTerminal: 'Turned on at the terminal',
  back: 'Back',
  cancel: 'Cancel',
  /** Wo eine Session läuft (`RemoteRow.place`). */
  place: {
    chat: 'Chat',
    terminal: 'Terminal in Minimap',
    external: 'In the terminal',
    background: 'In the background',
    vscode: 'In VS Code',
    desktop: 'In the Claude desktop app'
  },
  project: 'Project',
  all: 'All',
  elsewhere: (count: number): string => (count === 1 ? '1 more needs you' : `${count} more need you`),
  asks: (kind: string, subject: string): string => `${kind}: ${subject}`,
  toRequest: 'View request',
  next: (title: string): string => `Next: ${title}`,
  closedProject: 'Project not open',
  readOnly: 'Read only',
  unseen: 'Unread',
  unseenBelow: 'Unread branches',
  earlier: 'Load older',
  checkThere: 'Check the session on the PC',
  noRight: 'Device not enabled',
  toDevice: 'View permissions',
  tabs: { home: 'Projects', chats: 'Chats', inbox: 'Inbox', pulls: 'Backlog', device: 'Settings' },
  inbox: remoteInbox,
  agents: remoteAgents,
  routines,
  about: remoteAbout,
  menu: remoteMenu,
  connection: 'Connection',
  computer: 'Computer',
  isConnected: 'Connected',
  version: 'Version',
  update: remoteUpdateText,
  verdict: remoteVerdict,
  wake: remoteWake,
  reports: remotePages,
  linked: remoteLinks,
  signOut: 'Sign out',
  confirmSignOut: 'Sign this device out?',
  thisDevice: 'This device',
  marker: 'ID',
  allowed: 'Allowed',
  off: 'Off',
  right: {
    read: 'Read',
    send: 'Send tasks',
    control: 'Approvals and terminal input',
    start: 'Start sessions'
  },
  branchOff: 'Branch off',
  /** Zum Vorlesen, was die beiden Knöpfe unterscheidet: Der eine sendet sofort, der andere wählt nur die Stelle. */
  branchHere: 'Branch off from this answer',
  tree: remoteTree,
  target: remoteTarget,
  /** Freigaben (remote-control/235). */
  approval: remoteAsks,
  /** Fragen der Agenten in eigenen Ansichten (remote-control/431). */
  questions: remoteQuestions,
  work: remoteWork,
  /** Neben „Einmal erlauben“: mehr erlauben oder den Lauf anhalten. */
  otherWays: 'More options',
  interruptRun: 'Interrupt',
  /** Aus einer Idee wird ein Draft-PR (remote-control/20). */
  idea: {
    one: 'Idea',
    welcome: 'What should we build?',
    noWriting: 'No provider may write here',
    /** Gespräch und Entwurf (remote-control/21). */
    view: 'View',
    talk: 'Conversation',
    draft: 'Draft',
    show: 'View draft',
    noDraft: 'No draft yet',
    complete: 'Draft complete',
    outcome: 'Outcome',
    decisions: 'Decisions',
    open: 'Open questions',
    tickets: 'Tickets',
    left: (count: number): string => (count === 1 ? 'Last question' : `${count} questions left`),
    /** Der Draft-PR (remote-control/22). */
    public: 'public',
    private: 'private',
    publish: 'Create draft PR',
    publishing: 'Saving to GitHub …',
    /** Die Nachricht des Commits; `name`: wie das Vorhaben heißt. */
    commit: (name: string): string => `Plan and tickets: ${name}`,
    /** Warum kein Draft-PR entstand oder er nicht den letzten Stand hat (`PublishReason`). */
    problem: {
      gone: 'Idea not available right now.',
      busy: 'The agent is still working.',
      'no-remote': 'Project has no repository on GitHub.',
      'signed-out': 'Not signed in to GitHub on the computer.',
      rights: 'No write access to the repository.',
      policy: 'The project requires Git hooks or signatures. Commit on the computer.',
      branch: 'The worktree has a different branch checked out.',
      foreign: 'The branch contains more than plan and tickets. Check on the computer.',
      empty: 'No draft yet.',
      changed: 'Repository or visibility has changed.',
      closed: 'Pull request closed.',
      handed: 'The pull request is with Autopilot.',
      commit: 'Commit failed.',
      push: 'Push failed.',
      github: 'GitHub is not responding.',
      unconfirmed: 'Unconfirmed.'
    }
  },
  newSession: 'New session',
  newChat: 'New chat',
  newChatIn: (project: string): string => `New chat in ${project}`,
  newIdea: 'New idea',
  /** Überschrift über den Vorgaben dieses Geräts. */
  newChats: 'New chats',
  prompt: sessionStart.prompt,
  folder: 'Working folder',
  folders: {
    main: sessionStart.mainFolder,
    worktree: 'New worktree',
    idea: 'Idea with draft PR'
  },
  /** Im Arbeitsordner arbeitet schon jemand. */
  sharedFolder: (folder: string): string => `${folder} · shared`,
  /** Steht vor dem Senden da, wenn der neue Chat dort begänne. */
  crowded: 'Someone is already working in the main folder.',
  provider: 'Provider',
  providerState: { 'signed-out': 'not signed in', unavailable: 'unavailable' },
  noProvider: 'No provider enabled',
  noProject: 'No project open',
  loading: 'Loading …',
  notLoaded: 'Not loaded',
  more: 'More',
  less: 'Less',
  unread: 'Options could not be read',
  retry: 'Try again',
  startSteps: remoteStarting,
  startProblem: {
    right: 'Device not enabled.',
    closed: 'Project not open.',
    changed: 'This selection is no longer possible on the PC.',
    'signed-out': 'Provider not signed in.',
    unavailable: 'Provider unavailable.',
    busy: 'Working folder in use.',
    setup: 'Setup commands need approval on the PC.',
    worktree: 'Worktree could not be prepared.',
    failed: 'Session could not be started.',
    empty: `${sessionStart.reasons.empty}.`,
    'too-large': `${sessionStart.reasons['too-large']}.`,
    'no-history': `${sessionStart.reasons['no-history']}.`,
    'no-pull': 'This work is no longer available.',
    'no-worktree': 'There is no worktree for this work.',
    handed: 'Autopilot has moved on.',
    diverged: 'The worktree cannot be brought up to date with GitHub.',
    'no-item': 'An attached item is no longer there.',
    github: 'GitHub is not responding.',
    begun: 'The first attempt already started a chat. Your new input was not sent.',
    slow: 'One step did not respond in time.',
    cancelled: 'The start was cancelled.',
    occupied: remoteStarting.busy,
    unconfirmed: 'Start unconfirmed.'
  },
  /** Was von einem gemerkten Start fehlt (remote-control/449). */
  startLapse: {
    part: (was: string, now: string): string => `“${was}” is no longer available. “${now}” applies now.`,
    project: (now: string): string => `The project you chose is no longer open. “${now}” applies now.`,
    accept: 'Accept',
    attached: 'The attachments did not survive the reload. Attach them again.'
  },
  worktreeKept: (branch: string): string => `Created and still there: ${branch}`,
  /** Die Übergabe eines Draft-PRs an den Autopiloten (remote-control/23). */
  autopilot: {
    give: 'Hand to Autopilot',
    takeBack: 'Take back',
    resume: 'Continue with Autopilot',
    state: { queued: 'Waiting for Autopilot', running: 'Autopilot is working', question: 'Autopilot needs you' },
    tickets: (count: number): string => (count === 1 ? '1 ticket' : `${count} tickets`),
    unanswered: (count: number): string => (count === 1 ? '1 open question' : `${count} open questions`),
    /** Warum Übergabe oder Zurücknehmen nicht ging (`HandoverRefusal`). */
    problem: {
      busy: 'The agent is still working.',
      missing: 'This work is no longer available.',
      open: 'Questions open or no tickets.',
      started: 'A computer has already started.',
      fork: 'The branch is in a fork.',
      unpushed: 'Not everything in the worktree is pushed yet.',
      'signed-out': 'Not signed in to GitHub on the computer.',
      rights: 'No write access to the repository.',
      github: 'GitHub is not responding.',
      uncertain: 'Unconfirmed.'
    }
  },
  checks: remoteChecks,
  pulls: remotePulls
}
