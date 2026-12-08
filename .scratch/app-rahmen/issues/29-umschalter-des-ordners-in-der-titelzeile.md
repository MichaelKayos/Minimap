---
references:
  - .scratch/app-rahmen/prototype/fensterrahmen/index.html
  - .scratch/app-rahmen/specs/fensterrahmen.md
---

# 29: Umschalter des Ordners in der Titelzeile

**What to build:** In der Titelzeile einer Umgebung steht, bündig mit dem Arbeitsbereich, ein Umschalter mit Logo, Ordnername und Git-Branch; er öffnet die zuletzt geöffneten Ordner, „Ordner öffnen …“ und „Startseite“.

**Type:** task

**Blocked by:** 28

**Status:** ready-for-agent

## Was gebaut wird

- Der Knopf zeigt Logo (`BrandLogo`), Ordnername (vorn, kürzt zuletzt) und Git-Branch (kürzt zuerst, im schmalen Fenster weg). Der Tooltip zeigt den Pfad.
- Das Menü (im Stil der App, wie im Klick-Dummy; es ist ein Teil der Oberfläche, kein App-Menü):
  - Überschrift „Zuletzt geöffnet“, die Einträge aus `environments.recent` mit Name und Pfad, Häkchen am aktuellen Ordner.
  - „Ordner öffnen …“ mit Kürzel, „Startseite“.
- Ein anderer Ordner öffnet sich in seinem eigenen Fenster oder holt es nach vorn. **Das fragende Fenster bleibt offen.** Heute schließt `openEnvironment(path, origin)` das fragende Fenster (gedacht für die Startseite); für den Umschalter braucht es einen Weg, der das Umgebungs-Fenster nicht schließt und damit auch nicht `askBeforeClosing` auslöst.
- Den Branch beobachtet ein gemeinsamer Beobachter für Umschalter und Statusleiste, nicht zwei.
- Tastatur: Enter/Leertaste öffnen, Pfeiltasten, Home/End, Enter wählt, Esc schließt und gibt den Fokus an den Knopf zurück. `aria-haspopup`, `aria-expanded`, Rollen `menu`/`menuitemradio`/`menuitem`.

## Nicht in diesem Ticket

- „N braucht dich“ an anderen Ordnern, wie im Dummy. Dafür bräuchte die Oberfläche die wartenden Sessions anderer Fenster (neues Ereignis im Vertrag). Eigenes Ticket, wenn gewünscht.

## Abnahmekriterien

- [ ] Der Umschalter zeigt Logo, Ordnername und Branch; bei langen Namen kürzt erst der Branch, dann der Name; im schmalen Fenster ohne Branch.
- [ ] Das Menü listet die zuletzt geöffneten Ordner mit Häkchen am aktuellen, dazu „Ordner öffnen …“ und „Startseite“.
- [ ] Ein anderer Ordner öffnet sich im eigenen Fenster oder kommt nach vorn; das aktuelle Fenster bleibt offen und fragt nichts (Unit-Test im Hauptprozess, E2E).
- [ ] Bedienbar nur mit der Tastatur; Esc gibt den Fokus an den Knopf zurück (Komponententest).
- [ ] Ein Beobachter für den Branch, Statusleiste und Umschalter zeigen denselben Wert.
- [ ] Texte in `de` und `en`; `npm run check` grün.

## Comments
