---
stage: verify
---

# 02: Einrichtung nach der Referenz und Einrichtungs-Session

**Früher:** `app-rahmen/23`

**What to build:** Die Einrichtung aus setup-onboarding/01 legt alles an, was ein Ordner für die Arbeit mit Minimap braucht, nach dem Vorbild dieses Repos (`CLAUDE.md`, `docs/agents/`, `docs/adr/`, ein erstes Feature). Beim ersten Öffnen eines nicht eingerichteten Ordners geht der Dialog von selbst auf. Danach startet auf Wunsch eine Einrichtungs-Session, die den Nutzer befragt und prüft, ob alles zum Arbeiten mit der App und ihrem Workflow passt.

**Type:** task

**Blocked by:** 01

**Status:** claimed

## Abnahmekriterien

- [x] Beim ersten Öffnen eines Ordners ohne `.minimap/setup.json` geht der Dialog „Projekt einrichten“ von selbst auf, einmal je Ordner (gemerkt im Benutzerdatenordner). Danach bleiben Hinweis und Menüeintrag; ist der Hinweis ausgeblendet, geht der Dialog nicht von selbst auf. Ohne Bestätigung wird weiterhin nichts geschrieben.
- [x] Die eingebauten Vorlagen bilden `docs/agents/issue-tracker.md`, `triage-labels.md`, `domain.md` und den Abschnitt „Agent skills“ der `CLAUDE.md` dieses Repos vollständig nach, allgemein gehalten: ohne Minimap-eigene Bereiche, ohne Sprachregel, in de und en.
- [x] Die Einrichtung legt `docs/adr/README.md` an, wenn es fehlt.
- [x] Hat der Ticket-Ordner noch kein Feature, legt die Einrichtung ein erstes Feature („Erste Schritte“ / „Getting started“) mit `spec.md` und dem Ticket `01` „Einrichtung prüfen“ an, damit das Board nicht leer ist. Gibt es schon ein Feature, entsteht keins.
- [x] Der Dialog hat den Haken „Danach eine Einrichtungs-Session starten“, vorbelegt an. Mit Haken startet nach erfolgreicher Einrichtung eine Session mit einem eingebauten Auftrag (Platzhalter Projektname und Ticket-Ordner), der den Nutzer Frage für Frage befragt und die Einrichtung prüft und ergänzt. Der Auftrag lässt sich wie die übrigen Vorlagen im Benutzerdatenordner ersetzen.
- [x] Unit-Tests für die neuen Inhalte und Pfade, das erste Feature und den Auftrag; E2E: Dialog geht von selbst auf, und mit Haken startet die Einrichtungs-Session.
- [x] `GLOSSARY.md` und `docs/agents/issue-tracker.md` beschreiben die Einrichtungs-Session und die neuen Dateien.

## Entscheidungen

- **Auslöser:** Der Dialog geht beim ersten Öffnen von selbst auf (vorbelegt, ein Klick zum Bestätigen). Hinweis und Menü bleiben. Nie ohne Bestätigung (wie in 22).
- **Einrichtungs-Session:** Haken im Dialog, vorbelegt an, wie „Gleich eine Session starten“ bei „Neues Feature“.
- **Inhalte:** vollständige allgemeine Kopie der Referenz in `docs/agents/` dieses Repos, dazu `docs/adr/` und ein erstes Feature.
- **Ticket:** eigenes Ticket; 22 bleibt, wie es gebaut ist, in der Nachprüfung. Gleicher Branch und PR #25.

## Comments

- Umgesetzt: Vorlagen als Markdown unter `src/shared/setup/content/<sprache>/` (über `import.meta.glob` mit `?raw`), neue Vorlagen `adr-readme`, `feature-spec`, `feature-ticket`, `init-session`. Die neue `AGENTS.md` setzt den Abschnitt über `{{section}}` ein, eine Benutzervorlage für `agents-section` gilt also auch dort. `runSetup` gibt bei Erfolg `initPrompt` zurück; der Dialog startet damit eine Session namens „Einrichtung“ mit den gemerkten Optionen.
- Das erste Feature entsteht, wenn der Ticket-Ordner keinen sichtbaren Unterordner hat (außer dem eigenen eines abgebrochenen Laufs). Ein Unterordner ohne `spec.md` zählt dabei schon als Feature; lieber kein Feature zu viel.
- Öffnen von selbst: gemerkt als `setupOffered` in `settings.json`. Neu: `"setupAutoOffer": false` dort schaltet es ab; die E2E-Profile (Fixtures und Stufe „real“) setzen das, die Fälle der Einrichtung schalten es ein. Dass ein ausgeblendeter Hinweis das Öffnen verhindert, folgt aus `offerOnce` und ist nicht eigens per E2E geprüft.
- Die Einrichtungs-Session hängt am Ticket „Einrichtung prüfen“ (`sessions:` im Frontmatter, Spalte bleibt), wenn es zu dieser Einrichtung gehört: `runSetup` gibt es als `ticket` zurück, der Workflow-Store wartet bis zu 5 s, bis das Board es gelesen hat, sonst startet sie ohne Verknüpfung.
- Nebenbei behoben (aus 22): Das BOM wurde als Text `FEFF` statt `\uFEFF` gesucht; die Tests prüften dasselbe falsche Zeichen und bestanden darum.
- Durchsicht mit impeccable (Dialog und Vorlagen) und Feinschliff danach: Haken vor der Liste, Knopf „Einrichten und Session starten“, Meldung nach dem Start, entprellte Prüfung; Einrichtungs-Session schlägt Antworten vor und schreibt nur nach Zustimmung; das Ticket „Einrichtung prüfen“ ist `ready-for-human` vom Typ `task`. Die Liste im Dialog zeigt oben, was angelegt oder ergänzt wird; was schon da ist, liegt eingeklappt darunter („N Einträge schon da, ohne Änderung“).
- Geprüft nach dem Merge von session-templates (89618d6): `npm run check` (1591 bestanden), E2E alle Stufen (141 fake, 3 real, 1 sprache, 1 englisch).
