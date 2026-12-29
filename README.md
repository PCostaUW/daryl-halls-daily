# darryl-halls-daily

Five daily games and one chart, for friends. Plain HTML, CSS and JavaScript with no build step.

## 1. Put it on GitHub Pages

1. Create a public repository named `darryl-halls-daily` and upload everything in this folder to its top level.
2. Open Settings, then Pages. Under "Build and deployment" choose "Deploy from a branch", then `main` and `/ (root)`.
3. The site appears at `https://YOUR-NAME.github.io/darryl-halls-daily/` after a minute or two.

It opens in test mode, where scores stay on one device.

## 2. Connect Firebase

1. Create a project in the Firebase console and add a Web app to it.
2. Create a Firestore database in production mode.
3. In Firestore, open Rules, replace the contents with `firestore.rules`, and publish.
4. Copy `apiKey`, `authDomain`, `projectId` and `appId` from the web app's config into `js/config.js`.

The config is meant to be public. The rules protect the data. Usernames and scores can be added once and never edited or deleted from the site. To remove one, delete it in the Firebase console.

Nobody has a password, so anyone with the link can sign in under any name.

## Scoring

Every game ends as a score from 0 to 1,000, and the five are added together. The formulas are in `js/util.js`.

| Game | Shown on its own chart | Points towards the day |
|---|---|---|
| Five Letters | Number of guesses | 1,000 for one guess, then 1000 − 10x². A miss earns 0 |
| Outlines | Number of guesses, or how far off | The same formula. A miss earns up to 500 for the closest guess |
| Pinpoint | Score out of 1,000 | Five rounds out of 100, counted 1, 1, 2, 3 and 3 times. A round fades with distance: 100 × e^(−(km − 40) / 2800) |
| To Scale | Average error | Five rounds, counted the same way. Half or double the true size earns 50, and four times off earns 0 |
| Krillion | Krillion score | 1000 × √(score ÷ 700) |

## Changing things

- `js/config.js` holds the Firebase details, time zone and first day.
- `js/data/words.js` holds the daily words, in order.
- `js/data/places.js` holds the Pinpoint places in five tiers of difficulty.
- `js/data/things.js` holds the To Scale objects and their sizes.

Changing the length of a list reshuffles future puzzles, so ask everyone to reload afterwards.

## Credits

Country shapes from Natural Earth (public domain) through world-atlas. City positions from GeoNames (CC BY 4.0). Many silhouettes are traced from Noto Emoji (Apache 2.0). Fonts are Unbounded and Figtree (SIL Open Font License). Libraries are d3-geo and topojson-client (ISC) and Firebase (Apache 2.0). Word frequencies from wordfreq.
