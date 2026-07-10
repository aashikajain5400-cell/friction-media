"use strict";
(() => {
  // src/background/background.js
  var DAILY_LIMIT_SECONDS = 2700;
  var HEARTBEAT_INTERVAL_MS = 1e3;
  var GAP_THRESHOLD_MS = 15e3;
  var BAN_DURATION_MS = 3 * 24 * 60 * 60 * 1e3;
  var ENHANCER_OPTIONS = {
    "5min": 300,
    "10min": 600,
    "30min": 1800
  };
  var MAX_ENHANCERS = 3;
  var TRACKED_DOMAINS = [
    "twitter.com",
    "x.com",
    "instagram.com",
    "youtube.com",
    "facebook.com",
    "reddit.com",
    "tiktok.com",
    "linkedin.com",
    "pinterest.com",
    "snapchat.com",
    "tumblr.com",
    "twitch.tv",
    "threads.net"
  ];
  var state = {
    daily_seconds: 0,
    enhancers_remaining: MAX_ENHANCERS,
    is_blocked: false,
    blocked_until: null,
    last_active_timestamp: null,
    extension_seconds: 0,
    state_machine: "FREE",
    today: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
    last_month: (/* @__PURE__ */ new Date()).getMonth(),
    enhancer_streak: 0,
    last_enhancer_date: null
  };
  var heartbeatTimer = null;
  var lastTickTime = null;
  async function initialize() {
    console.log("[DSD] \u{1F680} Background service worker starting (Local Only)...");
    const cached = await chrome.storage.local.get("dsd_state");
    if (cached.dsd_state) {
      state = { ...state, ...cached.dsd_state };
      console.log("[DSD] Restored cached state:", state);
    }
    checkDayRollover();
    checkMonthRollover();
    checkBanExpiry();
    chrome.alarms.create("save-state", { periodInMinutes: 0.5 });
    chrome.alarms.create("day-check", { periodInMinutes: 5 });
    try {
      const tabs = await chrome.tabs.query({});
      let activeTracked = false;
      for (const tab of tabs) {
        if (isTrackedUrl(tab.url)) {
          if (tab.active)
            activeTracked = true;
          try {
            await chrome.scripting.executeScript({
              target: { tabId: tab.id },
              files: ["content.js"]
            });
          } catch (e) {
          }
        }
      }
      if (activeTracked) {
        startHeartbeat();
      }
    } catch (_) {
    }
  }
  function checkDayRollover() {
    const today = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    if (state.today !== today) {
      console.log("[DSD] \u{1F4C5} New day detected, resetting daily counters");
      state.daily_seconds = 0;
      state.extension_seconds = 0;
      state.today = today;
      if (state.state_machine === "PUNISHED" && !state.is_blocked) {
        state.state_machine = "FREE";
      }
      saveState();
    }
  }
  function checkMonthRollover() {
    const currentMonth = (/* @__PURE__ */ new Date()).getMonth();
    if (state.last_month !== currentMonth) {
      console.log("[DSD] \u{1F4C5} New month detected, resetting enhancers!");
      state.enhancers_remaining = MAX_ENHANCERS;
      state.last_month = currentMonth;
      saveState();
    }
  }
  function checkBanExpiry() {
    if (state.is_blocked && state.blocked_until) {
      const banEnd = new Date(state.blocked_until).getTime();
      if (Date.now() >= banEnd) {
        console.log("[DSD] \u{1F513} Ban expired! Unblocking user.");
        state.is_blocked = false;
        state.blocked_until = null;
        state.state_machine = "FREE";
        saveState();
      }
    }
  }
  function imposeBan(isThreeDay = false) {
    console.log("[DSD] \u{1F6AB} IMPOSING BAN" + (isThreeDay ? " FOR 3 DAYS" : " UNTIL MIDNIGHT"));
    let banUntil;
    if (isThreeDay) {
      banUntil = new Date(Date.now() + BAN_DURATION_MS);
      state.enhancer_streak = 0;
    } else {
      const now = /* @__PURE__ */ new Date();
      banUntil = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    }
    state.is_blocked = true;
    state.blocked_until = banUntil.toISOString();
    state.state_machine = "BANNED";
    saveState();
    broadcastToContentScripts({ type: "STATE_UPDATE", state: getPublicState() });
  }
  function startHeartbeat() {
    if (heartbeatTimer)
      return;
    console.log("[DSD] \u{1F493} Starting heartbeat");
    lastTickTime = Date.now();
    heartbeatTimer = setInterval(tick, HEARTBEAT_INTERVAL_MS);
  }
  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
      lastTickTime = null;
      console.log("[DSD] \u{1F4A4} Heartbeat stopped");
    }
  }
  function tick() {
    checkDayRollover();
    checkMonthRollover();
    checkBanExpiry();
    if (state.is_blocked) {
      broadcastToContentScripts({ type: "STATE_UPDATE", state: getPublicState() });
      return;
    }
    const now = Date.now();
    const nowISO = new Date(now).toISOString();
    if (state.last_active_timestamp) {
      const lastActive = new Date(state.last_active_timestamp).getTime();
      const gap = now - lastActive;
      if (gap > GAP_THRESHOLD_MS && state.state_machine === "PUNISHED") {
        console.log(`[DSD] \u26A0\uFE0F Gap detected: ${gap}ms \u2014 possible bypass attempt`);
        handleBypassAttempt();
        return;
      }
    }
    const deltaMs = now - (lastTickTime || now);
    state.daily_seconds += deltaMs / 1e3;
    lastTickTime = now;
    state.last_active_timestamp = nowISO;
    const totalAllowed = DAILY_LIMIT_SECONDS + state.extension_seconds;
    if (state.daily_seconds >= totalAllowed && state.state_machine === "FREE") {
      if (state.enhancer_streak >= 3) {
        console.log("[DSD] \u23F0 Daily limit reached! User has 3-day enhancer streak. Imposing 3-day ban.");
        imposeBan(true);
        return;
      } else {
        console.log("[DSD] \u23F0 Daily limit reached! Activating punishment.");
        state.state_machine = "PUNISHED";
        broadcastToContentScripts({ type: "STATE_UPDATE", state: getPublicState() });
      }
    }
    saveState();
    broadcastToContentScripts({ type: "STATE_UPDATE", state: getPublicState() });
  }
  function handleBypassAttempt() {
    if (state.enhancers_remaining > 0) {
      console.log(`[DSD] \u{1F3B0} Bypass detected. Enhancers left: ${state.enhancers_remaining}. Prompting (via PUNISHED state)...`);
      state.state_machine = "PUNISHED";
      broadcastToContentScripts({ type: "STATE_UPDATE", state: getPublicState() });
    } else {
      console.log("[DSD] \u{1F480} No enhancers left. Imposing ban until midnight.");
      imposeBan();
    }
  }
  function useEnhancer(duration) {
    if (state.enhancers_remaining <= 0) {
      imposeBan();
      return;
    }
    const extraSeconds = ENHANCER_OPTIONS[duration];
    if (!extraSeconds)
      return;
    const todayStr = state.today;
    if (state.last_enhancer_date !== todayStr) {
      if (state.last_enhancer_date) {
        const yesterday = /* @__PURE__ */ new Date();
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
    state.state_machine = "FREE";
    state.last_active_timestamp = (/* @__PURE__ */ new Date()).toISOString();
    saveState();
    broadcastToContentScripts({ type: "STATE_UPDATE", state: getPublicState() });
  }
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
      today: state.today
    };
  }
  function isTrackedUrl(url) {
    if (!url)
      return false;
    try {
      const hostname = new URL(url).hostname.replace("www.", "");
      return TRACKED_DOMAINS.some((domain) => hostname === domain || hostname.endsWith("." + domain));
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
    if (changeInfo.url || changeInfo.status === "complete") {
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
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
      case "GET_STATE":
        sendResponse({ state: getPublicState() });
        break;
      case "RESET_STATE":
        state = {
          daily_seconds: 0,
          extension_seconds: 0,
          enhancers_remaining: MAX_ENHANCERS,
          last_active_timestamp: null,
          today: (/* @__PURE__ */ new Date()).toLocaleDateString(),
          last_month: (/* @__PURE__ */ new Date()).getMonth(),
          is_blocked: false,
          blocked_until: null,
          state_machine: "FREE",
          enhancer_streak: 0,
          last_enhancer_date: null
        };
        chrome.storage.local.clear(() => {
          saveState();
          broadcastToContentScripts({ type: "STATE_UPDATE", state: getPublicState() });
          sendResponse({ state: getPublicState() });
        });
        return true;
      case "USE_ENHANCER":
        useEnhancer(message.duration);
        sendResponse({ state: getPublicState() });
        break;
      case "CONTENT_ACTIVE":
        startHeartbeat();
        sendResponse({ state: getPublicState() });
        break;
      case "CONTENT_INACTIVE":
        stopHeartbeat();
        sendResponse({ ok: true });
        break;
      case "HEARTBEAT_PING":
        if (!heartbeatTimer)
          startHeartbeat();
        sendResponse({ state: getPublicState() });
        break;
      case "GET_USER":
        sendResponse({ user: { email: "Local Profile" } });
        break;
    }
    return false;
  });
  async function broadcastToContentScripts(message) {
    try {
      const tabs = await chrome.tabs.query({});
      for (const tab of tabs) {
        if (isTrackedUrl(tab.url)) {
          try {
            await chrome.tabs.sendMessage(tab.id, message);
          } catch {
          }
        }
      }
    } catch {
    }
  }
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name === "save-state" && heartbeatTimer) {
      saveState();
    } else if (alarm.name === "day-check") {
      checkDayRollover();
      checkMonthRollover();
      checkBanExpiry();
    }
  });
  initialize();
})();
