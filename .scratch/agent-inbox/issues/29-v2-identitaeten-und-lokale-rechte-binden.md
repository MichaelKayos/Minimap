---
stage: verify
---

# 29: Identitäten und lokale Rechte binden

**What to build:** V2.0 · Registrierung, temporärer Ablauf, Widerruf und erneute Freigabe mit Diff prüfen.

**Type:** task

**Blocked by:** 27

**Status:** ready-for-agent

[Plan](../specs/agent-inbox-v2.md), Q75,84,85,86,105,106,107,163,164,186,189 · [V2-29](../specs/inbox-v2-lieferplan.md) · [Vertrag](../specs/inbox-v2-vertrag.md)

## Abnahmekriterien

- [x] Registrierung, temporärer Ablauf, Widerruf und erneute Freigabe mit Diff prüfen.
- [x] Direkte Dateien bleiben lesbar und können weder Identität noch höhere Rechte erteilen.

## Comments

- 12.12.2026 · 0edc259eb, bbca5a928, b00e8b2c2 · Gebaut in Welle 2, Prüfung am Ende. Registrierung, Freigaben, Rechteänderungen und Widerruf je logischem Stamm. 16 gezielte Tests nach Integration mit 28 bestanden.

- 12.12.2026 · 912350b2f · Nachprüfung der zweiten Welle. Die Manifestprüfung beanstandete die kombinierte Präfix- und Regexprüfung. Dieselbe begrenzte Adressprüfung gilt nun für das IPC-Manifest und Ansprüche. 20 Tests zu Manifest, Ansprüchen und Freigaben bestanden.

- 12.12.2026 · 9c9cba861 · Korrekturen aus der ersten unabhängigen Prüfung. Ein manuell bestätigtes Profil ließ sich durch nachträgliche Änderung in der Projektdatei unbemerkt aktivieren. Jetzt gilt ein lokal bestätigter Fingerabdruck für Profil, Rolle und Ziele. Die Gegenprobe bestand nach der Korrektur.

- 12.12.2026 · aac311b59, 8ce11a140 · Zweite Gesamtprüfung. `npm run check` stoppte bei `InboxRoleReview.vue:21:71`: „Was Daten ändert, geht über einen Store (architecture/77)“. Rollenfreigaben laufen nun über den Store. Fünf Prüfungen für Rollen und Kommunikation bestanden. Zwei Fake-E2Es wählen die Freigabe über die Oberfläche.

- 13.12.2026 · Befristete Rechte, Generationswechsel, Widerruf und lokale Rollenfreigabe nach externer Profiländerung geprüft. `npm run check` (8.694 bestanden, 34 übersprungen), `quality:change` gegen `e31303e0` ohne neue Befunde und Fake-E2E (213/213) bestanden. [Prüfprotokoll](../specs/inbox-v2-uebergabe.md).
