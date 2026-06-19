# 📊 TotalFinance Web Hub & Agentic Telegram Assistant

Welcome to the **TotalFinance Web Hub & Telegram Assistant** – a supreme, production-ready, full-stack financial workspace designed to synchronize financial transactions, handle receipts with AI-powered OCR, and offer a real-time responsive dashboard side-by-side with an intelligent Telegram Bot.

---

## 🎨 Application Features

*   **Real-time Dashboard**: Live, auto-syncing financial summary, wallet categorization, cash/bank ledger, and dynamic transaction widgets that poll of data every 3 seconds.
*   **Persistent Auth Lock**: Secure ID authentication allowing users to stay logged in after refreshing the client.
*   **Smart Receipt OCR Reader**: Direct document uploading powered by Gemini to extract vendor logs, products, tax, and line-item breakdowns automatically.
*   **Fully-integrated Bot Simulator**: Built-in visual sandbox representing interactions coming from `@Total_finance_bot`.
*   **Pricing & Ledger Plans**: Fully interactive subscription matrix matching customized tiers and built-in secure checkout widgets.
*   **Expert Developer Integration**: Instant modal with high-fidelity direct access buttons (LinkedIn, WhatsApp, Mail, and Phone calls) to expert developer **Usman Bello**.

---

## 🔑 Environment Secrets Setup

Clone `/.env.example` into a local `/.env` in your production platform:

```env
# Gemini Generative AI Key for OCR extraction and advanced analytics
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# Telegram API Token generated via @BotFather
TELEGRAM_BOT_TOKEN="YOUR_TELEGRAM_BOT_TOKEN"

# Public entry url of your live server
APP_URL="YOUR_LIVE_APP_URL"
```

---

## 🚀 Local Development

1.  **Install dependencies**:
    ```bash
    npm install
    ```
2.  **Start developer server**:
    ```bash
    npm run dev
    ```
    This serves your backend at `http://localhost:3000` with the Vite dev server proxying front-end routes on demand.

3.  **Compile & Build for production**:
    ```bash
    npm run build
    ```
    This compiles the client static assets into `/dist` and bundles the Express server file as a robust CommonJS module to `/dist/server.cjs` via `esbuild`.

4.  **Execute production server**:
    ```bash
    npm run start
    ```

---

## 🌐 Netlify & Production Deployment Guidelines

The codebase is built on a **Full-Stack Architecture (Node.js/Express + Vite)** to ensure that keys (like the `GEMINI_API_KEY`) and webhook event responders remain protected on the server side instead of leaking into clients' browsers.

### Option A: Complete Full-Stack Container (Recommended)
Deploy the entire applet on a container-supporting cloud platform (e.g., **Cloud Run**, **Render**, or **Fly.io**):
1.  Connect your repository.
2.  Set the start command to: `npm run start`.
3.  Bind performance ports to `3000`.
4.  Inject environment secrets defined in `.env.example`.

### Option B: Split Frontend/Backend (For Netlify Clients)
If you specifically want to use **Netlify** to host your static client dashboard:
1.  **Frontend Deploy on Netlify**:
    *   Set **Build command**: `npm run build`.
    *   Set **Publish directory**: `dist`.
    *   Configure redirect rules inside a `_redirects` file in `public` to handle SPA route fallback:
        ```text
        /*    /index.html   200
        ```
2.  **Separate API hosting for server.ts**:
    *   Since a standard Netlify Static site cannot run a persistent Webhook listener or Node server continuously, deploy the Node backend (`server.ts` file or `/dist/server.cjs` bundle) onto an API environment like Render/Cloud Run.
    *   Point any custom frontend requests relative to this server url.
