# Hauptchat am Rechner und seine Abzweigungen

Clickdummy zu [38](../../issues/38-hauptchat-und-abzweigung-verbinden.md) und [43](../../issues/43-hauptchat-am-rechner.md).

`npm run clickdummy -- remote-control/hauptchat`, als Datei `npm run clickdummy:build -- remote-control/hauptchat` (`dist/clickdummy.html`).

| Hash | Was |
|---|---|
| `#rechner` | „Chat“ fest über den Sessions, daneben das Gespräch |
| `#rechner-liste`, `#handy-liste` | was aus dem Hauptchat entstand |
| `#rechner-session`, `#handy-session` | abgezweigte Session, „aus Chat“ führt zurück |
| `#rechner-neu` | noch kein Hauptchat: nur das Eingabefeld |
| `#handy` | Hauptchat am Handy, die Zahl rechts im Kopf |
| `&verlauf` | Variante B: Abzweigungen als Zeilen im Verlauf statt im Kopf |
| `&keine`, `&last` | ohne Abzweigungen, mit 17 |

Echt sind Nachrichten, Eingabefeld, Reiter und Kopf der Handyseite, die Kopfzeile „Sessions“, Statuswörter und Stile. Entwurf: `Abzweigungen.vue`, die Zeile „Chat“, die Knöpfe im Kopf. Nachgebaut: der Chat am Rechner (in der App `NativeChat.vue`) und der Session-Baum; Texte nur auf Deutsch.
