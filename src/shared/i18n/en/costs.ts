import type { CostsMessages } from '../de/costs'
import { durationUnits } from '../units'

export const costs: CostsMessages = {
  title: 'Costs',
  meta: {
    thisMachine: 'Sessions on this computer',
    team: (machines: number) => `Team sessions (${machines} computers)`,
    customPrices: 'custom prices'
  },
  range: {
    label: 'Period',
    choices: { 7: '7 days', 30: '30 days', all: 'All' },
    span: { 7: 'last 7 days', 30: 'last 30 days', all: 'all time' }
  },
  people: {
    label: 'Whose sessions',
    choices: { me: 'Only me', team: 'Team' }
  },
  actions: {
    prices: 'Configure prices',
    shareTeam: 'Save for the team',
    csv: 'Export CSV',
    csvEpic: 'CSV of the epic',
    csvFeature: 'CSV of the feature',
    csvTicket: 'CSV of the ticket',
    csvSession: 'CSV of the session',
    csvList: 'CSV of this list',
    enterPrice: 'Enter price',
    showAll: 'Show all',
    openTicket: 'Open ticket',
    openSession: 'Open session',
    linkTicket: 'Link to ticket'
  },
  amount: {
    estimated: 'estimated',
    reported: 'reported',
    unknown: 'Price unknown',
    plusUnknown: '+ unknown',
    belowCent: (cent: string) => `< ${cent}`,
    missing: '–'
  },
  duration: {
    ...durationUnits,
    fromTimestamps: (duration: string) => `${duration}, from timestamps`
  },
  share: {
    belowOne: '< 1%',
    ofFolder: (share: string) => `${share} of the folder`,
    ofEpic: (share: string) => `${share} of the epic`,
    ofFeature: (share: string) => `${share} of the feature`
  },
  figures: {
    tokens: 'tokens',
    input: 'input',
    output: 'output',
    runtime: 'runtime',
    modelTime: 'model time',
    sessions: (count: number) => (count === 1 ? 'session' : 'sessions'),
    subagents: 'subagents, included'
  },
  basis: {
    estimated: (prices: string, asOf: string) => `Estimated from ${prices}, as of ${asOf}.`,
    apiPrices: 'API prices',
    customPrices: 'custom prices',
    subscription: 'With a subscription you do not pay this amount.',
    reported: (count: number) =>
      count === 1
        ? 'Reported: what Claude Code states itself for 1 session, at list price (also with a subscription), including compactions and background calls.'
        : `Reported: what Claude Code states itself for ${count} sessions, at list price (also with a subscription), including compactions and background calls.`,
    reportedWhole: 'The reported amount counts whole sessions, including days outside the period.',
    unknownModelCost: 'Claude Code knows no price for one model; that part is missing.',
    includesOrigin: (count: number) =>
      count === 1 ? '1 fork includes its origin.' : `${count} forks include their origin.`,
    unknownPart: (tokens: string, models: string) => `Without ${tokens} tokens of ${models}: price unknown.`,
    unknownAll: (tokens: string, models: string) => `${tokens} tokens of ${models} have no price.`,
    running: 'The session is still running; the total grows.',
    runningOne: (title: string) => `"${title}" is still running; the total grows.`,
    runningMany: (count: number) => `${count} sessions are still running; the total grows.`
  },
  history: {
    title: 'History by day',
    label: {
      amount: (span: string) => `Estimated costs by day, ${span}`,
      tokens: (span: string) => `Tokens by day, ${span}`
    },
    day: (day: string, amount: string, tokens: string) => `${day}: ${amount}, ${tokens} tokens`,
    noTokens: (day: string) => `${day}: no tokens`,
    withoutPrice: (tokens: string) => `${tokens} of them without price`,
    peak: (day: string, value: string) => `Highest day: ${day}, ${value}`,
    unknownOnly: 'No price is known for these days.'
  },
  empty: {
    title: { 7: 'No tokens in the last 7 days', 30: 'No tokens in the last 30 days', all: 'No tokens yet' },
    lastActive: (day: string) => `Last active on ${day}.`
  },
  sections: {
    features: 'Features',
    featuresNote: 'each session counts once in the folder',
    epics: 'Epics',
    topSessions: 'Most expensive sessions',
    byTicketType: 'By ticket type',
    byProvider: 'By provider',
    byModel: 'By model',
    byEffort: 'By effort',
    byTokenKind: 'By kind of tokens',
    byTool: 'By tool',
    bySubagentType: 'Subagents by type',
    changedFiles: 'Changed files',
    started: 'Started sessions',
    startedNote: 'own totals, not included above',
    tickets: 'Tickets',
    sessions: 'Sessions',
    featureSessions: 'Sessions on the feature itself',
    epicSessions: 'Sessions linked to the epic',
    metrics: 'Metrics',
    bySkill: 'By skill',
    pullRequests: 'Pull requests'
  },
  groups: {
    noTicket: 'Without ticket',
    noEpic: 'Without epic',
    subagents: 'Subagents'
  },
  columns: {
    epic: 'Epic',
    feature: 'Feature',
    ticket: 'Ticket',
    ticketType: 'Ticket type',
    session: 'Session',
    status: 'Status',
    sessions: 'Sessions',
    start: 'Start',
    end: 'End',
    runtime: 'Runtime',
    tokens: 'Tokens',
    amount: 'Amount (estimated)',
    reported: 'Amount (reported)',
    share: 'Share',
    shareOfFeature: 'Share of the feature',
    shareOfAmount: 'Share of the amount',
    provider: 'Provider',
    model: 'Model',
    requestedModel: 'requested',
    effort: 'Effort',
    tokenKind: 'Kind',
    tool: 'Tool',
    calls: 'Calls',
    errors: 'Errors',
    action: 'Action',
    sum: 'Total',
    featureSum: 'Feature, each session once',
    ticketSum: 'Ticket, each session once',
    count: 'Count',
    subagentType: 'Type',
    skill: 'Skill',
    startedSum: 'Total of the started sessions'
  },
  tokenKinds: {
    input: 'Input',
    output: 'Output',
    cacheWrite5m: 'Cache write (5 min)',
    cacheWrite1h: 'Cache write (1 h)',
    cacheRead: 'Cache read'
  },
  metrics: {
    toolCalls: 'tool calls',
    failed: (count: string) => `${count} of them failed`,
    subagents: 'subagents',
    changedFiles: 'changed files',
    outsideFiles: (count: string) => `${count} outside`,
    linesAdded: 'lines added',
    linesRemoved: 'lines removed',
    linesMissing: 'lines',
    prompts: 'prompts',
    turns: 'turns',
    compactions: 'compactions',
    skills: 'skills',
    webSearches: 'web searches',
    webFetches: 'fetches',
    toolTime: 'tool time',
    pullRequests: 'pull requests',
    worktree: 'in a worktree',
    notWorktree: 'not in a worktree'
  },
  notes: {
    shared: (count: number) => `shared with ${count} tickets`,
    startedFrom: (title: string) => `started from "${title}"`,
    subagents: (count: number) => (count === 1 ? '1 subagent' : `${count} subagents`),
    transcriptGone: 'Transcript deleted',
    reported: 'Amount reported',
    includesOrigin: 'includes origin',
    outside: 'started outside the app',
    sharedSessions: (count: number) => (count === 1 ? '1 shared session' : `${count} shared sessions`),
    sharedSum:
      'A session on several tickets counts fully for each ticket and once in the feature. That is why the rows add up to more than the total.'
  },
  notFound: {
    epic: 'Epic not found',
    feature: 'Feature not found',
    ticket: 'Ticket not found',
    session: 'Session not found'
  },
  page: {
    back: 'Back',
    loading: 'Reading costs …',
    loadFailed: 'The costs could not be read.',
    retry: 'Try again',
    unknown: 'unknown',
    providers: { anthropic: 'Anthropic', bedrock: 'Amazon Bedrock', vertex: 'Google Vertex AI' } as Record<
      string,
      string
    >,
    efforts: { low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra high', max: 'Maximum' } as Record<
      string,
      string
    >,
    fromTimestamps: (count: number) =>
      count === 1 ? '1 session from timestamps' : `${count} sessions from timestamps`,
    groupByEpic: 'Group by epic',
    tickets: (count: number) => (count === 1 ? '1 ticket with sessions' : `${count} tickets with sessions`),
    withoutTicket: (count: number) =>
      count === 1
        ? '1 session without a linked ticket, including ones started outside the app'
        : `${count} sessions without a linked ticket, including ones started outside the app`,
    epicSessions: (count: number) => (count === 1 ? '1 session, each once' : `${count} sessions, each once`),
    topNote: 'by estimated amount',
    breakdowns: 'Breakdown',
    overlapNote: 'A session on tickets of several types counts for each type.',
    notices: {
      bookUnavailable:
        'The cost book cannot be read right now. The figures come from the transcripts only; deleted ones are missing.',
      bookNewer: 'The cost book comes from a newer version of Minimap and stays unchanged.',
      bookRebuilt: (day: string) => `The cost book was rebuilt from the transcripts on ${day}.`,
      pricesInvalid: 'Some custom prices are invalid; the built-in prices apply to those models.'
    },
    export: {
      fileName: (day: string) => `costs-${day}.csv`,
      saved: 'CSV saved.',
      failed: { denied: 'No permission at the chosen location.', io: 'The file could not be written.' },
      unknown: 'The export failed.'
    },
    team: {
      saved: (file: string) => `Saved for the team as ${file}. Share it with Git so others see it.`,
      failed: {
        gone: 'No folder is open.',
        denied: 'No permission for the folder .minimap/usage.',
        'read-only': 'The folder is read-only.',
        'no-space': 'There is no space left on the drive.',
        locked: 'Another program holds the file.',
        io: 'The file could not be written.'
      },
      unknown: 'Saving for the team failed.'
    }
  },
  machine: {
    change: (label: string) => `Change label, now "${label}"`,
    title: 'Label for the team',
    intro:
      'This is what this computer is called in the team snapshot, also in the file name. The default is the computer name.',
    field: 'Label',
    save: 'Save',
    failed: {
      invalid: 'The label must not be empty and may have at most 63 characters.',
      io: 'The label could not be saved.',
      unknown: 'Saving the label failed.'
    }
  }
}
