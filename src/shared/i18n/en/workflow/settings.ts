/** Texts: see ../../index.ts. Section `workflow`: settings, templates and config source. */
import type { Messages } from '../../de'

export const settings: Pick<Messages['workflow'], 'config' | 'templates' | 'configSource' | 'links'> = {
  config: {
    root: 'Path inside the folder',
    rootOk: 'Folder found.',
    columns: 'Columns and order',
    columnName: (position) => `Name of column ${position}`,
    columnColor: (position) => `Colour of column ${position}`,
    left: (title) => `Move ${title} left`,
    right: (title) => `Move ${title} right`,
    remove: (title) => `Remove ${title}`,
    keepReason: {
      closed: 'closing column',
      used: 'has tickets',
      minimum: 'at least two columns'
    },
    colorButton: (position, color) => `Colour of column ${position}: ${color}`,
    addColumn: 'Add column',
    newColumn: 'New column',
    mapping: 'Status mapping',
    fallback: 'Missing or unknown status',
    session: 'Session start',
    target: 'Suggested target column',
    keepColumn: 'Keep column',
    ticketSession: 'Start a session right away on "New ticket"',
    featureSession: 'Start a session right away on "New feature"',
    worktrees: 'Worktrees',
    worktreeDefault: 'Start new sessions in a worktree',
    worktreeLocation: 'Worktree location',
    worktreeLocationDefault: (folder) => `../${folder}.worktrees`,
    setupApproval: 'Approved preparation commands',
    revokeSetupApproval: 'Revoke',
    columnCount: (count, max) => `${count} of ${max} columns`,
    closedColumn: 'Closed',
    discardQuestion: 'Discard changes?',
    keepEditing: 'Keep editing',
    discard: 'Discard'
  },
  templates: {
    // Namen und Beschreibungen des eingebauten Satzes (Vorgabe); die Texte dazu stehen in workflow/builtin-templates.ts.
    builtin: {
      'neue-session': {
        name: 'New session',
        description: 'A plain session in the context of the feature; waits for my instructions.'
      },
      grilling: { name: 'Grilling', description: 'Challenge a plan or idea hard with /grilling.' },
      umsetzen: { name: 'Implement', description: 'Implement a ticket test-first with /tdd, then move it to review.' },
      nacharbeit: { name: 'Rework', description: 'Address the latest return and update the evidence.' },
      review: { name: 'Review', description: 'Check an implemented ticket with /code-review.' },
      'bug-diagnose': {
        name: 'Bug diagnosis',
        description: 'Reproduce a bug and narrow it down with /diagnosing-bugs.'
      },
      recherche: { name: 'Research', description: 'Answer a question from primary sources with /research.' },
      'ticket-bearbeiten': { name: 'Work on ticket', description: 'Read the ticket and work on it by phase and type.' },
      'feature-klaeren': {
        name: 'Clarify feature',
        description: 'Clarify a new feature with me, write the spec and the first tickets.'
      },
      'feature-testen': { name: 'Test feature', description: 'I test the feature and send what I notice.' },
      'neue-session-epic': {
        name: 'New session',
        description: 'A plain session in the context of the epic and its features; waits for my instructions.'
      },
      'idee-zu-feature': {
        name: 'Idea to feature',
        description: 'Work out an idea with me, then create a feature with a spec and tickets.'
      },
      'worktree-vorbereiten': {
        name: 'Prepare worktree',
        description: 'Install dependencies, check the build, then wait for instructions.'
      },
      'grilling-ohne-ticket': {
        name: 'Grilling without a ticket',
        description: 'Clarify a question or idea with /grilling before there is a ticket.'
      },
      'recherche-ohne-ticket': {
        name: 'Research without a ticket',
        description: 'Answer a question from primary sources with /research, without a ticket.'
      },
      'worktree-zusammenfuehren': {
        name: 'Merge worktree',
        description: 'Bring in the base, resolve conflicts, check, then merge or open a PR.'
      },
      clickdummy: {
        name: 'Clickdummy',
        description: 'Build a clickable HTML prototype in the style of the app under .scratch/.'
      },
      'automatisch-umsetzen': {
        name: 'Implement automatically',
        description:
          'Implement a ticket in its worktree without questions, run the checks, then move it to the review column.'
      },
      'bug-automatisch-beheben': {
        name: 'Fix bug automatically',
        description:
          'Reproduce a bug in its worktree with a failing test, fix it, run the checks, then move it to the review column.'
      },
      knapp: {
        name: 'Concise',
        description: 'Only describes the environment, the ticket and the check, with no steps to follow.'
      }
    },
    picker: {
      title: 'Start session with template',
      createWith: (name) => `Create + ${name}`,
      startWith: (name) => `Start a session with the template "${name}"`,
      startTicket: (name, id) => `${name}: start a session for ${id}`,
      choose: 'Choose template …',
      withTemplate: 'With template',
      forTicket: (id, title) => `For ${id} ${title}`,
      forFeature: (name) => `In the feature "${name}"`,
      forNewTicket: 'For the new ticket',
      forNewBug: 'For the new bug',
      forNewFeature: (name) => `For the new feature "${name}"`,
      forWorktree: (name) => `Worktree · ${name}`,
      list: 'Templates',
      origin: { repo: 'Repo', local: 'Local', builtin: 'Built-in' },
      originHint: {
        repo: 'Stored in the repository under .minimap/templates/ and shared with the team.',
        local: 'Stored only on this computer, in the user data folder of Minimap.',
        builtin: 'Built in; not stored as a file yet.'
      },
      localPath: (file) => `(user data)/templates/${file}`,
      standard: 'Default',
      prompt: 'Prompt',
      edited: 'Changed',
      reset: 'Reset text',
      moveTo: (column) => `The ticket moves to "${column}".`,
      stays: 'The ticket stays in its column.',
      start: 'Start session',
      createAndStart: 'Create and start session',
      withOptions: 'With options…',
      altHint: 'Alt+click: with options',
      createWithOptions: 'Create, with options…',
      optionsHint: 'Opens the "New session" dialog with this prompt: choose folder, worktree and model, then start.',
      sessionTitle: 'New session with template',
      continue: 'Continue',
      forFile: (path) => `With the file ${path}`,
      forFiles: (count) => `With ${count} files`,
      none: 'No template',
      noneDescription: 'Just the file in the prompt.',
      noneDescriptionFiles: 'Just the files in the prompt.'
    },
    manage: {
      list: 'Templates',
      add: 'New template',
      newName: 'New template',
      shadowed: 'replaced by a local template',
      offeredNowhere: 'offered nowhere',
      seed: 'Create templates …',
      seedQuestion: 'Where should the built-in templates be stored as files?',
      seedRepo: 'In the repository',
      seedLocal: 'Local',
      seedPlan: (where) => `This is what will be created, in ${where}:`,
      seedCreate: 'will be created',
      seedSkip: { exists: 'already exists, stays', refused: 'refused: location or name not valid', failed: 'failed' },
      seedConfirm: 'Create',
      seedCancel: 'Cancel',
      seedDone: (created, skipped) =>
        `${created === 1 ? '1 template created' : `${created} templates created`}${skipped ? `, ${skipped} skipped` : ''}.`,
      seedFailed: (message) => `Creating failed: ${message}`,
      seedAsk: (entries, where) =>
        `This is the first template stored as a file. Without the built-in templates as files, they no longer apply to ${entries}. Create the built-in templates ${where} as well?`,
      seedAskRepo: 'in the repository',
      seedAskLocal: 'locally',
      seedAskYes: 'Yes, create them too',
      seedAskNo: 'No, only this template',
      seedAskCancel: 'Cancel',
      invalid: 'Files that cannot be used',
      name: 'Name',
      description: 'Description',
      entries: 'Entry points',
      entryNames: {
        ticket: 'Ticket',
        'bug-ticket': 'Bug ticket',
        'new-ticket': 'New ticket',
        'new-bug': 'New bug',
        'new-feature': 'New feature',
        'feature-session': 'Session in feature',
        'epic-session': 'Session in epic',
        session: 'Session without a feature',
        worktree: 'Merge worktree',
        prototype: 'Create prototype',
        'auto-ticket': 'Autopilot: ticket',
        'auto-bug-ticket': 'Autopilot: bug ticket'
      },
      offer: (entry) => `Offer at "${entry}"`,
      standard: 'Default',
      implicit: 'Default, because no other is marked',
      otherDefault: (name) => `Default: ${name}`,
      noDefault: 'Default: none',
      overruled: (name) => `For you, the local "${name}" applies`,
      notOffered: 'not offered',
      makeDefault: 'Make default',
      makeDefaultLabel: (entry) => `Make default for "${entry}"`,
      target: 'Target column on start',
      targetWorkflow: (column) => `as in workflow (${column})`,
      targetStays: 'Column stays',
      targetUnknown: (id) => `${id} (does not exist, as in workflow)`,
      storage: 'Stored',
      storageRepo: 'In the repo (for everyone)',
      storageLocal: 'Local (just for me)',
      provider: 'Provider',
      providerDefault: 'Default (app setting)',
      model: 'Model',
      modelDefault: 'Default',
      prompt: 'Prompt',
      file: 'File',
      remove: 'Delete template',
      removeQuestion: (name) => `Delete "${name}"? The file will be removed.`,
      removeConfirm: 'Delete',
      keep: 'Keep',
      saved: (name) => `Template "${name}" saved.`,
      removed: (name) => `Template "${name}" deleted.`,
      changed: 'The file was changed outside or has disappeared. Nothing was overwritten.',
      outside: 'The file was changed outside while you are editing it.',
      reload: 'Reload',
      overwrite: 'Overwrite',
      exists: 'A template with this ID already exists there. Nothing was written.',
      refused: 'The location leads outside the folder, or the ID is not valid.',
      failed: (message) => `Writing failed: ${message}`,
      partial: (id, reason) => `The template is saved, but ${id} stayed as it was: ${reason}`,
      discardQuestion: (name) => `Discard changes to "${name}"?`,
      none: 'Pick a template on the left or create a new one.'
    },
    tabs: { templates: 'Templates', prompts: 'Prompt texts', variables: 'Variables' },
    tabsLabel: 'Templates, prompt texts and variables',
    variables: {
      contexts: {
        ticket: 'Ticket',
        feature: 'Feature',
        epic: 'Epic',
        session: 'Session',
        worktree: 'Worktree',
        git: 'Git',
        environment: 'Environment',
        app: 'App',
        provider: 'Provider'
      },
      uses: { start: 'Start', setup: 'Setup', 'setup-agents': 'Agents file', cli: 'Invocation' },
      columns: { variable: 'Variable', uses: 'Available in', example: 'Example' },
      required: 'required',
      alias: 'Alias',
      empty: 'empty',
      more: (lines) => (lines === 1 ? '+1 line' : `+${lines} lines`),
      filter: 'Filter',
      allUses: 'Everywhere',
      usesFilter: 'Available in',
      count: (shown, total) => (shown === total ? `${total} variables` : `${shown} of ${total}`),
      noHits: 'No matches',
      ticket: (title) => `Ticket: ${title}`,
      noTicket: 'No ticket selected',
      noRepository: 'No Git repository',
      inPrompt: 'Variables',
      unknown: 'unknown',
      elsewhere: 'not valid here',
      baustein: 'Block'
    }
  },
  configSource: {
    repo: 'Stored in the repository: `.minimap/workflow.json`',
    local: 'Only on this computer',
    storeInRepo: 'Save to repository',
    storing: 'Saving …',
    stored: 'The configuration is now in `.minimap/workflow.json`.',
    exists: '`.minimap/workflow.json` already exists. It applies now and stays unchanged.',
    refused: 'The `.scratch` folder leads outside this folder; Minimap does not save there.',
    changed: '`.minimap/workflow.json` has changed in the meantime. Minimap wrote nothing.',
    changedWhileEditing: 'The configuration was changed elsewhere.',
    reload: 'Reload',
    keepEditing: 'Keep editing',
    label: 'Where the configuration lives',
    problem: {
      invalid: '`.minimap/workflow.json` cannot be read. The configuration on this computer applies.',
      version: '`.minimap/workflow.json` comes from a newer Minimap. The configuration on this computer applies.'
    }
  },
  links: {
    linkTo: 'Link to ticket or feature …',
    linked: (id) => `The session is now linked to ${id}.`,
    unlinked: 'The session is no longer linked.',
    unlinkFailed: 'The previous link could not be removed.',
    relinkFailed: 'The new link could not be written; the previous one stays.',
    pending: (count) => (count === 1 ? '1 link is still pending.' : `${count} links are still pending.`),
    discard: 'Discard',
    link: 'Link …',
    pickTitle: 'Link to ticket or feature',
    changeTitle: 'Change link',
    change: 'Change link …',
    current: (where) => `Now: ${where}`,
    unlink: 'Remove link',
    pickHint: 'The session is added to the ticket or feature; a ticket keeps its column.',
    filter: 'Filter tickets and features',
    none: 'No active feature in this folder.',
    noMatch: (query) => `Nothing matches "${query}".`,
    failed: (id) => `${id} not linked`,
    failedTitle: (id) => `Linking to ${id} failed. The session keeps running.`
  }
}
