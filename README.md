# Tarif Defterim

A personal cookbook built from short cooking videos (YouTube Shorts, Instagram Reels). Each recipe has a prep station, a step-by-step cook mode with timers, a shopping tab, and a journal (cooked, rating out of 10, notes, photos). Pick several recipes and the shopping list merges every ingredient into one list, grouped by supermarket aisle.

Anyone can use the site without an account; their lists stay in their own browser. The owner signs in with an email code to sync the shopping list and journal across devices through Supabase.

## Layout

| Path | What it is |
|---|---|
| `docs/index.html` | Page shell (GitHub Pages serves `docs/`) |
| `docs/app.js` | The app: views, timers, shopping merge, Supabase sync |
| `docs/data/recipes.js` | Ingredient catalog (`CAT`), aisles and every recipe (`RECIPES`) |
| `docs/config.js` | Supabase URL and anon key (public by design) |
| `docs/fonts/`, `docs/vendor/` | Self-hosted Barlow fonts (OFL) and supabase-js 2.45.4, so visitors load nothing from third-party servers until they sign in |
| `supabase/schema.sql` | Tables, row-level security and the private photo bucket |

## Adding a recipe

1. Add any new ingredient to `CAT` in `docs/data/recipes.js`: Turkish name, English name, aisle, and family (`g` grams, `v` volume in teaspoons, `n` count with a unit, `p` pinch).
2. Add the recipe to `RECIPES`. Amounts are for `base` servings and scale to whatever the reader picks (default 1).
3. Mark each ingredient `s:'v'` when the amount is stated in the video or its caption, `s:'e'` when it is an estimate.
4. In step text, `{ingredientId@partId}` prints the scaled amount.

## Supabase setup (once)

1. Create a project at supabase.com (pick the EU Central / Frankfurt region).
2. SQL editor: run `supabase/schema.sql`.
3. Authentication → URL configuration: set the Site URL to the GitHub Pages address and add it to Redirect URLs.
4. Authentication → Email templates → Magic Link: add `{{ .Token }}` to the body so the email also carries a 6-digit code (handy when the link opens in another browser).
5. Project settings → API: copy the project URL and the anon key into `docs/config.js`.
6. Sign in once on the site, then turn off "Allow new users to sign up" so nobody else can create an account.

## Running locally

```sh
python -m http.server 8000 --directory docs
```

## Credits

Every recipe links to the video it came from and names its creator. Steps are rewritten, and amounts the video does not state are marked as estimates.
