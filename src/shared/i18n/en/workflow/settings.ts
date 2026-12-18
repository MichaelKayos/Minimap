/** Texts: see ../../index.ts. Section `workflow`: settings, templates and config source. */
import type { Messages } from '../../de'

export const settings: Pick<Messages['workflow'], 'config' | 'templates' | 'configSource' | 'links'> = {
  config: {
    title: 'Configure workflow',
    tabs: 'Sections',
    tabWorkflow: 'Workflow',
    tabTemplates: 'Templates',
    intro: (folder) => (folder ? `Applies to the folder ${folder}.` : 'Applies to this folder.'),
    folder: 'Base folder',
    root: 'Path inside the folder',
    rootHint: 'Relative path inside the folder, such as .scratch or docs/features.',
    rootOk: 'Folder found.',
    columns: 'Columns and order',
    columnName: (position) => `Name of column ${position}`,
    columnColor: (position) => `Colour of column ${position}`,
    left: (title) => `Move ${title} left`,
    right: (title) => `Move ${title} right`,
    remove: (title) => `Remove ${title}`,
    removeBlocked: (title) => `${title} holds tickets with stage or is required`,
    keepReason: {
      closed: 'closing column',
      used: 'has tickets',
      minimum: 'at least two columns'
    },
    keepReasonLong: {
      closed: (title) => `${title} stays: closed tickets live here.`,
      used: (title) => `${title} stays: open tickets are placed in this column by stage.`,
      minimum: (title) => `${title} stays: a board needs at least two columns.`
    },
    colorButton: (position, color) => `Colour of column ${position}: ${color}`,
    addColumn: 'Add column',
    newColumn: 'New column',
    mapping: 'Status mapping',
    fallback: 'Missing or unknown status',
    session: 'Session start',
    target: 'Suggested target column',
    keepColumn: 'Keep column',
    targetHint:
      'Applies to templates without their own target column. The first message of a session is in the templates (tab "Templates").',
    ticketSession: 'Start a session right away on "New ticket"',
    ticketSessionHint:
      'Starts a session on the new ticket with the default template and links it. This is the default for the checkbox in the "New ticket" dialog; unchecked, only the file is created.',
    featureSession: 'Start a session right away on "New feature"',
    featureSessionHint:
      'Creates the ticket "Initial concept" and starts a session on it that asks you about the feature. Unchecked, only the folder and files are created.',
    worktrees: 'Worktrees',
    worktreeDefault: 'Start new sessions in a worktree',
    worktreeLocation: 'Worktree location',
    worktreeLocationDefault: (folder) => `../${folder}.worktrees`,
    setupApproval: 'Approved preparation commands',
    revokeSetupApproval: 'Revoke',
    cancel: 'Cancel',
    save: 'Save',
    saved: 'Workflow settings saved.',
    // Redesign of the "Configure workflow" dialog
    columnsHint:
      'Same order as the board, left to right. The key in mono is written into tickets (`stage`) and stays the same when you rename a column.',
    columnCount: (count, max) => `${count} of ${max} columns`,
    closedColumn: 'Closed',
    mappingHint:
      'A ticket sits in the column you moved it to (`stage`), otherwise in the column of its status. Closed tickets (`resolved`) always sit in the closing column.',
    blockedRoot: 'Check the base folder to save.',
    blockedTitle: 'Every column needs a name.',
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
      intro:
        'Each template is a file: in the repository under .minimap/templates/ for everyone, or local just for you. A local one replaces a repository template with the same ID for you.',
      list: 'Templates',
      add: 'New template',
      newName: 'New template',
      shadowed: 'replaced by a local template',
      defaultFor: (entries) => `Default for ${entries}`,
      offeredNowhere: 'offered nowhere',
      builtinOnly:
        'No template is stored as a file yet; the built-in defaults apply. Editing and saving one stores it as a file.',
      builtinRest: 'Built-in defaults only apply to entry points that no file template offers.',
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
      invalidHint:
        'They are missing from the picker: no frontmatter, an invalid name, not UTF-8, larger than 1 MB or a prompt over 10,000 characters.',
      name: 'Name',
      description: 'Description',
      descriptionHint: 'shown in the picker',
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
      promptHint:
        'Placeholders for tickets: {{file}}, {{spec}}, {{references}}, {{task}}, {{ticket}}; for features: {{name}}, {{folder}}, {{spec}}, {{description}}, {{ticket}}; for sessions without a feature only {{file}} (the file from the explorer, otherwise empty). Write skills straight into the text, such as `/tdd`.',
      file: 'File',
      remove: 'Delete template',
      removeQuestion: (name) => `Delete "${name}"? The file will be removed.`,
      removeConfirm: 'Delete',
      keep: 'Keep',
      save: 'Save template',
      saveAsFile: 'Save as file',
      close: 'Close',
      saved: (name) => `Template "${name}" saved.`,
      removed: (name) => `Template "${name}" deleted.`,
      shadowedNote: 'For you, the local template with the same ID applies. Others on the team see this one.',
      shadowingNote: 'This local template has the ID of a repository template and replaces it for you.',
      builtinNote: 'Built-in default. Saving stores it as a file.',
      blockedName: 'The template needs a name.',
      blockedPrompt: 'The prompt must not be empty.',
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
    }
  },
  configSource: {
    repo: 'Stored in the repository: `.minimap/workflow.json`',
    repoHint: 'Applies to everyone on the team. Saving writes this file.',
    local: 'Only on this computer',
    localHint: 'Stored in the repository, it applies to everyone who opens the folder in Minimap.',
    storeInRepo: 'Save to repository',
    storing: 'Saving …',
    stored: 'The configuration is now in `.minimap/workflow.json`.',
    exists: '`.minimap/workflow.json` already exists. It applies now and stays unchanged.',
    storeDirty: 'Creates it from the saved state; "Save" then writes your changes here into the file.',
    refused: 'The `.scratch` folder leads outside this folder; Minimap does not save there.',
    changed: '`.minimap/workflow.json` has changed in the meantime. Minimap wrote nothing.',
    changedWhileEditing: 'The configuration changed while this dialog was open.',
    changedChoice:
      '"Reload" shows the new state and discards your changes. If you keep editing, "Save" replaces the new state.',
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
