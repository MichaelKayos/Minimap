# 07: Prüfung mit einem echten GitHub-Release

**What to build:** Von Hand prüfen, dass eine installierte Version sich über ein echtes GitHub-Release aktualisiert (Windows, Linux) bzw. darauf hinweist (macOS).

**Type:** review

**Blocked by:** 04, 05, 06, release-workflow/04

**Status:** needs-triage

Bezug: [Spezifikation](../spec.md); [release/02](../../release/issues/02-pakete-veroeffentlichen.md).

## Abnahmekriterien

- [ ] Mit zwei Releases aus dem Release-Workflow (Entwurf veröffentlicht, oder ein Test-Repository): Windows installiert per Benutzer ohne UAC-Abfrage und aktualisiert sich beim Beenden und über „Neu starten und aktualisieren“.
- [ ] Linux: das AppImage aktualisiert sich; in einem Ordner ohne Schreibrecht nur Hinweis.
- [ ] macOS: Hinweis mit Download-Link, kein Versuch zu installieren.
- [ ] Laufende Sessions laufen nach dem Neustart weiter und erscheinen wieder; die Rückfrage nannte sie vorher.
- [ ] Vorabversionen erscheinen nur mit dem Häkchen.

## Comments
