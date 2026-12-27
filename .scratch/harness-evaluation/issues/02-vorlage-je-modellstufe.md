# 02: Knappe gegen ausführliche Vorlage je Modellstufe

**What to build:** Arbeitet ein starkes Modell mit einer knappen, beschreibenden Vorlage besser als mit unserer ausführlichen, und kehrt sich das bei einem kleineren Modell um?

**Type:** research

**Blocked by:** 01

**Status:** needs-triage

[H2 der Recherche](../../agent-harness/research/freehand/uebernahme.md#spannungsfeld-freehand-gegen-behavior-tree-und-goap) · Vorlage `auto-ticket` ([always-on-agents/05](../../always-on-agents/issues/05-vorlagen-fuer-den-autopilot.md))

## Abnahmekriterien

- [ ] Zwei Varianten der Autopilot-Vorlage sind festgelegt: die heutige und eine knappe Beschreibung von Umgebung, Ziel und Ende ohne vorgegebenen Ablauf.
  - Prüfung: standard · beide Texte im Kommentar · manual
- [ ] Beide Varianten sind auf dem Prüfstand aus 01 mit mindestens zwei Modellstufen gelaufen.
  - Prüfung: review · Tabelle Variante × Modell → Ergebnis, Kosten, Zeit · manual
- [ ] Die Empfehlung sagt, ob Struktur je Modellstufe ins Harness-Profil gehört (H2), und nennt die Grenzen der Messung.
  - Prüfung: review · Aussage über die Selbstangaben des Papers hinaus belegt oder als offen markiert · manual

## Comments

18.12.2026 · Recherche ITER-01: Das Paper zeigt für Claude ein gemischtes Bild (Selbstangabe): FreeHand vorn auf Opus 5.5 (+7,0 Punkte, auf Terminal-Bench 4 allein nicht signifikant), Claude Code vorn auf Sonnet 5.5 (+6,7 Punkte). Die knappe Vorlage für erfahrene Nutzer steht als Ticket in [session-templates/13](../../session-templates/issues/13-knappe-vorlage-fuer-eigene-setups.md); dieses Ticket liefert ihr die Messung (EXP-16).

- 2026-12-23: Bleibt für später, hinter [01](01-wiederholbare-tickets-als-pruefstand.md). Kosten und Zeit der Tabelle kommen aus denselben Quellen wie dort. Bis dahin gilt für Änderungen an der Vorlage die Regel aus der [Spec](../spec.md).
