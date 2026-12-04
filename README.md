# Women in Wellness Spa — store, booking fee & admin

## Files
| File | Purpose |
|---|---|
| `index.html`, `styles.css`, `script.js` | Your existing site, edited |
| `store.js` | Store, bag and checkout front end |
| `content.js` | Treatments, packages and reviews on the public site (loaded from Supabase) |
| `admin.html`, `admin.js` | Admin dashboard (styles are inside `admin.html`, no separate CSS file) |
| `config.local.js` | Only for testing on Live Server — your Supabase URL + anon key |
| `api/config.js` | Gives the browser the public Supabase URL/key and fees (Vercel) |
| `api/payfast-checkout.js` | Creates the order (prices from DB) and signs the PayFast payment |
| `api/payfast-booking.js` | Creates the booking and signs the R200 payment |
| `api/payfast-itn.js` | PayFast ITN: verifies, checks amount, marks paid, reduces stock |
| `api/submit-review.js` | Receives customer reviews (saved as pending, with spam protection) |
| `supabase/1` to `6` `.sql` | Database set-up, run in numbered order (4, 5 and 6 add services, packages and reviews) |
| `package.json`, `vercel.json` | Needed by Vercel (installs `@supabase/supabase-js`) |

All database objects are prefixed `wiw_` / `wiw-`, so they can't clash with tables from other projects in the same Supabase project.

## Supabase steps
1. Supabase dashboard > your project > **SQL Editor > New query**.
2. Paste the WHOLE of `supabase/1-tables.sql` > Run. Paste `supabase/2-security.sql` > Run. Paste `supabase/3-storage-and-sample-data.sql` > Run. Run them in that order, one at a time, each in a fresh query tab.
   If the editor shows "Potential issues detected", click **Run without RLS**. Part 2 turns RLS on for every table itself. (Do not use "Run and enable RLS": the editor's helper can add a bogus statement and fail.)
3. **Authentication > Users > Add user > Create new user**: the client's email + a strong password (tick auto confirm).
4. New query, run with the same email:
   `insert into wiw_admins (email) values ('client@example.com');`
5. **Project Settings > API**: copy the Project URL, the anon / publishable key and the service_role key.
6. Check **Storage**: two public buckets, `wiw-gallery` and `wiw-products`.

## Vercel steps
Settings → Environment Variables (then **Redeploy**):

| Name | Value |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key (**secret**) |
| `PAYFAST_MERCHANT_ID` | from PayFast |
| `PAYFAST_MERCHANT_KEY` | from PayFast |
| `PAYFAST_PASSPHRASE` | must match the passphrase in PayFast exactly |
| `PAYFAST_SANDBOX` | `true` while testing, `false` when live |
| `SITE_URL` | e.g. `https://your-site.vercel.app` (no trailing slash) |
| `SHIPPING_FEE` | optional, default `80` |
| `BOOKING_FEE` | optional, default `200` |

Keep your `images/` folder in the project.

## Testing on Live Server (optional)
Live Server only serves static files, so `/api/*` doesn't exist there. Open `config.local.js`, paste your Supabase URL and anon key, then:
- `admin.html` → login, products, gallery, orders all work.
- The website's store and gallery load from Supabase.
- Checkout and the R200 booking payment will NOT work locally (they need the API). Test those on Vercel, or run `npm i -g vercel` then `vercel dev` with a `.env.local` holding the variables above.

## Adding services and reviews (update)
Run these in Supabase SQL Editor, each in a new query, in this order:
1. `supabase/4-services-and-reviews-tables.sql`
2. `supabase/5-seed-services.sql`
3. `supabase/6-seed-packages-and-reviews.sql`
(click **Run without RLS** if asked). Then replace the project files on your site and redeploy.
Optional Vercel variable: `REVIEW_SALT` (any random text) used to anonymise visitors for the review spam limit.
