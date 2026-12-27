# 11: Belegten Ordner bei geplanter CI-Leseprüfung unterscheiden

**What to build:** Vor Beginn einer rein lesenden Prüfung Belegung als Warten kenntlich machen und den nächsten sicheren Termin erhalten.

**Type:** task

**Status:** needs-triage

[IR-11](../specs/befunde.md) · P2 · Zeitplan und Git · Bedienproblem · 1–2 PT · Sicherheit mittel bis hoch · Vor Merge nein

## Auswirkung

Ein vorübergehender Schreibkonflikt kann eine wiederkehrende Leseprüfung bis zum manuellen Eingriff deaktivieren.

## Ziel

Vor Beginn einer rein lesenden Prüfung Belegung als Warten kenntlich machen und den nächsten sicheren Termin erhalten.

## Schritte zum Nachstellen

Bei freier Elternsession und anderem Schreiber im selben Checkout eine CI-Prüfung fällig werden lassen. Der Code behandelt busy wie failed.

src/main/sessions/automation-run.ts:65–75, native-changes.ts:218–242, native-automations.ts:66–67,104–107,148–151 und src/main/git/native-folders.ts:49–50. Der äußere Lesezugriff schließt einen inneren Schreibanspruch ein.

## Abnahmekriterien

- [ ] Mit echter Ordnerprüfung und Git-Ersatz bleibt der Zeitplan bei vorübergehender Belegung nachvollziehbar aktiv.
- [ ] Vor dem nächsten Lesen Branch, HEAD und Recht erneut prüfen. Keine Wiederholung unklarer Wirkungen.

## Comments

Nur Vorschlag aus dem [Integrationsreview](../specs/verbesserungsplan.md). Keine zwingende Vorarbeit innerhalb dieses Bereichs. [Prüfstand und Belege](../specs/pruefprotokoll.md).
