import type { Messages } from '../de'

/** Work contexts (M15, ticket 54): templates, sections, rights, grants and tasks. */
export const workContextStructure: Messages['workContextStructure'] = {
  template: 'Template',
  templates: {
    feature: 'Feature development',
    bugfix: 'Bug fix',
    architecture: 'Architecture decision',
    research: 'Research',
    release: 'Release preparation',
    free: 'Open project'
  },
  goal: 'Goal and description',
  kinds: {
    goal: 'Goal and description',
    requirements: 'Requirements',
    decisions: 'Decisions and rationale',
    architecture: 'Architecture',
    'done-tasks': 'Completed tasks',
    'open-tasks': 'Open tasks',
    blockers: 'Blockers and risks',
    discarded: 'Discarded approaches',
    files: 'Relevant files and links',
    tests: 'Tests and results',
    'next-steps': 'Next steps'
  },
  views: { label: 'View', content: 'Content', structure: 'Structure', rights: 'Access' },
  structure: {
    name: (section) => `Name · ${section}`,
    up: (section) => `Move ${section} up`,
    down: (section) => `Move ${section} down`,
    hide: 'Hide',
    show: 'Show',
    hidden: 'Hidden',
    shown: 'Visible',
    own: 'Own section',
    addSection: 'Add section',
    newSection: 'Section name',
    add: 'Add',
    addEntry: (section) => `Entry in ${section}`,
    noEntry: 'No entry yet'
  },
  rights: {
    sections: 'Sections',
    roles: { private: 'Private', read: 'Read only', suggest: 'Suggest', edit: 'Edit' },
    role: (section) => `Agent access · ${section}`,
    confirm: 'Confirmation',
    base: 'Base context',
    export: 'Markdown',
    grants: 'Grants',
    sessions: 'Session grants',
    durable: 'Durable read',
    none: 'No grant',
    revoke: 'Revoke',
    revokeFor: (who) => `Revoke grant for ${who}`,
    last: 'Allow durable read',
    lastFor: (who) => `Let ${who} read durably`,
    states: { active: 'Active', revoked: 'Revoked' },
    uses: { target: 'Write target', source: 'Knowledge source' },
    session: (session) => `Session ${session}`
  },
  tasks: {
    title: 'Tasks',
    none: 'No tasks yet',
    progress: (done, total) => `${done} of ${total} done`,
    add: 'Add task',
    description: 'Description',
    priority: 'Priority',
    noPriority: 'None',
    priorityName: (priority) => `P${priority}`,
    done: (task) => `Done · ${task}`,
    blockers: (count) => (count === 1 ? '1 blocker' : `${count} blockers`),
    tests: (count) => (count === 1 ? '1 test result' : `${count} test results`),
    cancel: 'Cancel'
  }
}
