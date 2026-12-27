/**
 * Die typischen Fehlerfälle der Kurztypen aus 11, 28 und 42–50 für get_docs `quick/<typ>` (agent-driven-interactions/46):
 * dieselbe Form wie `QUICK_ERRORS` (`errors.ts`), dort eingemischt. Jeder Fall hat im Vertragstest
 * (`tests/unit/shared/interactions/docs/quick-contract.test.ts`) einen echten abgewiesenen Fall: zum Inhalt aus der
 * Fixture des Typs, zur Antwort aus `fixtures/agent-driven-interactions/quick/answers.json`.
 *
 * Platzhalter im Pfad: `<i>` für eine Stelle in einer Liste, `<id>` für eine Blatt-ID oder einen Feldnamen.
 * quiz, report und architecture haben keine Antwort und darum keine Fälle unter `/payload`.
 */
import type { InputRule } from '../reasons'

/** Ein dokumentierter Fehlerfall: Pfad (mit Platzhaltern), Regel und wann er eintritt. */
export interface QuickError {
  path: string
  rule: InputRule
  when: string
}

const unknownField = (when: string): QuickError => ({ path: '/content/<id>', rule: 'unknown_field', when })

export const BASE_ERRORS = {
  choice: [
    { path: '/content/options', rule: 'too_few', when: 'fewer than two options' },
    { path: '/content/options/<i>/id', rule: 'unique_ids', when: 'two options share an id' },
    { path: '/content/options/<i>/id', rule: 'pattern', when: 'option id with spaces or slashes' },
    { path: '/content/options/<i>/label', rule: 'not_empty', when: 'option without visible text' },
    { path: '/content/recommendedId', rule: 'known_option', when: 'recommendation names no option' },
    unknownField('a field the type does not know, e.g. a target session'),
    { path: '/payload/optionId', rule: 'required', when: 'answer without an option' },
    { path: '/payload/optionId', rule: 'known_option', when: 'answer names no offered option or is no id' }
  ],
  compose: [
    { path: '/content/children', rule: 'too_few', when: 'empty tree, or a data node without a leaf' },
    { path: '/content/children/<i>', rule: 'unique_ids', when: 'two nodes, steps or leaves share an id' },
    { path: '/content/children/<i>/id', rule: 'invalid_value', when: 'id is a built-in object member' },
    {
      path: '/content/children/<i>/steps/<i>/children/<i>/kind',
      rule: 'allowed_value',
      when: 'steps inside steps, or a leaf that belongs to another type'
    },
    { path: '/content/children/<i>/recommendedId', rule: 'known_option', when: 'recommendation names no option' },
    { path: '/content/children/<i>/items/<i>/id', rule: 'unique_ids', when: 'ranking item twice' },
    { path: '/content/children/<i>/max', rule: 'out_of_range', when: 'slider max not above min' },
    { path: '/content/children/<i>/step', rule: 'invalid_value', when: 'slider range off its step grid' },
    { path: '/content/children/<i>/versions', rule: 'too_few', when: 'compare with one version' },
    { path: '/content/children/<i>/versions', rule: 'too_many', when: 'compare with more than two versions' },
    { path: '/content/children/<i>/versions/<i>/html', rule: 'unknown_field', when: 'html instead of text' },
    { path: '/payload/<id>', rule: 'required', when: 'a required leaf has no value' },
    { path: '/payload/<id>', rule: 'invalid_value', when: 'value does not fit its leaf (unknown option, gap)' },
    { path: '/payload/<id>', rule: 'unknown_field', when: 'value for an id that is no leaf' }
  ],
  budget: [
    { path: '/content/minutes', rule: 'out_of_range', when: 'budget outside 1 to 1440 minutes' },
    { path: '/content/tasks', rule: 'too_few', when: 'no task' },
    { path: '/content/tasks/<i>/id', rule: 'unique_ids', when: 'two tasks share an id' },
    { path: '/content/tasks/<i>/minutes', rule: 'required', when: 'task without minutes' },
    { path: '/content/tasks/<i>/minutes', rule: 'whole_number', when: 'minutes with a fraction' },
    { path: '/payload/minutes', rule: 'required', when: 'answer without minutes' },
    { path: '/payload/taskIds', rule: 'invalid_value', when: 'unknown or repeated task' },
    { path: '/payload/taskIds', rule: 'too_many', when: 'chosen tasks exceed the minutes' }
  ],
  scope: [
    { path: '/content/subject', rule: 'required', when: 'no subject' },
    { path: '/content/subject', rule: 'not_empty', when: 'subject without visible text' },
    unknownField('paths or other fields: scope grants nothing'),
    { path: '/payload/include', rule: 'invalid_value', when: 'include or acceptance empty' },
    { path: '/payload/acceptance', rule: 'required', when: 'answer without acceptance' }
  ],
  sources: [
    { path: '/content/options', rule: 'too_few', when: 'no source' },
    { path: '/content/options/<i>/id', rule: 'unique_ids', when: 'two sources share an id' },
    { path: '/content/options/<i>/id', rule: 'pattern', when: 'source id with a slash' },
    { path: '/content/options/<i>/label', rule: 'not_empty', when: 'source without a name' },
    { path: '/content/options/<i>/path', rule: 'unknown_field', when: 'a file path: sources grant no access' },
    { path: '/payload/sourceIds', rule: 'invalid_value', when: 'no, unknown or repeated source' }
  ],
  matrix: [
    { path: '/content/variants', rule: 'too_few', when: 'fewer than two variants' },
    { path: '/content/criteria/<i>/id', rule: 'unique_ids', when: 'two criteria share an id' },
    { path: '/content/variants/<i>/id', rule: 'unique_ids', when: 'two variants share an id' },
    { path: '/content/criteria/<i>/weight', rule: 'out_of_range', when: 'weight outside 0 to 5' },
    { path: '/content/criteria', rule: 'positive_weight', when: 'all weights are zero' },
    {
      path: '/content/variants/<i>/scores',
      rule: 'one_score_per_criterion',
      when: 'scores not one per criterion'
    },
    { path: '/content/variants/<i>/scores/<i>', rule: 'out_of_range', when: 'score outside 0 to 5' },
    { path: '/payload/variantId', rule: 'known_option', when: 'answer names an unknown variant' },
    { path: '/payload/weights', rule: 'too_few', when: 'not one weight per criterion' },
    { path: '/payload/weights', rule: 'positive_weight', when: 'all chosen weights are zero' },
    { path: '/payload/weights/<i>/weight', rule: 'out_of_range', when: 'weight outside 0 to 5' }
  ],
  batch: [
    { path: '/content/items', rule: 'too_few', when: 'no suggestion' },
    { path: '/content/items/<i>/id', rule: 'unique_ids', when: 'two suggestions share an id' },
    { path: '/content/items/<i>/label', rule: 'not_empty', when: 'suggestion without text' },
    { path: '/payload/decisions', rule: 'too_few', when: 'a suggestion has no decision' },
    { path: '/payload/decisions/<i>/id', rule: 'unique_ids', when: 'a suggestion decided twice' },
    { path: '/payload/decisions/<i>/id', rule: 'known_option', when: 'decision for an unknown suggestion' },
    { path: '/payload/decisions/<i>/action', rule: 'allowed_value', when: 'action other than accept, defer, reject' }
  ],
  bug: [
    { path: '/content/subject', rule: 'required', when: 'no subject' },
    { path: '/content/platforms', rule: 'too_few', when: 'no platform' },
    { path: '/content/platforms/<i>/id', rule: 'unique_ids', when: 'two platforms share an id' },
    unknownField('prefilled steps: the user describes them'),
    { path: '/payload/platformId', rule: 'invalid_value', when: 'answer names no offered platform' },
    { path: '/payload/steps', rule: 'required', when: 'answer without steps' },
    { path: '/payload/steps', rule: 'invalid_value', when: 'empty steps' }
  ],
  handoff: [
    { path: '/content/subject', rule: 'not_empty', when: 'subject without visible text' },
    unknownField('a recipient: the handoff sends nothing'),
    { path: '/payload/result', rule: 'invalid_value', when: 'empty result' },
    { path: '/payload/owner', rule: 'required', when: 'answer without owner' }
  ],
  style: [
    { path: '/content/subject', rule: 'required', when: 'no subject' },
    { path: '/content/directions', rule: 'too_few', when: 'fewer than two directions' },
    { path: '/content/directions/<i>/id', rule: 'unique_ids', when: 'two directions share an id' },
    {
      path: '/content/directions/<i>/palette',
      rule: 'allowed_value',
      when: 'palette, layout, typeface or density outside the named values'
    },
    { path: '/payload/directionId', rule: 'known_option', when: 'answer names an unknown direction' },
    { path: '/payload/layout', rule: 'allowed_value', when: 'a property outside the named values' },
    { path: '/payload/locked/<i>', rule: 'allowed_value', when: 'locks something that is no property' },
    { path: '/payload/target', rule: 'allowed_value', when: 'target other than page, heading, chart, figures' }
  ],
  architecture: [
    { path: '/content/elements/<i>/id', rule: 'unique_ids', when: 'two elements share an id' },
    { path: '/content/elements/<i>/parent', rule: 'known_option', when: 'parent is no element' },
    { path: '/content/elements/<i>/parent', rule: 'invalid_value', when: 'parent on the wrong level or a cycle' },
    { path: '/content/elements/<i>/technology', rule: 'required', when: 'container or node without technology' },
    { path: '/content/elements/<i>/source', rule: 'pattern', when: 'source not "path/in/project:line"' },
    { path: '/content/relations/<i>/from', rule: 'known_option', when: 'relation from an unknown element' },
    { path: '/content/relations/<i>/source', rule: 'pattern', when: 'source not "path/in/project:line"' },
    { path: '/content/views/<i>/scope', rule: 'invalid_value', when: 'scope does not fit the view kind' },
    { path: '/content/views/<i>/members/<i>', rule: 'known_option', when: 'member is no element' },
    { path: '/content/views/<i>/links/<i>', rule: 'known_option', when: 'link is no relation' }
  ],
  quiz: [
    { path: '/content/items', rule: 'too_few', when: 'no item' },
    { path: '/content/items/<i>/id', rule: 'unique_ids', when: 'two items share an id' },
    { path: '/content/items/<i>/correct/<i>', rule: 'known_option', when: 'solution names no option' },
    { path: '/content/items/<i>/accepted', rule: 'required', when: 'short text item without accepted answers' },
    { path: '/content/items/<i>/when', rule: 'invalid_value', when: 'conditions form a cycle' }
  ]
} as const satisfies Readonly<Record<string, readonly QuickError[]>>
