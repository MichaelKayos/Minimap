/** Nach Zeichen, ohne Sprache des Systems: überall dieselbe Reihenfolge. */
export const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)
