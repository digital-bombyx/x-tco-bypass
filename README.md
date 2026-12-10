# x-tco-bypass

A userscript for X (Twitter) that opens links in posts directly, without the `t.co` redirect.

## Installation

1. Install a userscript manager: [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/).
2. Open [x-tco-bypass.user.js](https://raw.githubusercontent.com/digital-bombyx/x-tco-bypass/main/x-tco-bypass.user.js) and confirm the installation.

Updates are pulled automatically from this repository.

## How it works

- The full link URL is taken from the `title` attribute that X sets on links in posts.
- If there is no `title`, the URL is taken from the link text. Truncated text (ending with `…`) is never used: such a link stays on `t.co`.
- Each link's `href` is replaced with the real URL, so hovering shows where the link actually goes.
- The script handles the click itself and opens the link in a new tab, so X cannot swap the URL. Middle click and Ctrl+click open the tab in the background.

## Credits

The idea comes from the [Bypass t.co on X](https://greasyfork.org/scripts/569049-bypass-t-co-on-x) script on Greasy Fork. This version is adapted to the current X markup, where the full link URL is stored in `title`.

## License

[MIT](LICENSE)
