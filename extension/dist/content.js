"use strict";
(() => {
  // src/content/content.js
  var currentState = null;
  var overlayHost = null;
  var shadowRoot = null;
  var countdownTimer = null;
  var scrollInversionActive = false;
  var keepalivePingInterval = null;
  var badgeInterval = null;
  var currentBadgeX = null;
  var currentBadgeY = null;
  function createOverlayHost() {
    if (overlayHost)
      return;
    const existing = document.getElementById("dsd-overlay-host");
    if (existing)
      existing.remove();
    overlayHost = document.createElement("div");
    overlayHost.id = "dsd-overlay-host";
    overlayHost.style.cssText = `
    position: fixed !important;
    top: 0 !important;
    left: 0 !important;
    width: 0 !important;
    height: 0 !important;
    z-index: 2147483647 !important;
    pointer-events: none !important;
  `;
    const targetParent = document.body || document.documentElement;
    targetParent.appendChild(overlayHost);
    shadowRoot = overlayHost.attachShadow({ mode: "closed" });
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(OVERLAY_STYLES);
      shadowRoot.adoptedStyleSheets = [sheet];
    } catch (e) {
      console.warn("[DSD] Constructable Stylesheets not supported, fallback to style tag.");
    }
    console.log("[DSD] Shadow DOM overlay host created");
    const observer = new MutationObserver(() => {
      if (!document.getElementById("dsd-overlay-host")) {
        const parent = document.body || document.documentElement;
        if (parent)
          parent.appendChild(overlayHost);
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
  var OVERLAY_STYLES = `
  /* \u2500\u2500 Base overlay (covers entire viewport) \u2500\u2500 */
  .dsd-overlay {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    z-index: 2147483647;
    pointer-events: all;
  }

  /* \u2500\u2500 Punishment overlay (semi-transparent, allows some interaction) \u2500\u2500 */
  .dsd-punishment-overlay {
    background: transparent;
    pointer-events: none;
  }

  .dsd-punishment-badge {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: rgba(15, 15, 20, 0.95);
    border: 2px solid rgba(255, 68, 68, 0.5);
    border-radius: 16px;
    padding: 24px 32px;
    color: #e0e0e0;
    font-size: 16px;
    pointer-events: all;
    backdrop-filter: blur(15px);
    box-shadow: 0 8px 40px rgba(0, 0, 0, 0.7), 0 0 30px rgba(255, 68, 68, 0.2);
    min-width: 320px;
    text-align: center;
    transition: top 2s ease-in-out, left 2s ease-in-out, transform 2s ease-in-out;
    z-index: 2147483647;
  }

  .dsd-punishment-badge h3 {
    margin: 0 0 12px 0;
    color: #ff4444;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: 1px;
    text-transform: uppercase;
  }

  .dsd-punishment-badge p {
    margin: 0;
    opacity: 0.9;
    line-height: 1.5;
    font-size: 15px;
  }

  /* \u2500\u2500 Ban overlay (full block \u2014 no interaction with page) \u2500\u2500 */
  .dsd-ban-overlay {
    background: rgba(5, 5, 10, 0.97);
    backdrop-filter: blur(20px);
    flex-direction: column;
    gap: 24px;
    pointer-events: all;
  }

  .dsd-ban-icon {
    font-size: 64px;
    animation: dsd-pulse 2s infinite;
  }

  .dsd-ban-title {
    color: #ff4444;
    font-size: 28px;
    font-weight: 700;
    margin: 0;
    text-align: center;
  }

  .dsd-ban-subtitle {
    color: #999;
    font-size: 16px;
    margin: 0;
    text-align: center;
    max-width: 400px;
    line-height: 1.5;
  }

  .dsd-ban-countdown {
    background: rgba(255, 68, 68, 0.1);
    border: 1px solid rgba(255, 68, 68, 0.3);
    border-radius: 16px;
    padding: 20px 40px;
    text-align: center;
  }

  .dsd-ban-countdown-label {
    color: #888;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 2px;
    margin: 0 0 8px 0;
  }

  .dsd-ban-countdown-time {
    color: #ff4444;
    font-size: 36px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    margin: 0;
  }

  /* \u2500\u2500 Warning pill (shown when approaching limit) \u2500\u2500 */
  .dsd-warning-pill {
    position: fixed;
    bottom: 20px;
    right: 20px;
    background: rgba(15, 15, 20, 0.95);
    border: 1px solid rgba(255, 170, 0, 0.3);
    border-radius: 30px;
    padding: 10px 20px;
    color: #ffaa00;
    font-size: 12px;
    pointer-events: all;
    backdrop-filter: blur(10px);
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
    animation: dsd-slide-in 0.3s ease-out;
    cursor: default;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .dsd-warning-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #ffaa00;
    animation: dsd-pulse 1.5s infinite;
  }

  /* \u2500\u2500 Live On-Screen Timer \u2500\u2500 */
  .dsd-live-timer {
    position: fixed;
    bottom: 20px;
    left: 20px;
    background: rgba(15, 15, 20, 0.85);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    padding: 8px 12px;
    color: #fff;
    font-size: 13px;
    font-weight: 600;
    pointer-events: none;
    backdrop-filter: blur(8px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
    z-index: 2147483647;
    font-variant-numeric: tabular-nums;
    display: flex;
    align-items: center;
    gap: 6px;
    transition: opacity 0.2s;
  }
  
  .dsd-live-timer-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #00ff88;
    animation: dsd-pulse 2s infinite;
  }

  /* \u2500\u2500 Animations \u2500\u2500 */
  @keyframes dsd-slide-in {
    from {
      opacity: 0;
      transform: translateY(-10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes dsd-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.4; }
  }
`;
  function clearOverlay() {
    if (!shadowRoot)
      return;
    shadowRoot.innerHTML = "";
  }
  function blockKeyboardScrolling(e) {
    const keys = ["Space", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"];
    if (keys.includes(e.code) || keys.includes(e.key)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }
  function createOverlayHost() {
    const host = document.createElement("div");
    document.body.appendChild(host);
    shadowRoot = host.attachShadow({ mode: "open" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(OVERLAY_STYLES);
    shadowRoot.adoptedStyleSheets = [sheet];
  }
  function renderOverlay(stateData) {
    if (!shadowRoot) {
      createOverlayHost();
    }
    clearOverlay();
    if (!shadowRoot.adoptedStyleSheets || shadowRoot.adoptedStyleSheets.length === 0) {
      const styleEl = document.createElement("style");
      styleEl.textContent = OVERLAY_STYLES;
      shadowRoot.appendChild(styleEl);
    }
    if (stateData.is_blocked) {
      if (badgeInterval) {
        clearInterval(badgeInterval);
        badgeInterval = null;
      }
      renderBanOverlay(stateData);
      removeInvertedFilter();
      removeScrollInversion();
      removeExtremeFriction();
      window.addEventListener("keydown", blockKeyboardScrolling, { capture: true });
      window.addEventListener("wheel", blockKeyboardScrolling, { passive: false, capture: true });
      window.addEventListener("touchmove", blockKeyboardScrolling, { passive: false, capture: true });
    } else if (stateData.state_machine === "PUNISHED") {
      renderPunishmentBadge(stateData);
      renderLiveTimer(stateData);
      applyInvertedFilter();
      applyScrollInversion();
      applyExtremeFriction();
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    } else {
      if (badgeInterval) {
        clearInterval(badgeInterval);
        badgeInterval = null;
      }
      renderLiveTimer(stateData);
      removeInvertedFilter();
      removeScrollInversion();
      removeExtremeFriction();
      window.removeEventListener("keydown", blockKeyboardScrolling, { capture: true });
      window.removeEventListener("wheel", blockKeyboardScrolling, { capture: true });
      window.removeEventListener("touchmove", blockKeyboardScrolling, { capture: true });
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      if (stateData.remaining_seconds <= 300 && stateData.remaining_seconds > 0) {
        renderWarningPill(stateData);
      }
    }
  }
  function renderLiveTimer(stateData) {
    const timer = document.createElement("div");
    timer.className = "dsd-live-timer";
    const usedHours = Math.floor(stateData.daily_seconds / 3600);
    const usedMins = Math.floor(stateData.daily_seconds % 3600 / 60);
    const usedSecs = Math.floor(stateData.daily_seconds % 60);
    let timeString = "";
    if (usedHours > 0) {
      timeString = `${String(usedHours).padStart(2, "0")}:${String(usedMins).padStart(2, "0")}:${String(usedSecs).padStart(2, "0")}`;
    } else {
      timeString = `${String(usedMins).padStart(2, "0")}:${String(usedSecs).padStart(2, "0")}`;
    }
    timer.innerHTML = `
    <div class="dsd-live-timer-dot"></div>
    ${timeString} spent today
  `;
    shadowRoot.appendChild(timer);
  }
  function renderBanOverlay(stateData) {
    const overlay = document.createElement("div");
    overlay.className = "dsd-overlay dsd-ban-overlay";
    const banEnd = stateData.blocked_until ? new Date(stateData.blocked_until) : null;
    overlay.innerHTML = `
    <div class="dsd-ban-icon">\u{1F6AB}</div>
    <h1 class="dsd-ban-title">You're Banned</h1>
    <p class="dsd-ban-subtitle">
      You've exhausted all your Enhancers and tried to bypass the limit.
      Take a break. Touch grass. Read a book. We'll be here when it's over.
    </p>
    <div class="dsd-ban-countdown">
      <p class="dsd-ban-countdown-label">Ban Expires In</p>
      <p class="dsd-ban-countdown-time" id="dsd-ban-timer">--:--:--:--</p>
    </div>
  `;
    shadowRoot.appendChild(overlay);
    if (countdownTimer)
      clearInterval(countdownTimer);
    if (banEnd) {
      const updateCountdown = () => {
        const now = Date.now();
        const diff = banEnd.getTime() - now;
        if (diff <= 0) {
          const timerEl2 = shadowRoot.getElementById("dsd-ban-timer");
          if (timerEl2)
            timerEl2.textContent = "EXPIRED \u2014 Refresh!";
          clearInterval(countdownTimer);
          return;
        }
        const hours = Math.floor(diff / 36e5);
        const mins = Math.floor(diff % 36e5 / 6e4);
        const secs = Math.floor(diff % 6e4 / 1e3);
        const timerEl = shadowRoot.getElementById("dsd-ban-timer");
        if (timerEl) {
          timerEl.textContent = `${String(hours).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
        }
      };
      updateCountdown();
      countdownTimer = setInterval(updateCountdown, 1e3);
    }
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
  }
  function renderPunishmentBadge(stateData) {
    const badge = document.createElement("div");
    badge.className = "dsd-punishment-badge";
    const totalHours = Math.floor(stateData.daily_seconds / 3600);
    const totalMins = Math.floor(stateData.daily_seconds % 3600 / 60);
    const totalSecs = Math.floor(stateData.daily_seconds % 60);
    let extraText = "";
    if (stateData.enhancers_remaining <= 0) {
      const now = /* @__PURE__ */ new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
      const diff = nextMidnight.getTime() - now.getTime();
      const hours = Math.floor(diff / 36e5);
      const mins = Math.floor(diff % 36e5 / 6e4);
      const secs = Math.floor(diff % 6e4 / 1e3);
      extraText = `<br><br><strong style="color: #ffaa00; font-size: 18px; display: block; margin-top: 10px;">Unlocks at Midnight:<br>${hours}h ${mins}m ${secs}s</strong>`;
    }
    let timeString = "";
    if (totalHours > 0) {
      timeString = `${totalHours}h ${totalMins}m ${totalSecs}s`;
    } else if (totalMins > 0) {
      timeString = `${totalMins}m ${totalSecs}s`;
    } else {
      timeString = `${totalSecs}s`;
    }
    badge.innerHTML = `
    <h3>LIMIT REACHED</h3>
    <p>Total time used today: <strong>${timeString}</strong></p>
    ${extraText}
  `;
    if (currentBadgeX !== null && currentBadgeY !== null) {
      badge.style.left = `${currentBadgeX}px`;
      badge.style.top = `${currentBadgeY}px`;
    }
    shadowRoot.appendChild(badge);
    if (!badgeInterval) {
      badgeInterval = setInterval(() => {
        const maxX = window.innerWidth - 320;
        const maxY = window.innerHeight - 150;
        currentBadgeX = Math.max(160, Math.floor(Math.random() * maxX));
        currentBadgeY = Math.max(75, Math.floor(Math.random() * maxY));
        const existingBadge = shadowRoot.querySelector(".dsd-punishment-badge");
        if (existingBadge) {
          existingBadge.style.left = `${currentBadgeX}px`;
          existingBadge.style.top = `${currentBadgeY}px`;
        }
      }, 2e3);
    }
  }
  function renderWarningPill(stateData) {
    const pill = document.createElement("div");
    pill.className = "dsd-warning-pill";
    const mins = Math.floor(stateData.remaining_seconds / 60);
    const secs = stateData.remaining_seconds % 60;
    pill.innerHTML = `
    <div class="dsd-warning-dot"></div>
    ${mins}m ${Math.floor(secs)}s remaining
  `;
    shadowRoot.appendChild(pill);
  }
  function applyInvertedFilter() {
    document.documentElement.style.filter = "invert(100%) hue-rotate(180deg)";
    document.documentElement.style.transition = "filter 1s ease";
  }
  function removeInvertedFilter() {
    document.documentElement.style.filter = "";
    document.documentElement.style.transition = "";
  }
  function scrollInversionHandler(e) {
    e.preventDefault();
    const target = e.target;
    const scrollable = findScrollableParent(target);
    if (scrollable) {
      scrollable.scrollTop -= e.deltaY;
      scrollable.scrollLeft -= e.deltaX;
    }
  }
  function findScrollableParent(el) {
    while (el && el !== document.documentElement) {
      const style = window.getComputedStyle(el);
      const overflow = style.overflow + style.overflowY;
      if (/(auto|scroll)/.test(overflow) && el.scrollHeight > el.clientHeight) {
        return el;
      }
      el = el.parentElement;
    }
    return document.documentElement;
  }
  function applyScrollInversion() {
    if (scrollInversionActive)
      return;
    scrollInversionActive = true;
    window.addEventListener("wheel", scrollInversionHandler, { passive: false });
    console.log("[DSD] \u{1F504} Scroll inversion applied");
  }
  function removeScrollInversion() {
    if (!scrollInversionActive)
      return;
    scrollInversionActive = false;
    window.removeEventListener("wheel", scrollInversionHandler, { passive: false });
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    console.log("[DSD] \u{1F504} Scroll inversion removed");
  }
  var blurTimeout = null;
  var extremeFrictionActive = false;
  var tiltInterval = null;
  var deadlyInterval = null;
  var glitchInterval = null;
  var currentTilt = 0;
  var tiltDirection = Math.random() > 0.5 ? 1 : -1;
  function applyExtremeFriction() {
    if (extremeFrictionActive)
      return;
    extremeFrictionActive = true;
    currentTilt = 0.5 * tiltDirection;
    document.documentElement.style.transform = `scale(0.95) rotate(${currentTilt}deg)`;
    document.documentElement.style.transformOrigin = "center center";
    document.documentElement.style.transition = "transform 2s ease, filter 0.3s ease";
    if (tiltInterval)
      clearInterval(tiltInterval);
    tiltInterval = setInterval(() => {
      currentTilt += (Math.random() * 0.5 + 0.1) * tiltDirection;
      if (Math.abs(currentTilt) > 15) {
        tiltDirection *= -1;
      }
      document.documentElement.style.transform = `scale(0.95) rotate(${currentTilt}deg)`;
    }, 2e3);
    window.addEventListener("wheel", handleScrollBlur, { passive: true });
    window.addEventListener("touchmove", handleScrollBlur, { passive: true });
    document.addEventListener("click", handleDelayedClick, true);
    if (deadlyInterval)
      clearTimeout(deadlyInterval);
    const scheduleDeadly = () => {
      if (!extremeFrictionActive)
        return;
      document.querySelectorAll("video, audio").forEach((media) => {
        if (!media.paused)
          media.pause();
      });
      const scrollable = findScrollableParent(document.body);
      if (scrollable) {
        const teleportAmount = Math.random() > 0.5 ? 800 : -800;
        scrollable.scrollBy({ top: teleportAmount, behavior: "instant" });
        window.scrollBy({ top: teleportAmount, behavior: "instant" });
      }
      deadlyInterval = setTimeout(scheduleDeadly, Math.random() * 5e3 + 3e3);
    };
    scheduleDeadly();
    if (glitchInterval)
      clearInterval(glitchInterval);
    glitchInterval = setInterval(() => {
      if (Math.random() > 0.7) {
        document.documentElement.style.filter = "brightness(500%) hue-rotate(90deg)";
        setTimeout(() => {
          if (extremeFrictionActive)
            document.documentElement.style.filter = "invert(100%) hue-rotate(180deg)";
        }, 50);
      }
    }, 4e3);
    console.log("[DSD] \u{1F608} Extreme friction applied");
  }
  function removeExtremeFriction() {
    if (!extremeFrictionActive)
      return;
    extremeFrictionActive = false;
    if (tiltInterval)
      clearInterval(tiltInterval);
    if (deadlyInterval)
      clearTimeout(deadlyInterval);
    if (glitchInterval)
      clearInterval(glitchInterval);
    document.documentElement.style.transform = "";
    document.documentElement.style.transformOrigin = "";
    window.removeEventListener("wheel", handleScrollBlur);
    window.removeEventListener("touchmove", handleScrollBlur);
    if (blurTimeout)
      clearTimeout(blurTimeout);
    document.removeEventListener("click", handleDelayedClick, true);
    console.log("[DSD] \u{1F608} Extreme friction removed");
  }
  function handleScrollBlur() {
    document.documentElement.style.filter = "invert(100%) hue-rotate(180deg) blur(20px)";
    if (blurTimeout)
      clearTimeout(blurTimeout);
    blurTimeout = setTimeout(() => {
      if (extremeFrictionActive) {
        document.documentElement.style.filter = "invert(100%) hue-rotate(180deg)";
      }
    }, 1e3);
  }
  function handleDelayedClick(e) {
    if (e._dsdAllowed)
      return;
    if (e.target === overlayHost)
      return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const target = e.target;
    const originalCursor = target.style.cursor;
    target.style.cursor = "wait";
    setTimeout(() => {
      target.style.cursor = originalCursor;
      const newEvent = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        view: window
      });
      newEvent._dsdAllowed = true;
      target.dispatchEvent(newEvent);
    }, 1500);
  }
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
      case "STATE_UPDATE":
        currentState = message.state;
        renderOverlay(currentState);
        break;
    }
    sendResponse({ ok: true });
    return false;
  });
  function init() {
    console.log("[DSD] \u{1F3AF} Content script loaded on:", window.location.hostname);
    createOverlayHost();
    try {
      chrome.runtime.sendMessage({ type: "CONTENT_ACTIVE" }, (response) => {
        if (chrome.runtime.lastError)
          return;
        if (response?.state) {
          currentState = response.state;
          renderOverlay(currentState);
        }
      });
    } catch (e) {
    }
    if (keepalivePingInterval)
      clearInterval(keepalivePingInterval);
    keepalivePingInterval = setInterval(() => {
      try {
        chrome.runtime.sendMessage({ type: "HEARTBEAT_PING" }, (response) => {
          if (chrome.runtime.lastError)
            return;
          if (response?.state) {
            currentState = response.state;
            renderOverlay(currentState);
          }
        });
      } catch (e) {
        clearInterval(keepalivePingInterval);
      }
    }, 5e3);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
  window.addEventListener("beforeunload", () => {
    removeInvertedFilter();
    removeScrollInversion();
    removeExtremeFriction();
    if (countdownTimer)
      clearInterval(countdownTimer);
    if (keepalivePingInterval)
      clearInterval(keepalivePingInterval);
    try {
      chrome.runtime.sendMessage({ type: "CONTENT_INACTIVE" });
    } catch (e) {
    }
  });
})();
