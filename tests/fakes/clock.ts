/** Eine Uhr, die nur der Test stellt: Warten kostet keine Zeit, es rückt sie vor. */
export function fakeClock(start = 1_800_000_000_000) {
  let time = start
  const waits: number[] = []
  return {
    now: () => time,
    async wait(ms: number) {
      waits.push(ms)
      time += ms
    },
    advance: (ms: number) => void (time += ms),
    /** Was jemand abwarten wollte, der Reihe nach. */
    waits
  }
}
