import type { InteractionComponentMessages } from '../de/interaction-component'

export const interactionComponent: InteractionComponentMessages = {
  heading: (title, version) => `${title} · version ${version}`,
  notNumber: 'Not a number',
  catalog: 'Own components',
  version: 'Version',
  versionOf: (version) => `Version ${version}`,
  fields: 'Fields',
  kinds: { text: 'Text', notes: 'Notes', number: 'Number', choice: 'Choice', many: 'Multiple choice' },
  optional: 'Optional',
  required: 'Required'
}
