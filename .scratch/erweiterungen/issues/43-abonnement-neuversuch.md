---
stage: verify
---

# 43: Abonnement nach einem Transportfehler erneut anmelden

**What to build:** Nach einem fehlgeschlagenen Abo verhindert der Host die nächste Anfrage für denselben Namen und Filter.

**Type:** bug

**Plan:** [Umsetzungsplan · A](../../architecture/specs/plugin-app-core.md#a-ereignisse-und-workflows) · [Review · A2](../../architecture/research/plugin-app-core/README.md)

**Blocked by:** 42

**Status:** ready-for-agent

## Was passiert

Nach einem fehlgeschlagenen Abo verhindert der Host die nächste Anfrage für denselben Namen und Filter.

## Erwartet

Ein Test lehnt die erste Transportanfrage ab und meldet anschließend denselben Filter erneut an.

## Umfang

PR #288, zuletzt 11c648cd7. In src/extension-host/events.ts und src/shared/contract/events/subscribe.ts die Verantwortung für erneutes Anmelden auf eine Stelle begrenzen. Die lokale Verteilung und die Vertragsantwort not-running getrennt betrachten. Keine Wiederholungsschleife einführen.

## Abnahmekriterien

- [x] Ein Test lehnt die erste Transportanfrage ab und meldet anschließend denselben Filter erneut an.
  - Prüfung: review · Genau zwei Anfragen erreichen den Vertrag. Nach Erfolg kommt ein neues Ereignis an. · manual
  - Beleg: test · events.test.ts im Erweiterungs-Host und Gegenprobe A2 zählen nach dem ersten Transportfehler genau zwei Anmeldungen. · be7dac10f
- [x] Parallele identische Anmeldungen im Erfolgsfall erzeugen keine unnötigen Abos. Unterschiedliche Filter bleiben unabhängig.
  - Prüfung: review · Ein Transportabo bedient zwei Empfänger desselben Filters. Nach deren Abmeldung bleibt kein lokaler Handler aktiv. · manual
  - Beleg: test · Die Hosttests prüfen gemeinsame Filter und die getrennte Abmeldung zweier Empfänger. · be7dac10f
- [x] Ungültige Filter sowie vorübergehend inaktive Erweiterungen behalten die dokumentierten Fehler- und Wiederanlaufregeln.
  - Prüfung: review · Ein ungültiger Filter ergibt keinen Treffer. Nach Aktivierung empfängt ein gültiges bestehendes Abo wieder Ereignisse. · manual
  - Beleg: test · Die Fälle für ungültige Filter, unzulässige Präfixe und not-running bewahren die Filterung auch nach dem Nachlesen. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · 5d1a13036, 91c87a40d und e2ee50911 · Eine zweite Anmeldung erreicht den Transport nach einem Fehler erneut. Die alte Abmeldung entfernt keinen neuen Empfänger. Freigabe zur Umsetzung nach dem [Abgleich des Zielstands](../../architecture/research/plugin-app-core/ausgangsstand.md). Persönliche Abnahme von Prozesse und Zusammenbau 13 bleibt offen.

21.12.2026 · Vor der Triage den Zielstand prüfen. Ist die Korrektur dort bereits enthalten, mit dem angegebenen Gegenfall belegen und keine zweite Implementation anlegen.
