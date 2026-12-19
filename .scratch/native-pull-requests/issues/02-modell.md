# 02: PR-Dateien und Zustandswechsel modellieren

**What to build:** Den [Vertragsentwurf](../specs/vertrag.md) als versioniertes Schema mit reinen Übergangsregeln umsetzen.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] Eine Datei mit Umlauten, mehrzeiliger Diskussion und unbekannten Feldern übersteht Lesen und Schreiben ohne Inhaltsverlust.
- [ ] Tests decken alle sieben Zustände, erneutes Öffnen, ungültige Übergänge und neue Quellcommits ab.
- [ ] Ein fremder Versionsstand, doppelte IDs oder ungültige Pflichtfelder liefern einen unterscheidbaren Fehler und lösen keinen Schreibvorgang aus.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).
