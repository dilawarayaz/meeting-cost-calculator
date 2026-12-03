# Meeting Cost Calculator ⏱️💸

**How much is this meeting really costing?** Watch the real cost of your meeting tick up live — per second, per minute, per person.

👉 **Live demo:** https://meeting-cost-calculator-ivory.vercel.app/

## What it does

- **Live cost ticker** — start the timer and watch the meeting's cost climb in real time, with a progress bar against your planned meeting length (and a warning when you run over).
- **Per-person breakdown** — add up to 50 attendees with individual hourly rates and see exactly what each person costs, so far.
- **Planned-cost preview** — pick a planned length (15 min – 2 h) and instantly see what the meeting *will* cost before it even starts, with an honest verdict ("Reasonable sync" … "Could this have been an email?").
- **Any team, any currency** — 10 currencies (USD, EUR, GBP, PKR, INR, AED, SAR, CAD, AUD, JPY), one-click presets (1:1, small team sync, big standup, all-hands).
- **Copy summary** — one click copies a plain-text cost summary to paste into meeting notes or chat.
- **Remembers your setup** — your last team, currency and planned length are saved in localStorage. Nothing is ever uploaded anywhere.

## Why it exists

A 30-minute meeting with 8 people at $70/hr costs **$280** — every single time. Shorter meetings, fewer people and a clear agenda are the cheapest productivity tools that exist. This calculator makes the invisible cost visible.

## Tech stack

- [Next.js 14](https://nextjs.org/) (App Router) + React 18
- TypeScript
- Tailwind CSS
- Fully client-side — no backend, no API keys, no database

## Run it locally

```bash
npm install
npm run dev
# open http://localhost:3000
```

Production build:

```bash
npm run build
npm start
```

## License

MIT — free to use, share and improve.
