# Zoho Catalyst guide for Trust Ledger

How Trust Ledger uses Zoho Catalyst, and how to deploy it to a Catalyst project of your own.

Back to the [project README](../README.md) · See also the [Zoho Books guide](zoho-books-guide.md)

## What Catalyst does here

Catalyst is Zoho's cloud platform for custom code. Trust Ledger uses three parts of it:

| Catalyst part | Used for | In this repository |
| --- | --- | --- |
| **Functions** (Advanced I/O) | Two small HTTP services that fetch reports from Zoho Books | [functions/](../functions) |
| **Connections** | Holding the Zoho Books sign-in and refreshing its token | Set up in the console |
| **Slate** | Hosting the two React apps | [bs-app/](../bs-app), [pl-app/](../pl-app) |

```
Browser ──► Slate (React app) ──► Catalyst function ──► Connection ──► Zoho Books
                    ▲                                                      │
                    └──────────── account list (JSON) ◄────────────────────┘
```

Why Catalyst and not a server of our own: the Books sign-in never reaches the browser, there is no server to patch, and everything stays inside the client's Zoho account.

## Functions

Each function is a folder with three files:

| File | Purpose |
| --- | --- |
| `index.js` | The handler. It receives a normal Node.js request and response. |
| `package.json` | Dependencies. Only `zcatalyst-sdk-node` is needed. |
| `catalyst-config.json` | Function type (`advancedio`), runtime (`node18`) and environment variables. |

An Advanced I/O function gets its own address and handles the whole HTTP exchange, including the method, headers and status code. That is what a browser app needs. (A Basic I/O function only takes and returns simple values.)

What `bs-refresh-api` does on each call:

1. Answers the browser's CORS check, allowing only the addresses in `ALLOWED_ORIGINS`.
2. Validates `to_date`.
3. Asks the Connection for request headers that carry a valid token.
4. Calls the Books Balance Sheet report.
5. Flattens Books' tree into a list of accounts and returns it.

Each failure has its own status, so the app can tell the user what to fix:

| Status | Meaning |
| --- | --- |
| 400 | A date is not in `YYYY-MM-DD` form |
| 500 `not_configured` | `BOOKS_ORG_ID` is empty |
| 503 `books_connection_not_ready` | The Connection is missing or not authorised |
| 502 `books_fetch_failed` | Books refused or failed the request |

## Connections

A Connection stores an OAuth sign-in to another service. The function asks for it by name:

```js
const app = catalyst.initialize(req);
const credentials = await app.connections().getConnectionCredentials('zoho_books');
const response = await fetch(url, { headers: credentials.headers });
```

Catalyst returns ready-made headers and renews the token when it expires. The code never sees a password, a client secret or a refresh token.

To create it: Catalyst console, **Connections**, **Create Connection**, choose Zoho OAuth, name it `zoho_books`, add the scope `ZohoBooks.reports.READ`, then authorise it while signed in as a Books user who can see reports.

## Slate

Slate hosts front-end apps and builds them from source. [catalyst.json](../catalyst.json) declares both apps:

```json
"slate": [
  { "name": "balance-sheet", "source": "bs-app" },
  { "name": "income-expenditure", "source": "pl-app" }
]
```

Each app is React with Vite. Its settings come from environment variables that Vite reads at build time:

| Variable | Meaning |
| --- | --- |
| `VITE_REFRESH_BASE` | Address of the Catalyst functions. Empty means demo mode. |
| `VITE_BOOKS_ORG_ID` | Used to build "View transactions" links into Books |
| `VITE_BOOKS_APP_URL` | Books web address for your data centre |
| `VITE_ACCESS_CODE` | Optional passcode screen. A deterrent, not security. |
| `VITE_OTHER_REPORT_URL` | Address of the other report, for the link at the top |

## Deploying step by step

You need a Zoho account with Catalyst and a Zoho Books organisation.

1. **Install the CLI and sign in.**
   ```
   npm install -g zcatalyst-cli
   catalyst login
   ```
2. **Link this folder to a project.** Run `catalyst init` here and choose Functions and Slate. Pick an existing project or create one.
3. **Create the Connection** as described above.
4. **Set the function variables** in each `functions/*/catalyst-config.json`, or in the console under the function's configuration:

   | Variable | Value |
   | --- | --- |
   | `BOOKS_ORG_ID` | Your Books organisation id |
   | `BOOKS_CONNECTION` | `zoho_books` |
   | `BOOKS_API_BASE` | Books API address for your data centre |
   | `ALLOWED_ORIGINS` | The addresses of your two Slate apps, comma separated |

5. **Try the functions locally.** `catalyst serve` runs them on your machine with the project's Connection.
6. **Deploy.** `catalyst deploy` uploads the functions and builds the Slate apps. The CLI prints each address.
7. **Point the apps at the functions.** Put the function address in `VITE_REFRESH_BASE`, deploy again, then add the Slate addresses to `ALLOWED_ORIGINS`.
8. **Test.** Open a report and press **Refresh from Books**.

Catalyst has a development and a production environment. Deploy and test in development first, then promote the project to production from the console.

## Security notes

- The browser never holds a Books token. It can only call the two functions.
- The scope is read-only and limited to reports.
- `ALLOWED_ORIGINS` stops other websites from calling the functions from a browser. It does not stop a direct call, so the function addresses should not be published. For stricter control, turn on Catalyst Authentication and require a signed-in user.
- The organisation id and addresses live in environment settings, not in the code.

## Common problems

| Symptom | Likely cause |
| --- | --- |
| 503 on refresh | The Connection name does not match, or it was never authorised |
| Browser reports a CORS error | The Slate address is missing from `ALLOWED_ORIGINS`, or has a trailing slash |
| 502 with "not authorised" | The Connection was authorised by a user without access to Books reports |
| Report shows unmapped accounts | New accounts in Books that are not in `mapping.js` yet |

## Limits

This public copy has been run in demo mode only: nothing in this repository is deployed to Catalyst. The steps above describe how the original project is deployed. Catalyst's console and CLI change over time, so check Zoho's current documentation for menu names.
