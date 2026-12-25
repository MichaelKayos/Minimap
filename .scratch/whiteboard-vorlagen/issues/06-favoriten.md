# 06: Favoriten und Filter

**What to build:** Eine Vorlage direkt per Stern favorisieren und über Suche, Gruppe, Kategorie, Labels und Favoriten wiederfinden.

**Type:** task

**Blocked by:** 02, 05

**Status:** ready-for-agent

Plan: [whiteboard-vorlagen/spec.md](../spec.md), Entscheidungen 5, 6, 10.

Pull Request: [Kachelaktionen, Vorlagen ordnen und Bedienung im Editor](../../whiteboards/specs/bibliothek-und-editor.md)

## Abnahmekriterien

- [ ] Tags erscheinen in einer Textzeile ohne Rahmen. Ein Klick oder Enter setzt und entfernt den Filter. Bei mehr als zwei Labels öffnet die Restanzahl die vollständige Liste.
  - Prüfung: standard · Klick und Enter setzen und lösen den Filter; Restanzahl öffnet alle Labels · manual
- [ ] Der Favoritenstern ist auch ohne Hover erreichbar, nennt seinen Zustand und verändert nur das lokale Profil. Favoriten stehen in der Vorlagenauswahl zuerst.
  - Prüfung: standard · Stern nennt seinen Zustand; Projektdateien unverändert; Favoriten zuerst in der Auswahl · manual
- [ ] Suche, Kategorie, Gruppe, mehrere Labels und Favoriten sind kombinierbar. Aktive Filter sind sichtbar und einzeln oder gemeinsam zurücksetzbar.
  - Prüfung: standard · Alle Filter zusammen wirken gemeinsam; jeder einzeln und alle auf einmal zurückgesetzt · manual
- [ ] Keine Treffer, leere Gruppe und fehlende Vorlagen sind unterscheidbar. Lange Namen und Labels verdecken keine Bedienelemente.
  - Prüfung: standard · Drei verschiedene Texte; lange Namen bei 700 Pixeln neben den Knöpfen · manual
- [ ] Entfernen einer Vorlage hinterlässt keinen Favoriten, den eine spätere Vorlage mit gleichem Namen übernimmt.
  - Prüfung: standard · Gleichnamige neue Vorlage ist kein Favorit · manual
- [ ] Mehrere aktive Labels erfordern alle gewählten Treffer. Die Kacheln zeigen Tags mit # ohne Rahmen oder Füllung im Ruhezustand.
  - Prüfung: standard · Zwei Labels zeigen nur Vorlagen mit beiden; Tags mit # ohne Rahmen · manual

## Comments

[Vorlagenbibliothek](../../whiteboards/prototype/bibliothek/clickdummy.html#templates)

15.12.2026 · Übergabe an den Autopilot. Lokale Favoriten und kombinierbare Filter.
