---
schema_version: 3
id: "pr-feature-session-dienst-ec051d5"
title: "Chats, Terminals und Handy-Routinen gemeinsam steuern und Entwürfe erhalten"
stage: "in-development"
assignees: []
collaborators: []
claim:
  status: "open"
  since: null
blocked_by: []
arbeitsstand: null
branch: "feature/session-dienst"
base: "main"
worktree: null
created_at: "2027-01-01T12:35:37Z"
updated_at: "2027-01-02T10:55:12.663Z"
github:
  draft: true
  head_repository: "Luis85/Minimap-Fork"
  head_sha: "94bdcda451fd1d267578fa3d475f61b643a70d3b"
  node_id: "PR_kwDOWhOD9c8AAAABcFAO4g"
  number: 30
  state: "open"
  url: "https://github.com/Luis85/Minimap-Fork/pull/30"
  created_at: "2027-01-01T12:35:37Z"
  updated_at: "2027-01-02T10:46:20Z"
  synced_at: "2027-01-02T10:46:20Z"
---

# Chats, Terminals und Handy-Routinen gemeinsam steuern und Entwürfe erhalten

`pr-feature-session-dienst-ec051d5` · [#30](https://github.com/Luis85/Minimap-Fork/pull/30) · Stufe: in-development

## Worum es geht

**Was:** Minimap führt Starts, laufende Aufträge und das Ende von Chats und Terminals an einer Stelle zusammen. Am Handy lassen sich Routinen planen und verfolgen. Am Rechner bleiben Entwürfe beim Neuladen erhalten.

**Nutzen:** Wer nach einer Unterbrechung zurückkommt, kann den Auftrag wiederfinden und bei unklarem Versand selbst entscheiden, ob er erneut gesendet werden soll.

**Outcome:** Ein wiederholter Start soll keinen zweiten Auftrag erzeugen. Nach einem Neustart soll erkennbar sein, welcher Text nur vorbereitet war und welcher bereits übergeben wurde. Der vollständige Versuch mit zwei Factories und einem Handy steht aus.

**Vorhaben:** Mehrere Factories vom Handy steuern

## Tickets

- `.scratch/sessions/issues/105-nur-der-session-dienst-schreibt-ins-register.md` · gebaut, Nachweise und Abnahme offen
- `.scratch/sessions/issues/106-native-sessions-entstehen-nur-im-session-dienst.md` · gebaut, Nachweise und Abnahme offen
- `.scratch/sessions/issues/107-terminal-sessions-entstehen-nur-im-session-dienst.md` · gebaut, Nachweise und Abnahme offen
- `.scratch/sessions/issues/108-fortsetzen-anhalten-und-klaeren-im-session-dienst.md` · gebaut, Nachweise und Abnahme offen
- `.scratch/sessions/issues/109-autopilot-und-workflows-starten-durch-das-tor.md` · gebaut, Nachweise und Abnahme offen
- `.scratch/sessions/issues/110-entwuerfe-bekommen-einen-eigenen-platz.md` · gebaut, Nachweise und Abnahme offen
- `.scratch/sessions/issues/111-session-und-erster-auftrag-entstehen-zusammen.md` · gebaut, Nachweise und Abnahme offen
- `.scratch/sessions/issues/138-unklarer-nativer-chat-bleibt-nach-absturz-gesperrt.md` · gebaut, Nachweise und Abnahme offen
- `.scratch/sessions/issues/139-prozessnachweis-fuer-macos-und-windows.md` · Prozessprüfung eingebunden, Plattformnachweis offen
- `.scratch/dateien/issues/93-dateien-lesen-dokumente-bilder-pruefnotizen-und-links.md` · Nachprüfen
- `.scratch/dateien/issues/95-dateien-ohne-fenster-ordnerwaechter-und-vorschau-haengen-an.md` · Nachprüfen
- `.scratch/dateien/issues/96-dateien-ohne-fenster-dateiliste-textsuche-und-markdown-index.md` · Nachprüfen
- `.scratch/dateien/issues/97-dateien-beobachten-und-suchen-ordner-dateiinhalt-suche-und-v.md` · Nachprüfen
- `.scratch/architecture/issues/168-environment-service.md` · Nachprüfen
- `.scratch/erweiterungen/issues/48-host-lebenszyklus.md` · Teile umgesetzt, Abnahmekriterien offen
- `.scratch/erweiterungen/issues/49-renderer-und-anbieter.md` · Teile umgesetzt, Abnahmekriterien offen
- `.scratch/delivery-system/issues/44-uebergaben-zwischen-factories.md` · Vertrag aus main, Nachprüfen
- `.scratch/delivery-system/issues/36-work-backlog-factory-entwerfen.md` · Planung, Umsetzung offen
- `.scratch/delivery-system/issues/37-factory-im-work-backlog-konfigurieren.md` · Planung, Umsetzung offen
- `.scratch/delivery-system/issues/38-orchestrator-startet-agents-und-worker.md` · Planung, Umsetzung offen
- `.scratch/delivery-system/issues/39-entfernte-worker-nehmen-vom-stapel.md` · Planung, Umsetzung offen
- `.scratch/delivery-system/issues/40-subfactories.md` · Planung, Umsetzung offen
- `.scratch/delivery-system/issues/41-idee-gebuendelt-an-die-factory.md` · Planung, Umsetzung offen
- `.scratch/delivery-system/issues/42-factory-meldet-ready-for-review.md` · Planung, Umsetzung offen
- `.scratch/delivery-system/issues/43-vom-konto-zur-ersten-factory.md` · Planung, Umsetzung offen
- `.scratch/delivery-system/issues/45-subfactory-ausstatten.md` · Planung, Umsetzung offen
- `.scratch/delivery-system/issues/46-minimap-in-minimap.md` · Planung, Umsetzung offen
- `.scratch/delivery-system/issues/49-dieselben-uebergaben-lokal-und-zwischen-factories.md` · Planung, Umsetzung offen
- `.scratch/setup-onboarding/issues/08-lokaler-arbeitsbereich.md` · Prototyp, Abnahme offen
- `.scratch/release/issues/02-pakete-veroeffentlichen.md` · Anforderung dokumentiert, Veröffentlichung offen

Die Handy-Routinen aus Fork #26 und #41 und die Cloud-Aktionen aus #31, #37 und #39 sind ohne eigenes nummeriertes Umsetzungsticket enthalten. Dauerhafte Verweise auf Cloud-Sessions bleiben gesonderte Arbeit.

## Von Hand prüfen

- Einen Chat im Fenster vorbereiten, neu laden und mit geändertem Text absenden. Am Handy prüfen, ob genau ein Auftrag ankommt.
- Bei unklarem Ende den Kern neu starten. Im zuständigen Fenster erst ablehnen, dann bestätigen. Auf dem Handy darf die Sperre nicht aufgehoben werden.
- Unter Windows und macOS ein Terminal mit Kindprozess starten, sanft beenden und den bestätigten harten Stopp getrennt prüfen.
- Am Handy eine Routine anlegen, den Zugriff entziehen und nach einem Neustart prüfen, ob ein unzulässiger Start ausbleibt.
- Mit freigegebenen Konten Cloud-Auftrag, Status, Änderungen und erneutes Verbinden nach Neuladen prüfen. Nur unkritischen Beispieltext verwenden.

## Offen

- #57 und das darauf aufbauende #61 folgen getrennt. #60 und die vollständige Veröffentlichung von 0.1.0 aus Minimap gehören nicht zu dieser Lieferung.
- Der frühere Lauf [53249304625](https://github.com/Luis85/Minimap-Fork/actions/runs/53249304625) war rot. Zu vergleichen sind macOS beim Beenden (#420 und #422), der Browserfall #316 und die Zeitgrenze der dritten Windows-Gruppe. Die Ursache des Windows-Abbruchs ist offen.
- Vor einem Rückwechsel das Profil sichern. Eine ältere App zeigt unter Umständen einen früheren Text mit anderen Rechten und kennt fehlgeschlagene Teamstarts nicht. Vor erneutem Versand Zielchat, Text und Rechte prüfen. Abweichende Fassungen können nur in `alternatives` liegen. Ungesendete Dokumentübergaben aus Zwischenständen separat sichern. Einzelheiten stehen in `docs/breaking-changes.md`.
- Texte an Cloud-Anbieter können in der Prozessliste sichtbar sein. Die Liste der Cloud-Ziele gehört zum Fenster.
- Die Akte beschreibt die Integration gegen main. Der Fork-Entwurf zeigt weiterhin auf feature/mobile-routinen. Eine Freigabe für das Hauptprojekt steht aus.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- #30, #32, #35, #46 und #48 bündeln Register, Startrechte, Prozessnachweise und die Klärung nach einem Absturz im Session-Dienst (ADR 0066).
- #40 bindet Autopilot und Workflows an die Herkunft des Auftrags. Vor der Verdichtung prüft der Kern die Rechte erneut.
- #26 und #41 verbinden Handy-Routinen, Zeitplanung, Quittungen und Wiederanlauf. Schlägt das Speichern des Starts fehl, bleibt der Auftrag unausgeführt.
- #31, #37 und #39 binden Cloud-Aktionen an ein reserviertes Terminal.
- #54 trennt Fensterentwürfe vom Chat. Erneute Übergaben, verzögertes Lesen und ein Wechsel des Ziels während der Ordnerwahl sind abgesichert. Ein nativer Start ohne `prompt` oder `source` liefert `no-history`.
- #44 und #55 verlegen Wächter, Vorschau, Suche und Index zur Umgebung. Die neuen Dateioperationen der Agenten-API 1.28 brauchen eine laufende App und stehen gekoppelten Geräten nicht zur Verfügung.
- Die Dienste für Erweiterungen und Umgebungen folgen ADR 0072 und 0073. Die Akten und Spezifikationen beschreiben die offenen Übergaben zwischen Factories.
- Der Abgleich mit main übernimmt die Geräteprüfung für geschützte Dateien und die Roadmap. Die Prüfung umfasst auch umbenannte Dateien.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [ ] `npm run check:fast`
- [ ] `node tests/e2e/run.mjs --affected`
- [ ] `npm run quality:change`
- [ ] CI, Electron auf allen Systemen und Testpakete
- [ ] Vollständige Abnahme nach `DEFINITION_OF_DONE.md`

</details>

## Kommentare
