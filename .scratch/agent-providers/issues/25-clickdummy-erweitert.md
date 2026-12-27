# 25: Speicher, Profile und Übergaben erproben

**What to build:** Die übrigen Szenen im Clickdummy mit fiktiven Konten und zwei getrennten Speicherbereichen erproben.

**Type:** prototype

**Blocked by:** 05

**Status:** resolved

[Grundlage](../prototype/plan.md) · [Lieferplan](../specs/lieferplan.md) · Erweiterte Verwaltung

## Abnahmekriterien

- [ ] Cache-Löschung und Verlust lokaler Originale sind unterscheidbar. Falsches Konto und unklare Übernahme führen zu sicheren Ansichten.
- [ ] Kontextvorschau, Rückgabe und Vergleich sind gesichtet. Änderungen vor Freigabe der abhängigen UI-Tickets dokumentieren.

## Comments

12. Dezember 2026 · [Lokaler Verlust und Wiederherstellung](../prototype/anbieter/clickdummy.html#scene=loss) sowie [zweite Sichtung](../prototype/anbieter/projekt-review.md). Fester Prüfstand, Richtung und mehrere Rückgaben durchgespielt. Rückmeldung offen.

12. Dezember 2026 · [Clickdummy](../prototype/anbieter/clickdummy.html#scene=hand) und [Rundgang mit offener Sichtung](../prototype/anbieter/README.md) auf dem Zweig `codex/agent-providers`. Abnahme durch den Nutzer steht aus.

12. Dezember 2026 · Nach der zweiten Sichtung vom Nutzer abgenommen. Keine echten Konto- oder Datenzugriffe.

## Answer

Der Nutzer hat [Stand 2cf19405](../prototype/anbieter/README.md) gemäß [Q138](../spec.md) als Referenz für Profilwechsel, Übergabe, Rückgabe und Speicherverwaltung bestätigt. [Lokaler Verlust](../prototype/anbieter/clickdummy.html#scene=loss) ist getrennt von der Cache-Löschung erprobt. Die [Nachprüfung](../prototype/anbieter/projekt-review.md) dokumentiert die Grenzen.
