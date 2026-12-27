import type { CostPricesMessages } from '../de/cost-prices'

export const costPrices: CostPricesMessages = {
  title: 'Configure prices',
  intro: 'US dollars per million tokens. Your own values apply only on this computer.',
  builtIn: (asOf: string) => `Built-in table as of ${asOf}, source:`,
  source: 'Anthropic pricing page',
  legend: 'Highlighted: your own value, different from the built-in table.',
  invalidFile: 'prices.json was invalid in whole or in part. The built-in prices apply to those entries.',
  loading: 'Reading prices …',
  columns: {
    model: 'Model',
    input: 'Input',
    output: 'Output',
    cacheWrite5m: 'Cache write (5 min)',
    cacheWrite1h: 'Cache write (1 h)',
    cacheRead: 'Cache read',
    actions: 'Action'
  },
  field: (model: string, kind: string) => `${model}, ${kind}, US dollars per million tokens`,
  builtInValue: (value: string) => `Built-in: ${value}`,
  noBuiltInValue: 'No built-in price',
  row: {
    own: 'own values',
    unknown: 'price unknown',
    noBuiltIn: 'no built-in price'
  },
  reset: 'Built-in values',
  resetModel: (model: string) => `Built-in values for ${model}`,
  wrongNumbers: (count: number) =>
    `${count === 1 ? '1 field does' : `${count} fields do`} not contain a valid number. Numbers from 0 are allowed, such as 3 or 0.30.`,
  partial: (models: string) => `Values are missing for ${models}. Enter all five or leave the row empty.`,
  cancel: 'Cancel',
  apply: 'Apply',
  applying: 'Applying …',
  close: 'Close dialog',
  saved: 'Your own prices are in use. They apply only on this computer.',
  failed: {
    invalid: 'The prices could not be saved like this. Check the rows and try again.',
    newer: 'prices.json comes from a newer version of Minimap and stays unchanged.',
    io: 'prices.json could not be written. Check the permissions of the user data folder.',
    unreachable: 'The prices could not be applied. Try again.'
  }
}
