/**
 * get_docs `definitions` (agent-driven-interactions/59; E12, komponenten.md): wie ein Agent eine eigene Komponente
 * mit define_component prüft und speichert, wiederfindet und liest, mit dem Schema der Definition, einem kopierbaren
 * Aufruf und den Fehlerfällen. Jeder Fall hat im Test `tests/unit/main/interaction-mcp/define-component.test.ts`
 * einen echten abgewiesenen Aufruf. Rein, ohne Dateisystem.
 */
import { toJsonSchema } from '@valibot/to-json-schema'
import { componentDefinitionSchema, COMPONENT_LIMITS } from '../components/definition'
import type { QuickError } from './errors-base'

const TEXT = [
  'define_component declares a reusable form without code. action validate checks the definition and stores nothing;',
  'save checks the same way and stores an immutable version in the local catalog of the project of your session',
  '(origin own, on this computer only). You cannot choose another place: sharing with the team is a step of the',
  'user. Every write has its own requestKey; one key belongs to one id and version.',
  'Same id and version with the same definition returns the same entry (state saved again); changed content under',
  'the same version is conflict at /definition/version: raise the version. There is no silent switch to latest.',
  `Fields are text, notes, number, choice and many; required unless optional:true. choice and many need`,
  `${COMPONENT_LIMITS.minOptions} to ${COMPONENT_LIMITS.options} options with ids. At most ${COMPONENT_LIMITS.fields}`,
  `fields. Ids start with a lowercase letter, at most ${COMPONENT_LIMITS.idLength} characters of a-z, 0-9, dot, dash,`,
  'underscore, unique per list. Labels are plain text. No scripts, expressions, permissions, paths, answers or',
  'default values: any other field is unknown_field. Errors carry path and rule; fix that field and call again.',
  'list_templates {kind:"component"} lists your saved definitions of this project with id, title, origin, latest',
  'version and versions; get_template {kind:"component", id, version} returns one exact version without answers.',
  'To ask the user, call create_interaction with content {type:"component",componentId,version,inputs:{subject}}',
  '(see quick/component); available in list_templates says whether this Minimap renders it.'
].join(' ')

const EXAMPLE = {
  name: 'define_component',
  arguments: {
    requestKey: 'release-check-1',
    action: 'save',
    definition: {
      id: 'release.check',
      version: 1,
      title: 'Release check',
      fields: [
        {
          id: 'decision',
          label: 'How should we proceed?',
          kind: 'choice',
          options: [
            { id: 'pilot', label: 'Widen the pilot group' },
            { id: 'hold', label: 'Wait for now' }
          ]
        },
        { id: 'reason', label: 'Main reason', kind: 'text' },
        { id: 'todo', label: 'Next steps', kind: 'notes', optional: true }
      ]
    }
  },
  result: { componentId: 'release.check', version: 1, state: 'saved' }
} as const

/** Die typischen Fehlerfälle von define_component; Platzhalter `<i>` für eine Stelle, `<id>` für einen Feldnamen. */
export const DEFINITION_ERRORS: readonly (QuickError | { path: string; reason: 'conflict'; when: string })[] = [
  {
    path: '/definition/<id>',
    rule: 'unknown_field',
    when: 'permissions, answers or any other field of the definition'
  },
  { path: '/definition/fields/<i>/<id>', rule: 'unknown_field', when: 'a default value, script or expression' },
  { path: '/definition/fields/<i>/kind', rule: 'allowed_value', when: 'a kind other than the five, e.g. script' },
  { path: '/definition/fields/<i>/options', rule: 'unknown_field', when: 'options on text, notes or number' },
  { path: '/definition/fields/<i>/options', rule: 'too_few', when: 'choice or many with fewer than two options' },
  { path: '/definition/fields/<i>/id', rule: 'unique_ids', when: 'two fields share an id' },
  { path: '/definition/fields/<i>/options/<i>/id', rule: 'unique_ids', when: 'two options share an id' },
  { path: '/definition/id', rule: 'pattern', when: 'uppercase, a leading digit or more than 48 characters' },
  { path: '/definition/id', rule: 'invalid_value', when: 'a built-in object member such as constructor, or prototype' },
  { path: '/definition/fields', rule: 'too_many', when: `more than ${COMPONENT_LIMITS.fields} fields` },
  { path: '/definition/fields/<i>/label', rule: 'too_long', when: `label over ${COMPONENT_LIMITS.label} characters` },
  { path: '/definition/version', reason: 'conflict', when: 'same id and version saved with other content' },
  { path: '/requestKey', reason: 'conflict', when: 'the key already saved another id or version' }
]

export function definitionsDoc() {
  return {
    text: TEXT,
    schema: toJsonSchema(componentDefinitionSchema, {
      typeMode: 'input',
      errorMode: 'ignore',
      ignoreActions: ['brand', 'check', 'safe_integer']
    }),
    example: EXAMPLE,
    errors: DEFINITION_ERRORS
  }
}
