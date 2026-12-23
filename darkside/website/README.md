# Darkside website

Source for https://milocomputing.github.io/darkside/

- `art.py <site-dir>` renders the masthead, icons and 88x31 buttons from the
  branding renderer (`application/palemoon/branding/darkside/art/render.py`);
  `art.py <site-dir> extras` adds the background and bar images. The buttons
  use the Silkscreen font (SIL Open Font License).
- `build.py <site-dir>` writes the pages and `news.rss`. Copy `style.css`
  and the screenshots (`shots/`) next to them.
- The built site lives on the `site` branch of this repository.
  `pages.yml` is the workflow in MiloComputing/darkside that publishes that
  branch to GitHub Pages; run it from the Actions tab after updating the
  branch (it also runs every three hours).
