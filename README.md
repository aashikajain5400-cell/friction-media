# 🛡️ Friction Media

<div align="center">
  <img src="./extension/icons/icon128.png" alt="Friction Media Logo" width="128" />
  <p><strong>Add a friction to your social media.</strong></p>
</div>

**Friction Media** is a brutal, unapologetic Chrome Extension designed to break the doom-scrolling loop. Instead of gently nudging you or relying on willpower, Friction Media actively fights back against the algorithm by introducing extreme sensory friction, layout inversions, and hard account bans. 

---

## ✨ Features

- ⏳ **Strict Daily Limits**: A hard-coded **45-minute** daily limit across all tracked social media platforms.
- ⚡ **Daily Enhancers**: Need a little more time? Use a Daily Enhancer to add **5m, 10m, or 30m** to your session.
- 🚫 **The 3-Day Penalty**: Actions have consequences. If you rely on an Enhancer for **3 consecutive days**, the extension will bypass the punishment phase on the 4th day and instantly slap you with a **72-hour hard ban**.
- 🌀 **Extreme Friction Mechanics**: When your time is up, the extension doesn't just block the page. It makes the page unbearable to use via:
  - **Inverted Scrolling**: Up is down. Down is up.
  - **Color Inversion & Blurring**: Intense, eye-straining filters that kick in when you try to scroll.
  - **Random Teleportation**: Randomly jumps your scroll position by 800 pixels to break your reading flow.
  - **Media Halts**: Auto-pauses all video and audio playback.
- 🛡️ **Shadow DOM Architecture**: All UI elements (timers, warning pills, ban screens) are rendered inside a closed Shadow DOM, making them completely immune to the host website's CSS and preventing clever workarounds.

## 📦 Installation (Developer Mode)

Friction Media is built using **Manifest V3 (MV3)** and bundled with `esbuild`.

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Ayush1289Kumar/Friction-Media.git
   cd Friction-Media/extension
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Build the extension:**
   ```bash
   npm run build
   # Or run `npm run watch` for hot-reloading during development
   ```

4. **Load into Chrome:**
   - Open Google Chrome and navigate to `chrome://extensions/`.
   - Enable **Developer mode** in the top right corner.
   - Click **Load unpacked**.
   - Select the `Friction-Media/extension/dist` folder.

## 🏗️ Architecture & Codebase

The extension operates on a robust Service Worker and Content Script architecture to bypass MV3 limitations:

- **`background.js` (The Engine)**: Maintains the core state machine (`FREE`, `PUNISHED`, `BANNED`). Uses a highly optimized tick-engine to calculate active time across tabs and enforces the daily limits and 3-day penalty logic.
- **`content.js` (The Enforcer)**: Injected into supported social media sites. Communicates with the background worker via heartbeat intervals (to keep the Service Worker alive). Handles the rendering of the Shadow DOM and applies the physical friction (CSS filters, scroll highjacking).
- **`popup.js` & `popup.html` (The Interface)**: A sleek, glassmorphic UI where users can view their remaining time, track their daily usage, and trigger Daily Enhancers.
- **`esbuild.config.js`**: Custom build pipeline that bundles the code into CSP-compliant IIFE (Immediately Invoked Function Expression) scripts inside the `/dist` directory.

## 🌐 Supported Platforms

Friction Media actively monitors and applies friction to the following platforms:
`Twitter/X`, `Instagram`, `YouTube`, `Facebook`, `Reddit`, `TikTok`, `LinkedIn`, `Pinterest`, `Snapchat`, `Tumblr`, `Twitch`, and `Threads`.

---

*Made to give you your time back.*
