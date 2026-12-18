# 01: Grilling Updates: Wie Minimap neue Releases findet und sich selbst aktualisiert

**What to build:** Im Grilling entscheiden, wie die App ein neues GitHub-Release erkennt, es lädt und installiert, und die Spezifikation danach auf den entschiedenen Stand bringen und in Tickets schneiden. In diesem Ticket wird nichts gebaut.

**Type:** grilling

**Status:** resolved

Bezug: [Spezifikation](../spec.md), [security/05](../../security/issues/05-entscheidung-signieren-vor-veroeffentlichung.md), [release/01](../../release/issues/01-release-stand-festlegen.md), [release/02](../../release/issues/02-pakete-veroeffentlichen.md), [infrastructure/01](../../infrastructure/issues/01-installation-und-start.md).

## Abnahmekriterien

- [x] Die Entscheidungen stehen in der Spezifikation unter „Entscheidungen“.
- [x] Eine Entscheidung mit Tragweite (Update-Mechanismus, Signieren) steht als ADR unter `docs/adr/`.
- [x] Die Umsetzung ist in Tickets unter `issues/` geschnitten.

## Answer

Drei Runden am 2026-12-12; die 18 Entscheidungen stehen in der [Spezifikation](../spec.md) unter „Entscheidungen“. Kurz: `electron-updater` mit GitHub-Provider; Windows (NSIS pro Benutzer) und AppImage laden im Hintergrund und installieren beim Beenden oder über „Neu starten und aktualisieren“ nach der Rückfrage beim Beenden; macOS bleibt ad hoc signiert und bekommt nur den Hinweis mit Link, bis `security/05` eine Developer ID bringt ([ADR 0020](../../../docs/adr/0020-selbst-aktualisieren-mit-electron-updater.md)). Nur Release-Builds prüfen; ruhiger Eintrag im Kopf, keine Benachrichtigung. Der Release-Workflow ist ein eigenes Feature ([release-workflow](../../release-workflow/spec.md)). Kein Clickdummy. Tickets 02–07.

## Comments

- 2026-12-12: Die Blockade durch `security/05` entfiel: Entscheidung 2 legt den Weg ohne Developer ID fest, mit Developer ID ändert sich nur macOS.
