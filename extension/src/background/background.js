/**
 * ============================================================
 * background.js — Doom Scrolling Detox Service Worker
 * ============================================================
 * 100% LOCAL ARCHITECTURE
 * - No logins, no database, works instantly.
 * - Delta-based time tracking for 100% accuracy.
 * ============================================================
 */

// ──────────────────────────────────────────────
// CONSTANTS
// ──────────────────────────────────────────────
const DAILY_LIMIT_SECONDS = 2700;        // 45 minutes
const HEARTBEAT_INTERVAL_MS = 1000;      // 1 second tick for smooth UI updates
const GAP_THRESHOLD_MS = 15000;          // 15s gap = suspicious
const BAN_DURATION_MS = 3 * 24 * 60 * 60 * 1000; // 3 days in ms
const ENHANCER_OPTIONS = {
  '5min': 300,
  '10min': 600,
  '30min': 1800
};
const MAX_ENHANCERS = 3;

// Tracked social media domains
const TRACKED_DOMAINS = [
  'twitter.com', 'x.com', 'instagram.com', 'youtube.com', 'facebook.com', 
  'reddit.com', 'tiktok.com', 'linkedin.com', 'pinterest.com', 
  'snapchat.com', 'tumblr.com', 'twitch.tv', 'threads.net'
];

// ──────────────────────────────────────────────
// STATE (in-memory, synced to chrome.storage.local)
// ──────────────────────────────────────────────
let state = {
  daily_seconds: 0,
  enhancers_remaining: MAX_ENHANCERS,
  is_blocked: false,
  blocked_until: null,
  last_active_timestamp: null,
  extension_seconds: 0,
  state_machine: 'FREE',
  today: new Date().toISOString().slice(0, 10),
  last_month: new Date().getMonth(),
  enhancer_streak: 0,
  last_enhancer_date: null
};

let heartbeatTimer = null;
let lastTickTime = null;

// ──────────────────────────────────────────────
// INITIALIZATION
// ──────────────────────────────────────────────
async function initialize() {
  console.log('[DSD] 🚀 Background service worker starting (Local Only)...');

  // Restore state from chrome.storage.local
  const cached = await chrome.storage.local.get('dsd_state');
  if (cached.dsd_state) {
    state = { ...state, ...cached.dsd_state };
    console.log('[DSD] Restored cached state:', state);
  }

  checkDayRollover();
  checkMonthRollover();
  checkBanExpiry();

  // Set up alarm for periodic state saving and rollovers
  chrome.alarms.create('save-state', { periodInMinutes: 0.5 });
  chrome.alarms.create('day-check', { periodInMinutes: 5 });

  // MV3 fix: re-start heartbeat and inject content scripts if user is already on a tracked tab
  try {
    const tabs = await chrome.tabs.query({});
    let activeTracked = false;
    for (const tab of tabs) {
      if (isTrackedUrl(tab.url)) {
        if (tab.active) activeTracked = true;
        // Auto-inject content script to prevent orphaned scripts after extension reload
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['content.js']
          });
        } catch (e) {}
      }
    }
    if (activeTracked) {
      startHeartbeat();
    }
  } catch (_) {}
}

// ──────────────────────────────────────────────
// ROLLOVER LOGIC
// ──────────────────────────────────────────────
function checkDayRollover() {
  const today = new Date().toISOString().slice(0, 10);
  if (state.today !== today) {
    console.log('[DSD] 📅 New day detected, resetting daily counters');
    state.daily_seconds = 0;
    state.extension_seconds = 0;
    state.today = today;

    if (state.state_machine === 'PUNISHED' && !state.is_blocked) {
      state.state_machine = 'FREE';
    }
    saveState();
  }
}

function checkMonthRollover() {
  const currentMonth = new Date().getMonth();
  if (state.last_month !== currentMonth) {
    console.log('[DSD] 📅 New month detected, resetting enhancers!');
    state.enhancers_remaining = MAX_ENHANCERS;
    state.last_month = currentMonth;
    saveState();
  }
}

function checkBanExpiry() {
  if (state.is_blocked && state.blocked_until) {
    const banEnd = new Date(state.blocked_until).getTime();
    if (Date.now() >= banEnd) {
      console.log('[DSD] 🔓 Ban expired! Unblocking user.');
      state.is_blocked = false;
      state.blocked_until = null;
      state.state_machine = 'FREE';
      saveState();
    }
  }
}

function imposeBan(isThreeDay = false) {
  console.log('[DSD] 🚫 IMPOSING BAN' + (isThreeDay ? ' FOR 3 DAYS' : ' UNTIL MIDNIGHT'));
  
  let banUntil;
  if (isThreeDay) {
    banUntil = new Date(Date.now() + BAN_DURATION_MS);
    state.enhancer_streak = 0; // Reset streak after ban
  } else {
    const now = new Date();
    banUntil = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
  }
  
  state.is_blocked = true;
  state.blocked_until = banUntil.toISOString();
  state.state_machine = 'BANNED';
  saveState();
  broadcastToContentScripts({ type: 'STATE_UPDATE', state: getPublicState() });
}

// ──────────────────────────────────────────────
// TIME TRACKING ENGINE (DELTA-BASED)
// ──────────────────────────────────────────────
function startHeartbeat() {
  if (heartbeatTimer) return;

  console.log('[DSD] 💓 Starting heartbeat');
  lastTickTime = Date.now();
  heartbeatTimer = setInterval(tick, HEARTBEAT_INTERVAL_MS);
}

function stopHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
    lastTickTime = null;
    console.log('[DSD] 💤 Heartbeat stopped');
  }
}

function tick() {
  checkDayRollover();
  checkMonthRollover();
  checkBanExpiry();

  if (state.is_blocked) {
    broadcastToContentScripts({ type: 'STATE_UPDATE', state: getPublicState() });
    return;
  }

  const now = Date.now();
  const nowISO = new Date(now).toISOString();

  // ── Gap detection ──
  if (state.last_active_timestamp) {
    const lastActive = new Date(state.last_active_timestamp).getTime();
    const gap = now - lastActive;

    if (gap > GAP_THRESHOLD_MS && state.state_machine === 'PUNISHED') {
      console.log(`[DSD] ⚠️ Gap detected: ${gap}ms — possible bypass attempt`);
      handleBypassAttempt();
      return;
    }
  }

  // ── Delta Time Increment ──
  // Calculate exactly how many milliseconds passed since last tick
  const deltaMs = now - (lastTickTime || now);
  state.daily_seconds += (deltaMs / 1000);
  
  lastTickTime = now;
  state.last_active_timestamp = nowISO;

  // ── Check daily limit ──
  const totalAllowed = DAILY_LIMIT_SECONDS + state.extension_seconds;
  if (state.daily_seconds >= totalAllowed && state.state_machine === 'FREE') {
    if (state.enhancer_streak >= 3) {
      console.log('[DSD] ⏰ Daily limit reached! User has 3-day enhancer streak. Imposing 3-day ban.');
      imposeBan(true);
      return;
    } else {
      console.log('[DSD] ⏰ Daily limit reached! Activating punishment.');
      state.state_machine = 'PUNISHED';
      broadcastToContentScripts({ type: 'STATE_UPDATE', state: getPublicState() });
    }
  }

  saveState();
  broadcastToContentScripts({ type: 'STATE_UPDATE', state: getPublicState() });
}

// ──────────────────────────────────────────────
// BYPASS & ENHANCERS
// ──────────────────────────────────────────────
function handleBypassAttempt() {
  if (state.enhancers_remaining > 0) {
    console.log(`[DSD] 🎰 Bypass detected. Enhancers left: ${state.enhancers_remaining}. Prompting (via PUNISHED state)...`);
    state.state_machine = 'PUNISHED';
    broadcastToContentScripts({ type: 'STATE_UPDATE', state: getPublicState() });
  } else {
    console.log('[DSD] 💀 No enhancers left. Imposing ban until midnight.');
    imposeBan();
  }
}

function useEnhancer(duration) {
  if (state.enhancers_remaining <= 0) {
    imposeBan();
    return;
  }

  const extraSeconds = ENHANCER_OPTIONS[duration];
  if (!extraSeconds) return;

  // Streak logic
  const todayStr = state.today;
  if (state.last_enhancer_date !== todayStr) {
    if (state.last_enhancer_date) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().slice(0, 10);
      
      if (state.last_enhancer_date === yesterdayStr) {
        state.enhancer_streak += 1;
      } else {
        state.enhancer_streak = 1;
      }
    } else {
      state.enhancer_streak = 1;
    }
    state.last_enhancer_date = todayStr;
  }

  state.enhancers_remaining -= 1;
  state.extension_seconds += extraSeconds;
  state.state_machine = 'FREE';
  state.last_active_timestamp = new Date().toISOString();

  saveState();
  broadcastToContentScripts({ type: 'STATE_UPDATE', state: getPublicState() });
}

// ──────────────────────────────────────────────
// STATE PERSISTENCE
// ──────────────────────────────────────────────
async function saveState() {
  await chrome.storage.local.set({ dsd_state: state });
}

function getPublicState() {
  const totalAllowed = DAILY_LIMIT_SECONDS + state.extension_seconds;
  return {
    daily_seconds: state.daily_seconds,
    daily_limit: DAILY_LIMIT_SECONDS,
    total_allowed: totalAllowed,
    remaining_seconds: Math.max(0, totalAllowed - state.daily_seconds),
    enhancers_remaining: state.enhancers_remaining,
    max_enhancers: MAX_ENHANCERS,
    is_blocked: state.is_blocked,
    blocked_until: state.blocked_until,
    state_machine: state.state_machine,
    extension_seconds: state.extension_seconds,
    today: state.today,
  };
}

// ──────────────────────────────────────────────
// TAB TRACKING
// ──────────────────────────────────────────────
function isTrackedUrl(url) {
  if (!url) return false;
  try {
    const hostname = new URL(url).hostname.replace('www.', '');
    return TRACKED_DOMAINS.some(domain => hostname === domain || hostname.endsWith('.' + domain));
  } catch {
    return false;
  }
}

chrome.tabs.onActivated.addListener(async (activeInfo) => {
  try {
    const tab = await chrome.tabs.get(activeInfo.tabId);
    if (isTrackedUrl(tab.url)) {
      startHeartbeat();
    } else {
      stopHeartbeat();
    }
  } catch (err) {
    stopHeartbeat();
  }
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === 'complete') {
    if (tab.active && isTrackedUrl(tab.url)) {
      startHeartbeat();
    } else if (tab.active) {
      stopHeartbeat();
    }
  }
});

chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    stopHeartbeat();
  } else {
    chrome.tabs.query({ active: true, windowId }, (tabs) => {
      if (tabs[0] && isTrackedUrl(tabs[0].url)) {
        startHeartbeat();
      } else {
        stopHeartbeat();
      }
    });
  }
});

// ──────────────────────────────────────────────
// MESSAGE HANDLING
// ──────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'GET_STATE':
      sendResponse({ state: getPublicState() });
      break;

    case 'RESET_STATE':
      // Clear memory state
      state = {
        daily_seconds: 0,
        extension_seconds: 0,
        enhancers_remaining: MAX_ENHANCERS,
        last_active_timestamp: null,
        today: new Date().toLocaleDateString(),
        last_month: new Date().getMonth(),
        is_blocked: false,
        blocked_until: null,
        state_machine: 'FREE',
        enhancer_streak: 0,
        last_enhancer_date: null
      };
      // Clear storage
      chrome.storage.local.clear(() => {
        saveState();
        broadcastToContentScripts({ type: 'STATE_UPDATE', state: getPublicState() });
        sendResponse({ state: getPublicState() });
      });
      return true; // Keep channel open for async response

    case 'USE_ENHANCER':
      useEnhancer(message.duration);
      sendResponse({ state: getPublicState() });
      break;

    case 'CONTENT_ACTIVE':
      startHeartbeat();
      sendResponse({ state: getPublicState() });
      break;

    case 'CONTENT_INACTIVE':
      stopHeartbeat();
      sendResponse({ ok: true });
      break;

    case 'HEARTBEAT_PING':
      if (!heartbeatTimer) startHeartbeat();
      sendResponse({ state: getPublicState() });
      break;
      
    case 'GET_USER':
      sendResponse({ user: { email: 'Local Profile' } });
      break;
  }
  return false;
});

// ──────────────────────────────────────────────
// BROADCAST
// ──────────────────────────────────────────────
async function broadcastToContentScripts(message) {
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (isTrackedUrl(tab.url)) {
        try {
          await chrome.tabs.sendMessage(tab.id, message);
        } catch {}
      }
    }
  } catch {}
}

// ──────────────────────────────────────────────
// ALARMS
// ──────────────────────────────────────────────
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'save-state' && heartbeatTimer) {
    saveState();
  } else if (alarm.name === 'day-check') {
    checkDayRollover();
    checkMonthRollover();
    checkBanExpiry();
  }
});

// ──────────────────────────────────────────────
// STARTUP
// ──────────────────────────────────────────────
initialize();
