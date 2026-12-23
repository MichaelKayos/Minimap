/**
 * Die Fehlerfälle je Kurztyp für get_docs (`quick/<typ>`, agent-driven-interactions/14, Q92): welche fachliche
 * Prüfung ein Aufruf oder eine Antwort an welchem Pfad bricht. Die Tickets 54–58 tragen ihren Typ hier ein, die übrigen
 * stehen in `errors-base.ts`. Den Fällen aller Typen stellt der Vertragstest (46) je einen echten abgewiesenen Fall
 * gegenüber, damit die Doku nichts anderes sagt als der Server. Platzhalter: `<i>` Stelle, `<id>` Blatt-ID oder Feld.
 */
import type { QuickTypeName } from '../quick'
import { BASE_ERRORS, type QuickError } from './errors-base'

/** Jeder registrierte Kurztyp nennt seine typischen Fehlerfälle (46); ein neuer Typ ohne Eintrag bricht die Typprüfung. */
export const QUICK_ERRORS: Readonly<Record<QuickTypeName, readonly QuickError[]>> = {
  // Ticket 46: die Typen aus 11, 28 und 42–50 (`errors-base.ts`).
  ...BASE_ERRORS,
  // Ticket 54: API-Vergleich; Inhalt beim Anlegen, Antwort im Ereignis.
  api: [
    { path: '/content/changes/<i>/id', rule: 'unique_ids', when: 'two changes share an id' },
    { path: '/content/changes', rule: 'too_few', when: 'no change' },
    { path: '/content/changes', rule: 'too_many', when: 'more than 50 changes' },
    { path: '/content/changes/<i>/clients', rule: 'too_many', when: 'more than 50 consumers for one change' },
    { path: '/content/endpoint', rule: 'not_empty', when: 'endpoint without visible text' },
    { path: '/payload/policy', rule: 'required', when: 'answer without a chosen policy' },
    { path: '/payload/changeIds', rule: 'too_few', when: 'answer misses a shown change' },
    { path: '/payload/changeIds/<i>', rule: 'unique_ids', when: 'answer names a change twice' },
    { path: '/payload/changeIds/<i>', rule: 'known_option', when: 'answer names an unknown change' }
  ],
  // Ticket 32: Aufgabenpool eines Quiz; geprüft beim Anlegen, bevor ein Versuch zieht. Die Fälle aus 46 bleiben davor.
  quiz: [
    ...BASE_ERRORS.quiz,
    { path: '/content/items/<i>/objective', rule: 'known_option', when: 'item names an objective not in objectives' },
    { path: '/content/pool/objectives/<i>', rule: 'known_option', when: 'pool names an unknown objective' },
    { path: '/content/pool', rule: 'too_few', when: 'no item fits the pool' },
    { path: '/content/pool/draw', rule: 'too_many', when: 'draw exceeds the groups in the pool' },
    {
      path: '/content/items/<i>/when',
      rule: 'in_pool',
      when: 'condition of a pooled item names an item outside the pool'
    }
  ],
  // Ticket 15: Fragerunde; Inhalt beim Anlegen, Antwort im Ereignis (nur aktive, bestätigte Schritte).
  grilling: [
    { path: '/content/steps', rule: 'too_few', when: 'no step' },
    { path: '/content/steps/<i>/id', rule: 'unique_ids', when: 'two steps share an id' },
    { path: '/content/steps/<i>/id', rule: 'invalid_value', when: 'step id is a built-in object member' },
    { path: '/content/steps/<i>/options/<i>/id', rule: 'unique_ids', when: 'two options of a step share an id' },
    { path: '/content/steps/<i>/recommendedId', rule: 'known_option', when: 'recommendation names no option' },
    { path: '/content/steps/<i>/when/step', rule: 'earlier_step', when: 'condition names itself or a later step' },
    { path: '/content/steps/<i>/when/equals', rule: 'known_option', when: 'condition names no option of that step' },
    { path: '/content/steps/<i>/group', rule: 'invalid_value', when: 'steps of one group are not adjacent' },
    // Ticket 16: Das Dokument der Übernahme ist ein Markdown-Pfad im Arbeitsordner.
    {
      path: '/content/document/path',
      rule: 'pattern',
      when: 'document path is absolute, leaves the folder or uses \\'
    },
    { path: '/content/document/path', rule: 'invalid_value', when: 'document is not a .md file' },
    // Ticket 38: Art und Pfad passen zusammen; gesperrte Ziele und die Stelle einer Konfiguration.
    {
      path: '/content/document/path',
      rule: 'invalid_value',
      when: 'path does not fit kind (ticket issues/NN-*.md, adr adr/*.md, config .json) or is .mcp.json, CLAUDE.md, AGENTS.md, .claude/, .git/'
    },
    {
      path: '/content/document/kind',
      rule: 'allowed_value',
      when: 'kind is not spec, ticket, adr, config, decision_log'
    },
    {
      path: '/content/document/pointer',
      rule: 'invalid_value',
      when: 'config without pointer, or pointer on another kind'
    },
    {
      path: '/content/document/pointer',
      rule: 'pattern',
      when: 'pointer is not /name/name with letters, digits, _ . -'
    },
    { path: '/payload/answers/<i>/stepId', rule: 'unique_ids', when: 'answer names a step twice' },
    { path: '/payload/answers/<i>/stepId', rule: 'known_option', when: 'answer names an unknown step' },
    { path: '/payload/answers/<i>/optionId', rule: 'known_option', when: 'answer names an unknown option' },
    { path: '/payload/answers/<i>/stepId', rule: 'invalid_value', when: 'answer for a step off the active path' },
    { path: '/payload/answers', rule: 'required', when: 'a required active step has no answer' }
  ],
  // Ticket 30: Bericht; nur der Inhalt wird geprüft, eine Antwort gibt es nicht.
  report: [
    { path: '/content/findings', rule: 'too_few', when: 'no finding' },
    { path: '/content/findings/<i>/source', rule: 'required', when: 'finding with neither source nor unverified' },
    {
      path: '/content/findings/<i>/unverified',
      rule: 'invalid_value',
      when: 'finding with both source and unverified'
    },
    { path: '/content/findings/<i>/id', rule: 'unique_ids', when: 'two findings share an id' },
    { path: '/content/checks/<i>/id', rule: 'unique_ids', when: 'two checks share an id' },
    { path: '/content/checks/<i>/test', rule: 'required', when: 'check result without a named test' },
    { path: '/content/checks/<i>/findingIds/<i>', rule: 'known_option', when: 'check names an unknown finding' },
    // Ticket 31: erneut geprüfte Befunde eines früheren Stands und das Ticket des Folgeauftrags.
    { path: '/content/rechecked/<i>/id', rule: 'unique_ids', when: 'rechecked names a finding twice' },
    { path: '/content/rechecked/<i>/id', rule: 'invalid_value', when: 'rechecked finding is still listed in findings' },
    { path: '/content/rechecked/<i>/check', rule: 'known_option', when: 'rechecked names an unknown check' },
    {
      path: '/content/ticket',
      rule: 'invalid_value',
      when: 'ticket is not a numbered file under issues/ or lies under agent configuration'
    }
  ],
  // Ticket 55: Datenmodell und Migrationsvorschlag; Inhalt beim Anlegen, Antwort im Ereignis.
  database: [
    { path: '/content/tables', rule: 'too_few', when: 'fewer than two tables' },
    { path: '/content/tables', rule: 'too_many', when: 'more than 50 tables' },
    { path: '/content/tables/<i>/id', rule: 'unique_ids', when: 'two tables share an id' },
    { path: '/content/tables/<i>/label', rule: 'not_empty', when: 'table name without visible text' },
    { path: '/content/targetTableId', rule: 'known_option', when: 'target table is not one of the tables' },
    { path: '/content/tables/<i>/columns', rule: 'too_few', when: 'empty column list (omit columns instead)' },
    { path: '/content/tables/<i>/columns', rule: 'too_many', when: 'more than 50 columns in one table' },
    {
      path: '/content/tables/<i>/columns/<i>/name',
      rule: 'pattern',
      when: 'column name outside ^[a-z][a-z0-9_]{0,62}$'
    },
    { path: '/content/tables/<i>/columns/<i>/name', rule: 'unique_ids', when: 'two columns of one table share a name' },
    { path: '/content/tables/<i>/columns/<i>/type', rule: 'not_empty', when: 'column type without visible text' },
    { path: '/content/tables/<i>/columns/<i>/type', rule: 'too_long', when: 'column type over 63 characters' },
    { path: '/content/tables/<i>/columns/<i>/primaryKey', rule: 'too_many', when: 'second primary key in one table' },
    {
      path: '/content/tables/<i>/columns/<i>/references/tableId',
      rule: 'known_option',
      when: 'reference to a table that is not listed'
    },
    {
      path: '/content/tables/<i>/columns/<i>/references/column',
      rule: 'known_option',
      when: 'reference to a column the referenced table does not list in columns'
    },
    { path: '/content/rows', rule: 'required', when: 'no row count' },
    { path: '/content/rows', rule: 'out_of_range', when: 'negative row count' },
    { path: '/payload/tableId', rule: 'known_option', when: 'answer names another table than the target' },
    { path: '/payload/column', rule: 'pattern', when: 'column name outside ^[a-z][a-z0-9_]{0,62}$' },
    {
      path: '/payload/column',
      rule: 'unique_ids',
      when: 'column name already taken in the target (its columns, or id without columns and targetTableId)'
    },
    { path: '/payload/type', rule: 'allowed_value', when: 'type other than TEXT or INTEGER' },
    {
      path: '/payload/fill',
      rule: 'invalid_value',
      when: 'fill does not match type and required ("" for TEXT, 0 for INTEGER, null if optional)'
    }
  ],
  // Ticket 56: Ausfallsimulation; Wartewerte nur synthetisch, retries und pauseMs nur bei retry.
  failure: [
    { path: '/content/service', rule: 'not_empty', when: 'service without visible text' },
    { path: '/content/attemptMs', rule: 'out_of_range', when: 'attemptMs outside 1 to 60000' },
    { path: '/content/recoveryMs', rule: 'out_of_range', when: 'recoveryMs outside 0 to 600000' },
    { path: '/content/recoveryMs', rule: 'whole_number', when: 'recoveryMs with a fraction' },
    { path: '/content/retries', rule: 'unknown_field', when: 'retries or pauseMs in the content: the user picks them' },
    { path: '/payload/strategy', rule: 'required', when: 'answer without a strategy' },
    { path: '/payload/strategy', rule: 'allowed_value', when: 'strategy other than retry, abort or cache' },
    { path: '/payload/pauseMs', rule: 'required', when: 'retry without pauseMs' },
    { path: '/payload/retries', rule: 'out_of_range', when: 'retries outside 1 to 10' },
    { path: '/payload/pauseMs', rule: 'invalid_value', when: 'pauseMs off the 10 ms grid (0 to 10000)' },
    { path: '/payload/retries', rule: 'unknown_field', when: 'abort or cache with retries or pauseMs' }
  ],
  // Ticket 58: Änderungsfolgen; Modell beim Anlegen, Antwort im Ereignis.
  impact: [
    { path: '/content/nodes/<i>/id', rule: 'unique_ids', when: 'two nodes share an id' },
    { path: '/content/nodes/<i>/uses/<i>', rule: 'known_option', when: 'uses names a node that is not in nodes' },
    { path: '/content/nodes/<i>/uses/<i>', rule: 'unique_ids', when: 'a node names the same use twice' },
    { path: '/content/nodes', rule: 'too_few', when: 'no node' },
    { path: '/content/nodes/<i>/uses', rule: 'required', when: 'node without a uses list (may be empty)' },
    { path: '/payload/rootId', rule: 'known_option', when: 'answer names an unknown changed node' },
    { path: '/payload/testIds', rule: 'too_few', when: 'answer without a test area' },
    { path: '/payload/testIds/<i>', rule: 'unique_ids', when: 'answer names a test area twice' },
    {
      path: '/payload/testIds/<i>',
      rule: 'known_option',
      when: 'answer names a node that is not reachable from rootId'
    }
  ],
  // Ticket 57: Rechtevorschläge pro Rolle; Inhalt beim Anlegen, Antwort im Ereignis.
  access: [
    { path: '/content/roles', rule: 'too_few', when: 'no role' },
    { path: '/content/resources', rule: 'too_few', when: 'no resource' },
    { path: '/content/roles', rule: 'too_many', when: 'more than 50 roles' },
    { path: '/content/resources', rule: 'too_many', when: 'more than 50 resources' },
    {
      path: '/content',
      rule: 'too_many',
      when: 'roles × resources too large: the full answer must fit into one event (64,000 characters)'
    },
    { path: '/content/roles/<i>/id', rule: 'unique_ids', when: 'two roles share an id' },
    { path: '/content/resources/<i>/id', rule: 'unique_ids', when: 'two resources share an id' },
    { path: '/content/roles/<i>/label', rule: 'not_empty', when: 'role name without visible text' },
    {
      path: '/content/grants',
      rule: 'unknown_field',
      when: 'content carries permissions; it only names roles and resources'
    },
    { path: '/payload/grants', rule: 'too_few', when: 'answer misses a cell' },
    { path: '/payload/grants/<i>', rule: 'unique_ids', when: 'answer names a cell twice' },
    { path: '/payload/grants/<i>/roleId', rule: 'known_option', when: 'answer names an unknown role' },
    { path: '/payload/grants/<i>/resourceId', rule: 'known_option', when: 'answer names an unknown resource' },
    { path: '/payload/grants/<i>/access', rule: 'allowed_value', when: 'level other than none, read or write' },
    { path: '/payload/reason', rule: 'required', when: 'a level above none without a reason' }
  ],
  // Ticket 53: Architekturentscheidung; Inhalt beim Anlegen, Antwort im Ereignis.
  adr: [
    { path: '/content/subject', rule: 'required', when: 'no subject' },
    { path: '/content/options', rule: 'too_few', when: 'fewer than two options: a decision needs an alternative' },
    { path: '/content/options/<i>/id', rule: 'unique_ids', when: 'two options share an id' },
    { path: '/content/options/<i>/cost', rule: 'required', when: 'option without its drawback' },
    { path: '/content/options/<i>/cost', rule: 'not_empty', when: 'drawback without visible text' },
    { path: '/content/model/version', rule: 'required', when: 'model without the version of its architecture page' },
    {
      path: '/content/document/path',
      rule: 'invalid_value',
      when: 'document outside an adr/ folder or a locked target'
    },
    { path: '/content/<id>', rule: 'unknown_field', when: 'a prefilled reason: the user gives it' },
    { path: '/payload/optionId', rule: 'required', when: 'answer without a chosen option' },
    { path: '/payload/optionId', rule: 'invalid_value', when: 'answer names no offered option' },
    { path: '/payload/reason', rule: 'required', when: 'answer without a reason' },
    { path: '/payload/reason', rule: 'invalid_value', when: 'reason without visible text' }
  ],
  // Ticket 60: Verwendung einer eigenen Komponente; Inhalt beim Anlegen, Antwort im Ereignis.
  component: [
    { path: '/content/componentId', rule: 'pattern', when: 'componentId is not a definition id' },
    { path: '/content/inputs/subject', rule: 'required', when: 'use without a subject' },
    { path: '/content/<id>', rule: 'unknown_field', when: 'fields, definition, answers or HTML sent with the use' },
    { path: '/payload/values/<id>', rule: 'unknown_field', when: 'answer carries a field the definition lacks' },
    { path: '/payload/values/<id>', rule: 'required', when: 'answer misses a required field' },
    {
      path: '/payload/values/<id>',
      rule: 'invalid_value',
      when: 'unknown option id, number not finite or empty value'
    },
    { path: '/payload/version', rule: 'invalid_value', when: 'answer names another version' }
  ]
}
