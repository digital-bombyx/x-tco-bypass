# x-tco-bypass

A userscript for X (Twitter) that opens links in posts directly, without the `t.co` redirect.

## Installation

1. Install a userscript manager: [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/).
2. Open [x-tco-bypass.user.js](https://raw.githubusercontent.com/digital-bombyx/x-tco-bypass/main/x-tco-bypass.user.js) and confirm the installation.

Updates are pulled automatically from this repository.

## How it works

- X keeps the full URL inside the link: a hidden `https://`, the visible part, a hidden rest of the URL and a decorative `…`. The script joins these parts and drops the `…`.
- Older X markup stored the full URL in the `title` attribute; it is still used when present.
- Really truncated text (a `…` with no hidden rest of the URL before it) is never used: such a link stays on `t.co`.
- Each link's `href` is replaced with the real URL, so hovering shows where the link actually goes.
- The script handles the click itself and opens the link in a new tab, so X cannot swap the URL. Middle click and Ctrl+click open the tab in the background.

## Credits

The idea comes from the [Bypass t.co on X](https://greasyfork.org/scripts/569049-bypass-t-co-on-x) script on Greasy Fork. This version is adapted to the current X markup.

## License

[MIT](LICENSE)
