# 05: Mich als Kontakt im Projekt anlegen und zuordnen

**What to build:** Aus dem eigenen Profil auf Klick einen Kontakt in der Umgebung anlegen oder aktualisieren und lokal festhalten, welcher Kontakt „ich“ bin.

**Type:** task

**Blocked by:** 02, 03, 04

**Status:** needs-triage — wartet auf Abnahme des Clickdummys 01

[Plan](../spec.md) V5, E4, V8, V9

## Abnahmekriterien

- [ ] Ohne Zuordnung bietet die Kontaktliste „Als Kontakt im Projekt anlegen“; vor dem Schreiben zeigt eine Vorschau die Datei und den Hinweis, dass sie mit Git geteilt wird.
- [ ] Gibt es einen Kontakt mit gleicher ID oder E-Mail, bietet Minimap „Das bin ich“ statt eines zweiten Kontakts an.
- [ ] Die Zuordnung (Umgebung → Kontakt-ID) liegt in den App-Daten, nicht im Repository, und übersteht einen Neustart.
- [ ] „Kontakt aktualisieren“ erscheint nur bei Abweichung zwischen Profil und Kontakt und schreibt nur auf Klick.
- [ ] Beim Öffnen einer Umgebung wird nie automatisch geschrieben (Test).

## Comments
