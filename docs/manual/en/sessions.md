# Session status

Each card shows the session status in words. Use the counts above the cards to filter the overview.

## Needs you

Select this count to see sessions waiting for a decision. Open the card and read the last message before you respond.

## Running

The agent is working. You can open another session or [create a ticket](first.md).

## Ready

The session is ready for another task. Select the active filter again to show all cards.

## Read a draft from an older version

If you switch between versions and edit the same chat in both, Minimap keeps both drafts. The chat shows the draft from the newer version. To read the other draft, follow these steps.

1. Quit Minimap and open `native-drafts.json` in your Minimap profile with a local text editor. It contains private text from multiple chats.
2. Search for a distinctive word from the draft. Check the `environment` field to confirm the project. Each entry under `alternatives` contains the older draft in its `text` field.
3. Copy the text you want and close the file without saving. Open the chat in Minimap and check the access level and the full message before sending.
