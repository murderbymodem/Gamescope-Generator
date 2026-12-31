# Gamescope launch options generator

A web page that builds [gamescope](https://github.com/ValveSoftware/gamescope) commands for Steam launch options or a terminal.

- Covers every gamescope command-line option, checked against version 3.17.4
- Has switches for common companions such as MangoHud, OBS capture, GameMode and vkBasalt, and puts each one where it works
- Previews how the picture will be scaled, stretched or letterboxed
- Points out values gamescope would reject and options that would do nothing
- Loads an existing command so you can change it, including options from old guides that gamescope has since removed
- Makes links that carry a whole setup

It is plain HTML, CSS and JavaScript with no build step or dependencies. Settings stay in your browser.

## Publishing

In the repository's **Settings → Pages**, set **Source** to **GitHub Actions**. Each push to `main` then runs the tests and publishes `site/`.

## Development

```sh
npm start   # serve site/ at http://localhost:8000 (needs Python 3)
npm test    # needs Node.js 22 or later
```

To add or change an option, edit the table in `site/js/options.js`. The form, command, import and share links all read from it. Popular additions are listed at the end of the same file.
