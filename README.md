# Project 9 | L'Oréal Product-Aware Routine Builder Chatbot

**Ready for GitHub Pages. No Vercel. No new accounts.**

This project upgrades the Project 8 beauty chatbot into a product-aware routine builder. It uses public, manually curated listings from official CeraVe, Garnier, L'Oréal Paris, La Roche-Posay, and Lancôme product pages. It is an independent educational demo, not an official L'Oréal application.

## What works

- Search 17 products by keyword and filter by category, together.
- Click a card to select or deselect it, with a visual highlight.
- Read details and visit the official product page.
- Remove individual selected products or clear all.
- Save selections and skin preferences in browser `localStorage` so they survive reloads.
- Send **only selected products as JSON** to your existing Cloudflare Worker and get an AI-generated routine.
- Chat with conversation history and selected product context.
- Toggle RTL direction for an extra-credit layout feature.
- Opt in to the OpenAI **live web search** tool from the chat (search results contain source links).
- Responsive layout and a simple printable routine.

## One-time GitHub setup

1. Open <https://github.com/new> and create a public repository called `loreal-project9-routine-builder`. Do not add an empty README.
2. In its Quick setup blue box, click **uploading an existing file**. Drag the **contents** of this unzipped folder—not the ZIP and not the folder containing it—onto the upload area. Click **Commit changes**.
3. Open your new repository's **Settings** tab, then **Pages** in the left sidebar (under **Code and automation**). Choose **Deploy from a branch**, set **main** and **/(root)**, then **Save**.
4. Your expected live link after GitHub Pages publishes is:
   `https://santino022807-boop.github.io/loreal-project9-routine-builder/`

## One-time Cloudflare Worker update (same existing Worker, not a new service)

1. Open <https://dash.cloudflare.com> and navigate to **Workers & Pages** (often under **Compute (Workers)**).
2. Open your already-created Worker named `loreal-beauty-advisor`.
3. Click **Edit code**.
4. On your Mac, open the downloaded Project 9 folder, then `worker`, then `RESOURCE_cloudflare-worker.js`; open it as text and copy **all** of it (Command+A, Command+C).
5. In Cloudflare's code editor, select the previous code (Command+A) and paste this file (Command+V). Click **Deploy** in the editor.
6. **Do not create or replace `OPENAI_API_KEY` or `ALLOWED_ORIGIN`.** Your existing secret and allowed origin remain in the same Worker.
7. Confirm <https://loreal-beauty-advisor.santino022807.workers.dev/> shows `{"status":"ok","keyConfigured":true,"originConfigured":true}`.
8. Verify the old Project 8 chatbot still answers a question at <https://santino022807-boop.github.io/loreal-project8-chatbot/>. The worker includes a backwards-compatible route.

## IMPORTANT: `config.js` is already filled in

It contains your *public* Worker URL, `https://loreal-beauty-advisor.santino022807.workers.dev`. It does not contain your private API key. Do **not** replace it with a fake YOUR-SUBDOMAIN example or paste your API key into it.

## Final submission and testing

Visit your new GitHub Pages site. Select two products, generate a routine, and ask `What are my selected products?` in the chat. Reload to make sure the selections remain. Try the search box, category filter, product details, remove / clear buttons, RTL toggle, and **Search the live web** checkbox. Open the site in a private/incognito tab and test again. Use the live GitHub Pages URL in the Project 9 worksheet, not the GitHub repository URL. Paste your reflection answers into the worksheet and export it as a PDF for submission.

**Caution:** Web search is an optional paid API tool and may require compatible model access. The backend includes it, but this package cannot test charges or real search without your private OpenAI account. If web search fails, turn off the checkbox and test regular AI routines and chat separately.

## Files

- `index.html`, `styles.css`, `app.js` — GitHub Pages front end
- `config.js` — public Cloudflare Worker address
- `data/products.json` — curated product catalog
- `worker/RESOURCE_cloudflare-worker.js` — **replacement code for your existing Worker**
- `tests/worker.test.js` — 10 automated API contract and security tests
- `package.json` — Node testing setup, optional

To run server-side tests in a terminal with Node 20 or later, type `npm test` in the project folder. No build step is required for GitHub Pages.
