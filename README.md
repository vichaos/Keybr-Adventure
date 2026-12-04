# Keybr Adventure

Keybr Adventure is a local typing game with short adaptive English rounds, an on-screen QWERTY keyboard with finger guidance, and a 24-chapter story that opens as players earn stars. Beginners start with A, S, and D. Eight of the last ten rounds with at least 90% first-try accuracy and 8 WPM unlock the next letter. Every finished round earns a story star. Later rounds introduce short sentences as more letters become available. Each unlocked chapter earns one cartoon friend that players can place or move in their own garden. Use the sound button to turn key clicks on or off.

![Keybr Adventure at Silver waterfall with a completed two-line typing round, the on-screen keyboard, and nine friends in the garden](assets/keybr-adventure.png)

Finish a chapter to earn an egg. Open eggs for 24 different Italian Brainrot characters, then fuse the complete set to reveal Maestro di Tutti. Existing players can open eggs for chapters they have already completed. Images are stored locally. See [image sources and rights notes](adventure/brainrot-catalog.json). The [banana animation](https://reactiongifs.com/r/banana.gif) plays at the finale. Its redistribution rights are unverified.

## Run locally

**Docker**

```sh
mkdir -p data
KEYBR_UID=$(id -u) KEYBR_GID=$(id -g) docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000), then add a player and choose a 4–6 digit PIN for each kid. Players share the app and have separate stars, story progress, and adaptive practice history.

Compose mounts the host’s `./data` directory at `/data`. The SQLite database, `./data/adventure.sqlite`, survives container replacement. The user and group settings let the container write to the directory you created. You can save those numeric values in a local `.env` file and omit them from subsequent commands. The first build needs internet access. For offline starts, run the same command without `--build`.

To bring over progress from the earlier browser-only version, open the app at the same address in the original browser, select the intended player, and click **Import browser progress**.

## Admin

Set the admin password from the computer that runs the app. Enter a password of at least 12 characters when prompted. The terminal hides what you type.

```sh
docker compose exec adventure node adventure/admin-password.mjs
```

For a direct Node.js launch, run `node adventure/admin-password.mjs` from the project directory instead.

Open [Admin](http://localhost:3000/admin) and sign in to see each player’s stars and latest unlocked letter. Use **Refresh progress** to get the latest results. Select a player to set or replace their PIN. Players created before PIN protection need a PIN before they can play again. Setting a PIN keeps their progress. **Reset progress** clears stars, typing history, unlocked letters, garden placements, and the Brainrot collection for the selected player and keeps their PIN. Choose an admin password you do not use elsewhere. The default LAN URL uses HTTP, so use it on a trusted home network.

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
