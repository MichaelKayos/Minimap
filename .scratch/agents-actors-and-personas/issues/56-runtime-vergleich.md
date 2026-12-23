# 56: Wiederanlauf und Ausführungsgrenzen vergleichen

**What to build:** Kann Flue hinter dem bestehenden Provider-Vertrag einen überprüfbaren Vorteil gegenüber einer kleinen lokalen Steuerung zeigen?

**Type:** research

**Status:** needs-info

[G1–G4](../spec.md) · [Software-Design und Prüfplan](../specs/agent-runtime.md) · [Framework-Vergleich](../research/agent-runtime/vergleich.md)

## Abnahmekriterien

- [ ] Version und Laufzeit beider Kandidaten festhalten. Ein isoliertes Testprofil und ein Ersatzanbieter genügen. Kein Zugriff auf produktive Sitzungen oder echte Research-Daten.
- [ ] Alle Fälle aus dem Prüfplan mit getrennten Prozessen, zwei Fenstern und einem künstlichen Abbruch unmittelbar vor und nach Versand ausführen. Unklarer Ausgang erzeugt keine blinde Wiederholung.
- [ ] Anzahl externer Wirkungen, Wiederanlaufzeit, Speicher für wartende Aufträge und Paketgröße vergleichen. Ausschlussgründe, Rückweg und Empfehlung dokumentieren.

## Comments

16.12.2026 · [Leitstelle im gemeinsamen Clickdummy](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#agents). Die [ausführbare Vorprobe](../research/agent-runtime/probe.test.mjs) deckt nur die reine Zustandslogik ab. Die Wahl der Laufzeit ist offen. Der [Verhaltensvergleich](49-verhaltenssteuerung.md) ist eine eigene Entscheidung.

- 2026-12-20: M1 und M3 ([Minimap-Agenten](../specs/minimap-agenten.md)): eigene Laufzeit für Minimap-Agenten mit Journal, Big-Brain als Anbieter-Session; ein Framework wie Flue ist damit nicht nötig. Wiederanlauf und Nachspielen prüft der Spike [70](70-spike-takt-und-nachspielen.md).
