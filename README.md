# Keybr Adventure

Keybr Adventure is a local typing game with short adaptive English rounds, an on-screen QWERTY keyboard with finger guidance, and a story that unlocks as players earn stars.

![Keybr Adventure in the Moonlit Meadow chapter, with a live typing round and the next key and finger highlighted](assets/keybr-adventure.png)

## Run locally

**Docker**

```sh
mkdir -p data
KEYBR_UID=$(id -u) KEYBR_GID=$(id -g) docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000), then add a player for each kid. Players share the app and have separate stars, story progress, and adaptive practice history.

Compose mounts the host’s `./data` directory at `/data`. The SQLite database, `./data/adventure.sqlite`, survives container replacement. The user and group settings let the container write to the directory you created. You can save those numeric values in a local `.env` file and omit them from subsequent commands. The first build needs internet access. For offline starts, run the same command without `--build`.

To bring over progress from the earlier browser-only version, open the app at the same address in the original browser, select the intended player, and click **Import browser progress**.

**Play from other devices on your home network**

The default binding is localhost. To open the game to devices on your home network, recreate the container with a LAN binding.

```sh
KEYBR_UID=$(id -u) KEYBR_GID=$(id -g) KEYBR_BIND_IP=0.0.0.0 docker compose up -d --build
```

Open `http://<your-computer-IP>:3000` on the other device. This works with Colima, which publishes ports from a separate VM. Use LAN mode on a trusted network, since anyone who can reach the app can select a player profile.

**Start from a terminal with Node.js 26 and `tar`**

```sh
npm ci
npm run build:adventure
npm run start:adventure
```

The startup command works offline after the build and uses the same `./data` directory. Stop the Docker container first if it is using port 3000. Run the game tests with `npm run test:adventure`.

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

Keybr Adventure is a modified version of [Keybr](https://github.com/aradzie/keybr.com) by Aliaksandr Radzivanovich. Modifications began on 2026-12-04 and include the typing adventure, offline Docker setup, and local player profiles.

The modified work is licensed under the [GNU Affero General Public License, version 3](LICENSE), with no warranty. The **Source code** link in the app provides the source and build files packaged with that build.
