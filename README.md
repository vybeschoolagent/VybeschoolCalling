# Vybeschool — AI Voice Desk (client dashboard)

A Vybeschool-branded, **view-only** dashboard for clients. It shows their AI agents and everything the agents do: calls, leads, outcomes, transcripts, campaigns, incoming calls, numbers and balance.

Agents are built and changed by the account manager in the voice platform's admin. Whatever is set up there (agents, numbers, campaigns) appears here automatically. Clients can't change anything; they use **Request an agent** to ask for a new agent or a change.

## Run locally

```powershell
node server.js
```

Then open http://localhost:5173. Needs Node 18 or newer and has no npm dependencies.

## Configuration (`.env`, never committed)

Copy `.env.example` to `.env` and fill it in. The important settings:

| Setting | What it does |
|---|---|
| `OUTPERO_API_KEY` | The client's API key. **Use a read-only key** (Developers → API keys → Read only). |
| `DASHBOARD_USERS` | Client sign-ins (view only): `email:hash`, separated by commas. |
| `ADMIN_USERS` | Your sign-in: also sees the Connection page, client requests and the Sample switch. |
| `SESSION_SECRET` | Long random string that keeps people signed in (7 days). |
| `BRAND_NAME`, `BRAND_TAGLINE`, `BRAND_LOGO`, `BRAND_COLOR`, `POWERED_BY` | Per-client branding; see below. |
| `CLIENT_MODE=true` | Only matters without sign-in: hides the Sample switch and the Connection page from everyone. |
| `REFRESH_SECONDS` | How often the server refreshes its shared copy (default 30). |
| `PRICE_*_PER_MIN`, `MANAGER_*` | Shown to the client on Balance, Request an agent and Settings. |
| `AGENT_REQUEST_WEBHOOK` | Where "Request an agent" submissions go (n8n, Make, Zapier, Slack…). Without it they're saved to `data/agent-requests.jsonl`. |
| `WEBHOOK_SECRET` | Optional instant updates; see below. |

## Sign-in

Without users the dashboard is open to anyone with the link. The server prints a warning when that's the case.

1. Run `node scripts/hash-password.js client@acme.com`. It asks for a password and prints a line like `client@acme.com:scrypt$…`. If you leave the password empty, it makes one up for you.
2. Put that line in `DASHBOARD_USERS` for clients, or `ADMIN_USERS` for you. Separate several users with commas.
3. Set `SESSION_SECRET` to the random value the script prints, then restart.

Sign-ins last 7 days. After 10 wrong passwords, that address is blocked for 15 minutes. To sign someone out everywhere, remove them or change their password.

## Branding per client

| Setting | Example | Shows |
|---|---|---|
| `BRAND_NAME` | `Acme Academy` | Top of the menu, the sign-in page and the browser tab |
| `BRAND_TAGLINE` | `Admissions desk` | Under the name |
| `BRAND_LOGO` | `/brand/acme.png` or an `https://` link | Menu, sign-in page and tab icon. Put files in `public/brand/`. |
| `BRAND_COLOR` | `#f97316` | Buttons and highlights |
| `POWERED_BY` | `Vybeschool` | "Powered by Vybeschool" under the menu and on the sign-in page |

The account name (in the menu and "Good evening, …") comes from the client's account in the voice platform. Name the account after the client when you create it.

## New client checklist

1. Create the client in the partner dashboard using an email you control, such as `acme@vybeschool.com`. Add credits.
2. Sign in to that account: Developers → API keys → **Read only**.
3. Build and publish their agents. Optionally add `agents/<name>.md` scripts.
4. Create a Vercel project from this repository with their settings: the key, branding, users, `SESSION_SECRET` and `AGENT_REQUEST_WEBHOOK`. Add a domain such as `acme.vybeschool.com`.
5. Add the webhook endpoint in their account (see below).
6. Send the client the link and their password, privately.

## How data is loaded

- The API key stays on the server. The voice API also refuses requests made directly from browsers.
- The server keeps **one shared copy** of the account and refreshes it at most every `REFRESH_SECONDS`, however many people have the dashboard open:
  - **Every refresh:** new leads (only since the last refresh), calls, incoming calls and balance.
  - **Every 2 minutes:** agents, numbers, campaigns and the do-not-call list.
- A refresh costs about 5–9 requests, well under the API limit of 120 reads per minute per key.
- Transcripts and recordings are loaded only when someone opens a conversation.
- Nothing in the dashboard can place calls, change campaigns or edit settings.

## Client requests

"Request an agent" submissions appear on the admin **Connection** page and are also saved in `data/agent-requests.jsonl`. To get them on your phone or email, set `AGENT_REQUEST_WEBHOOK` to an n8n, Make or Zapier webhook. On Vercel this webhook is the only way to receive them, because files can't be saved there.

## Agent pages and call scripts

Each agent has its own page with Overview, Call script, What it collects, and Results tabs. The voice API doesn't share scripts, so the Call script tab shows a file you write in `agents/`, for example `agents/kavya.md`. See [agents/README.md](agents/README.md) for the format.

## Instant updates with webhooks (optional)

This needs a public `https` address, for example after deploying to Vercel.

1. In the voice platform, go to Developers → Webhooks → **Add endpoint**:
   - URL: `https://<your-domain>/api/webhooks/voice`
   - Events: **All events**
   - **Include call transcripts:** on
2. Copy the signing secret (`whsec_…`) into `WEBHOOK_SECRET` and restart.
3. Click **Send a test event**. It should appear on the Connection page.

Every request is checked against its signature and timestamp, and repeated events are ignored. Each event triggers an immediate refresh, which is pushed to open dashboards.

## Files

- `server.js`: local server
- `lib/auth.js`: sign-in (signed cookies, no database)
- `scripts/hash-password.js`: makes password hashes for sign-in
- `lib/handler.js`: all server logic (shared copy, read-only API access, webhooks, agent requests)
- `agents/`: optional call scripts shown to clients
- `public/`: the dashboard
  - `app.js`: pages
  - `sample.js`: sample walkthrough data in the same shape as the API
  - `app.css`, `index.html`, `login.html`
