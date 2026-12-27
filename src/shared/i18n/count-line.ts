/**
 * Eine Ergebniszeile aus Zahlen und Wörtern, etwa „2 gesendet · 1 wartet“:
 * Teile mit der Zahl 0 fallen weg, die übrigen stehen in ihrer Folge. Ein
 * Wort als Paar `[Einzahl, Mehrzahl]` steht bei 1 in der Einzahl, sonst in der Mehrzahl.
 */
type CountWord = string | readonly [one: string, many: string]

const wordFor = (count: number, word: CountWord): string =>
  typeof word === 'string' ? word : count === 1 ? word[0] : word[1]

export const countLine = (parts: readonly (readonly [count: number, word: CountWord])[]): string =>
  parts
    .filter(([count]) => count !== 0)
    .map(([count, word]) => `${count} ${wordFor(count, word)}`)
    .join(' · ')
