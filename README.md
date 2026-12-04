# Keybr Adventure

Keybr Adventure is a local typing game with short adaptive English rounds, an on-screen QWERTY keyboard, and a story that unlocks as players earn stars.

![Keybr Adventure in the Moonlit Meadow chapter, with a live typing round and the next key highlighted](assets/keybr-adventure.png)

## Run locally

**Docker**

```sh
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). The first build downloads the base image and dependencies. After building, run `docker compose up` to start the same image offline. Use the same browser profile and address to keep your stars and practice history across restarts.

**Start from a terminal with Node.js 26**

```sh
npm ci
npm run build:adventure
npm run start:adventure
```

The startup command works offline after the build. Run the game tests with `npm run test:adventure`.

The original site is available through the [classic development setup](docs/getting_started.md).

## Can I contribute?

Yes!

* **[Give us a ⭐️.](https://github.com/aradzie/keybr.com)** Help this project gain visibility and stand out.
* **[Report a bug.](https://github.com/aradzie/keybr.com/issues)** If something is not working, let us know.
* **[Suggest a feature.](https://github.com/aradzie/keybr.com/issues)** We are open to new ideas.
* **[Translate.](./docs/translations.md)** If you want to see keybr.com in your language.
* **[Getting started.](./docs/getting_started.md)** Launch a local instance of keybr.com, make a pull request.
* **[Add a keyboard.](docs/custom_keyboard.md)** Add a custom keyboard to keybr.com
* **[Add a language.](docs/custom_language.md)** Add a custom language to keybr.com
* **[Join our Discord server](https://discord.gg/gY4RA4enVH).** To discuss things in a less formal way.

## License

Released under the GNU Affero General Public License v3.0.
