// Die Probe lebt nur so lange wie das geöffnete Modell. Sie ist kein Teil der
// Projektfassung und nimmt weder am Speichern noch am Rückgängigmachen teil.
export function initialProbe() {
  return { top: 95, second: 64, single: false, keyed: true }
}

export type MarkingProbe = ReturnType<typeof initialProbe>

export function probeFacts(probe: MarkingProbe) {
  return [probe.top, probe.single ? undefined : probe.second, probe.keyed] as const
}
