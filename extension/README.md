# 🛡️ Doom Scrolling Detox — Chrome Extension

A personal Chrome extension that tracks time on social media, applies friction (grayscale + inverted scroll) after 30 minutes, and escalates to a 3-day ban if you burn through your 3 monthly "Enhancers".

## 📐 Architecture

```
extension/
├── manifest.json                 # Chrome Extension Manifest V3
├── esbuild.config.js             # Build script (bundles with Supabase SDK)
├── package.json                  # Dependencies (Supabase SDK + esbuild)
├── supabase-schema.sql           # PostgreSQL schema + pg_cron jobs
├── src/
│   ├── shared/
│   │   └── supabaseClient.js     # Shared Supabase client initialization
│   ├── background/
│   │   └── background.js         # Service worker (heartbeat, state machine, sync)
│   ├── content/
│   │   └── content.js            # Content script (overlays, grayscale, scroll inversion)
│   └── popup/
│       ├── popup.html            # Popup UI (dark themed dashboard)
│       └── popup.js              # Popup logic (auth, state display)
└── dist/                         # Built output (load this as unpacked extension)
```

## 🚀 Quick Start

### 1. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com)
2. Go to **SQL Editor** and run `supabase-schema.sql`
3. Enable **pg_cron** under Database → Extensions
4. (Optional) Enable **Google OAuth** under Authentication → Providers

### 2. Configure Credentials

Edit `src/shared/supabaseClient.js`:

```js
const SUPABASE_URL = 'https://your-project.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIs...';
```

### 3. Build

```bash
cd extension
npm install
npm run build
```

### 4. Load in Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `extension/dist` folder

### 5. Use It

Click the extension icon → Sign up → Browse social media → Watch the magic happen! ✨

## ⚙️ Core Logic

| Feature | Details |
|---------|---------|
| Daily Limit | 1800 seconds (30 minutes) |
| Punishment 1 | Grayscale filter + inverted scroll direction |
| Punishment 2 | Enhancer prompt (10min, 30min, or 1hr extension) |
| Punishment 3 | 3-day ban when enhancers exhausted + bypass detected |
| Enhancers | 3 per month, reset on 1st via pg_cron |
| Sync | Supabase Realtime for cross-browser state |
| Gap Detection | 15s heartbeat gap in PUNISHED state = bypass attempt |
| Cache | chrome.storage.local for offline/fast access |

## 🌐 Tracked Sites

- Twitter / X (`twitter.com`, `x.com`)
- Instagram (`instagram.com`)
- YouTube (`youtube.com`)
- Facebook (`facebook.com`)
- Reddit (`reddit.com`)

## 📝 Notes

- **Icons**: You'll need to create `icons/icon16.png`, `icons/icon48.png`, and `icons/icon128.png` in the extension root before building. Simple colored shield icons work well.
- **Google OAuth**: Requires configuring the redirect URL in both Supabase and Google Cloud Console. The extension uses `chrome.identity.getRedirectURL()` for the OAuth callback.
- **pg_cron**: Must be manually enabled in your Supabase project's Extensions settings before the SQL schema will work fully.
