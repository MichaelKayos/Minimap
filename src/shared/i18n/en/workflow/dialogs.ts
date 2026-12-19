/** Texts: see ../../index.ts. Section `workflow`: dialogs for ticket, bug, feature, epic and sunset. */
import type { Messages } from '../../de'

export const dialogs: Pick<
  Messages['workflow'],
  'newTicket' | 'newBug' | 'epic' | 'newFeature' | 'editFeature' | 'sunset'
> = {
  newTicket: {
    title: 'New ticket',
    name: 'Title',
    type: 'Type',
    description: 'Description',
    optional: 'optional',
    result: 'Will create',
    typeHints: {
      task: 'Build or change something, with acceptance criteria.',
      research: 'An agent reads primary sources; the result goes to research/.',
      prototype: 'A throwaway prototype answers a question.',
      grilling: 'A session questions you until the decision is made.',
      review: 'Check finished work; findings become new tickets.'
    },
    hint: (column) => `Gets the next number, status needs-triage, column "${column}".`,
    create: 'Create ticket',
    busy: 'Creating …',
    missing: (fields) => `Still empty: ${fields.join(', ')}`,
    invalidTitle: 'This title does not make a valid file name. Leave out special characters.',
    created: (path) => `Created ticket ${path}.`,
    startSession: 'Start a session on the ticket right away',
    sessionFailed: (message) => `The ticket was created, but the session could not start: ${message}`
  },
  newBug: {
    title: 'New bug',
    actual: 'What happens',
    expected: 'What should happen',
    steps: 'Steps to reproduce',
    stepsPlaceholder: '1. …\n2. …',
    hint: (column) => `Gets the next number, status needs-triage, column "${column}", plus criteria for the fix.`,
    create: 'Create bug',
    created: (path) => `Created bug ${path}.`
  },
  epic: {
    field: {
      label: 'Epic',
      none: 'No epic',
      newEpic: 'New epic …',
      unlisted: (id) => `${id} (not listed)`,
      newTitle: 'Title of the new epic',
      newDescription: 'Description',
      idFixed: (id) => `ID: ${id} (stays fixed)`,
      idHint: 'The ID is made from the title and stays fixed afterwards.',
      titleMissing: 'The new epic needs a title.'
    },
    newEpic: {
      title: 'New epic',
      name: 'Title',
      namePlaceholder: 'e.g. Farm and economy',
      description: 'Description',
      descriptionPlaceholder: 'One sentence: what ties the features in it together.',
      id: 'ID',
      idHint: 'Made from the title and fixed afterwards, even if you change the title.',
      storedIn:
        'Saved in the workflow settings under epics (.minimap/workflow.json if it exists). Then the epic opens and you can assign features.',
      create: 'Create',
      busy: 'Saving …',
      created: (title) => `Epic ${title} created. Assign features or create one in it.`
    },
    register: {
      title: (id) => `List epic "${id}"`,
      idHint: 'The ID comes from the spec.md files of the features and stays.',
      submit: 'List it',
      registered: (title) => `Epic ${title} listed.`
    },
    edit: {
      title: 'Edit epic',
      idHint: 'Stays fixed. A new title does not change any spec.md.',
      save: 'Save',
      unchanged: 'Nothing changed.',
      saved: 'Epic saved.',
      delete: 'Delete epic …'
    },
    delete: {
      title: (title) => `Delete epic "${title}"?`,
      question: (count) =>
        `${count === 1 ? '1 feature returns' : `${count} features return`} to the overview, their tickets stay unchanged.`,
      questionEmpty: 'The epic has no features. Only its entry in the settings is removed.',
      detail: (id) =>
        `Only the line epic: "${id}" is removed from these spec.md files, and the epic's entry from the settings.`,
      confirm: 'Delete epic',
      busy: 'Deleting …',
      deleted: (title, count) =>
        count
          ? `Epic ${title} deleted. ${count === 1 ? '1 feature is' : `${count} features are`} back in the overview.`
          : `Epic ${title} deleted.`,
      partial: (title, features) =>
        `Epic ${title} deleted, but epic: stayed in the spec.md of ${features.join(', ')}: it changed in the meantime or could not be written. ${features.length === 1 ? 'The feature shows' : 'The features show'} under the epic's ID, with a note.`
    },
    pick: {
      title: (feature) => `Epic for "${feature}"`,
      group: 'Epic',
      noneHint: 'The feature stands directly in the overview.',
      features: (count) => (count === 1 ? '1 feature' : `${count} features`),
      newHint: 'Enter title and description here.',
      current: 'current',
      submit: 'Assign',
      busy: 'Saving …',
      assigned: (feature, epic) => `${feature} now belongs to ${epic}.`,
      removed: (feature) => `${feature} is back directly in the overview.`
    },
    assign: {
      title: (epic) => `Features in "${epic}"`,
      search: (count) => `Search ${count} features`,
      searchLabel: 'Search features',
      list: 'Features to assign',
      withoutEpic: 'No epic',
      inEpic: (title) => `In ${title}`,
      switchHint: 'move from there',
      selected: (count) => `${count} selected`,
      onlyOne: 'A feature belongs to at most one epic.',
      noMatch: 'No feature matches.',
      none: 'There are no other features.',
      submit: 'Assign',
      busy: 'Saving …',
      assigned: (count, epic) => `${count === 1 ? '1 feature' : `${count} features`} assigned to ${epic}.`
    },
    notReady: 'The settings are still being read.',
    invalid: 'The base folder in the settings is no longer valid. Check it under Settings › Workflow › Board.',
    tooMany: 'No more epics are possible.',
    gone: 'The epic no longer exists.',
    sessionLinkFailed: 'The session is running, but linking it to the epic failed.',
    invalidId: (id) =>
      `"${id}" is not a valid epic ID (lowercase letters, digits, - and _, at most 40 characters). Change epic: in the spec.md files of the features.`,
    notSaved: (features) =>
      `The spec.md of ${features.join(', ')} stayed unchanged: it changed in the meantime or could not be written.`
  },
  newFeature: {
    title: 'New feature',
    name: 'Name',
    slug: 'Folder name',
    slugHint: 'Lowercase letters, digits and hyphens',
    description: 'Description',
    result: 'Will create',
    hint: 'Creates the folder with spec.md (name and description) and issues/. Existing folders stay unchanged.',
    startSession: 'Start a session right away',
    startSessionHint:
      'Creates the ticket "Initial concept" and starts a session on it that asks you about the feature.',
    hintWithSession:
      'Creates the folder with spec.md (name and description), issues/ and the ticket "Initial concept", then starts a session on it that asks you about the feature. Existing folders stay unchanged.',
    create: 'Create feature',
    exists: 'An entry with this folder name already exists. It stays unchanged.',
    invalidName: 'The folder name is not valid.',
    reserved: 'Windows reserves this folder name.',
    invalidRoot: 'The base folder in the configuration is not usable. Check it under Settings › Workflow › Board.',
    partial: (created) =>
      created.length
        ? `Partly created: ${created.join(', ')}. Existing content stayed unchanged.`
        : 'Nothing was created.',
    complete: 'Add what is missing',
    sessionFailed: (message) => `The feature was created, but the session could not start: ${message}`
  },
  editFeature: {
    title: 'Edit feature',
    name: 'Name',
    description: 'Description',
    folder: 'Folder',
    hint: 'Saved in spec.md. The folder stays, so tickets, sessions and links to it stay valid.',
    save: 'Save',
    busy: 'Saving …',
    unchanged: 'Nothing changed.',
    saveFirst: 'Save or discard first',
    sunsetState: (reason) => (reason ? `Sunset. Reason: ${reason}` : 'Sunset.'),
    saved: 'Feature saved.',
    changed: 'spec.md has changed in the meantime. Saving applies your input to the new version.',
    gone: 'This feature no longer exists.',
    outside: 'The feature folder is not inside the ticket folder.'
  },
  sunset: {
    title: 'Sunset feature',
    reason: 'Reason',
    optional: 'optional',
    folder: 'Folder',
    openTickets: (count) =>
      count === 0
        ? 'There are no open tickets.'
        : `${count === 1 ? '1 open ticket' : `${count} open tickets`} will be set to wontfix, with a note under "Comments":`,
    more: (count) => `+${count} more`,
    hint: (count) =>
      count === 0
        ? 'spec.md gets the status sunset; the folder stays. You can revive the feature at any time under "Edit".'
        : 'spec.md gets the status sunset; the folder stays. Reviving under "Edit" can reopen the tickets while they are still wontfix; their previous status is in the note.',
    retry: 'Try again',
    reasonHint: 'Written to spec.md and to the note on each ticket.',
    busy: 'Sunsetting …',
    confirm: 'Sunset feature',
    done: (count) =>
      count === 0
        ? 'The feature has been sunset.'
        : `The feature has been sunset; ${count === 1 ? '1 ticket is' : `${count} tickets are`} now wontfix.`,
    failed: (message, count) =>
      `Sunsetting failed: ${message.replace(/\.$/u, '')}. ${count === 1 ? '1 ticket is' : `${count} tickets are`} already wontfix; spec.md is unchanged.`,
    gone: 'This feature no longer exists.',
    outside: 'The feature folder is not inside the ticket folder.',
    newTicket: 'This feature has been sunset: no new tickets here.'
  }
}
