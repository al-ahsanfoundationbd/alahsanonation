# Al Ahsan Nation

Website of Al Ahsan Foundation Bangladesh: donation campaigns (bKash / Nagad / Rocket with TrxID), an admin panel for site content, and the **Al Ahsan Namaz Portal** under `/namaz`.

* Stack: React + Vite + Tailwind/daisyUI, Supabase (Postgres, Auth, Edge Functions, Cron), Vercel.
* Namaz Portal setup, database, environment, deployment and test report: [`docs/NAMAZ_PORTAL.md`](docs/NAMAZ_PORTAL.md).

## Development

```bash
npm install
cp .env.example .env   # fill in your own values; never commit secrets
npm run dev
npm run test           # unit tests
npm run build
```
