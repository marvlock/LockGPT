# LockGPT Privacy Policy

Last updated: 27 December 2026

LockGPT is a browser extension by Marvlock. It hides your existing ChatGPT and Claude chats while someone else uses your browser.

**LockGPT has no servers, analytics, ads or tracking. Marvlock does not receive any of your data.**

## What LockGPT stores on your device

LockGPT saves the following in your browser's local extension storage:

- **PIN record:** a salted hash of your PIN, the number of recent failed attempts and any waiting period. The PIN itself is not saved.
- **Lock state:** whether a guest session is active, when it started and an identifier for the session.
- **Guest chat list:** for each chat started during a guest session, its ID, a title of up to 60 characters taken from the first message, the site it belongs to, its creation time, the browser tab's ID, and whether it was kept or deleted.

LockGPT does not save full conversations or a list of the pages you visit.

## What LockGPT reads while it runs

LockGPT runs only on `chatgpt.com` and `claude.ai`. On those sites it:

- checks the page address and layout, so it can hide private chats and settings during a guest session;
- reads the first message of a new guest chat to create its title;
- uses your existing signed-in session to delete guest chats, but only when you or your guest choose to delete them.

To delete a ChatGPT chat, LockGPT reads your ChatGPT session token and sends it back to `chatgpt.com` with the request. To delete a Claude chat, it asks `claude.ai` for your workspace IDs. The token and workspace IDs are used only for that request and are not saved.

## Sharing

LockGPT does not sell your data or share it with Marvlock, advertisers or data brokers. The only requests it makes are to ChatGPT and Claude, as described above. Your use of those services is covered by their own privacy policies.

LockGPT uses data only to provide the features described here. Its use of information complies with the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Keeping and removing data

The data above stays on your device until you clear the extension's data or remove LockGPT from your browser. Guest chat records remain in local storage after you review them. Removing LockGPT does not delete chats from your ChatGPT or Claude account.

## Changes

If this policy changes, the updated version will be posted here with a new date.

## Contact

Questions? Email [marvlockhq@gmail.com](mailto:marvlockhq@gmail.com).

LockGPT is not affiliated with OpenAI or Anthropic.
