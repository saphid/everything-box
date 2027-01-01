# Everything Box

Ask anything from Raycast's main search on a Mac. Type a question, press Return, and get a short answer.

- **Times, dates, units and maths** are worked out in code on the Mac. They work offline and appear as you type.
- **Everything else** goes to Claude Sonnet 5.6 with web search, with Haiku 5.5 as the backup. You can ask follow-ups.
- **Bigger jobs** can be passed on:

| Key | Action |
|---|---|
| Cmd+T | Continue in [T3 Chat](https://t3.chat) |
| Cmd+Shift+T | Start a T3 Code thread. Needs the [T3 Code extension](https://github.com/saphid/raycast-t3) |
| Cmd+G | Search Google |

Examples: `how long until 5 PM PST`, `9am Tuesday in Melbourne in New York`, `how many days until 14 March 2027`, `72 fahrenheit in celsius`, `who painted the night watch`.

## Install

You need a Mac with [Raycast](https://www.raycast.com), Node.js, and an Anthropic API key. Questions sent to the model use your API credit.

1. Save the server address and your key. Any server that speaks the Anthropic Messages API and supports its web search tool should work.

   ```sh
   mkdir -p ~/.config/everything-box
   echo https://api.anthropic.com > ~/.config/everything-box/endpoint
   (umask 077; pbpaste > ~/.config/everything-box/key)   # with the key on the clipboard
   ```

2. In `raycast/`, run `npm ci`, then `npm run dev`. Stop it after a few seconds. Raycast only registers a new local extension this way.
3. Run `./install-local.sh`. Run it again after each change.
4. In Raycast Settings > Launcher > Fallback Commands, put Ask Anything first. Return in the main search now asks it.

The model, server address and key file can also be changed in the extension's settings.

## Known limits

- Tab in Raycast still opens Raycast's own Quick AI.
- Passing on a follow-up sends only that question, without the earlier ones.
- There is no phone version.

## Development

In `raycast/`:

- `npm test` checks the answers worked out on the Mac.
- `npm run typecheck` checks the types.
- `npx tsx test/live.mts` asks the real model server and uses API credit.

[`research/`](research/README.md) has the speed and accuracy tests behind the choice of models.

## Licence

[MIT](LICENSE)
