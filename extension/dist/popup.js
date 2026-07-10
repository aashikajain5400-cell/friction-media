"use strict";
(() => {
  // src/popup/popup.js
  var dashboardView = document.getElementById("dashboard-view");
  var progressRing = document.getElementById("progress-ring");
  var timeDisplay = document.getElementById("time-display");
  var timeLabel = document.getElementById("time-label");
  var statusBadge = document.getElementById("status-badge");
  var statusText = document.getElementById("status-text");
  var timeUsed = document.getElementById("time-used");
  var dailyLimit = document.getElementById("daily-limit");
  var enhancerBar = document.getElementById("enhancer-bar");
  var banSection = document.getElementById("ban-section");
  var banTimer = document.getElementById("ban-timer");
  var banCountdownInterval = null;
  var refreshInterval = null;
  function init() {
    loadState();
    if (refreshInterval)
      clearInterval(refreshInterval);
    refreshInterval = setInterval(loadState, 1e3);
    document.querySelectorAll(".enhancer-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const duration = btn.getAttribute("data-duration");
        chrome.runtime.sendMessage({ type: "USE_ENHANCER", duration }, (res) => {
          if (res?.state)
            updateUI(res.state);
        });
      });
    });
  }
  function loadState() {
    chrome.runtime.sendMessage({ type: "GET_STATE" }, (response) => {
      if (response?.state) {
        updateUI(response.state);
      }
    });
  }
  function updateUI(state) {
    const circumference = 2 * Math.PI * 70;
    const totalAllowed = state.total_allowed || 1800;
    const used = state.daily_seconds || 0;
    const remaining = Math.max(0, totalAllowed - used);
    const progress = Math.min(used / totalAllowed, 1);
    const offset = circumference - progress * circumference;
    progressRing.style.strokeDashoffset = offset;
    progressRing.classList.remove("warning", "danger");
    if (progress >= 0.9 || state.is_blocked) {
      progressRing.classList.add("danger");
    } else if (progress >= 0.7) {
      progressRing.classList.add("warning");
    }
    timeDisplay.style.display = "block";
    timeLabel.style.fontSize = "10px";
    timeLabel.style.color = "#666";
    if (state.is_blocked) {
      timeDisplay.textContent = "\u{1F6AB}";
      timeLabel.textContent = "BANNED";
    } else if (remaining > 0) {
      const mins = Math.floor(remaining / 60);
      const secs = Math.floor(remaining % 60);
      timeDisplay.textContent = `${mins}:${String(secs).padStart(2, "0")}`;
      timeLabel.textContent = "remaining";
    } else {
      timeDisplay.style.display = "none";
      timeLabel.textContent = "LIMIT REACHED";
      timeLabel.style.fontSize = "16px";
      timeLabel.style.color = "#fff";
    }
    statusBadge.className = "status-badge";
    switch (state.state_machine) {
      case "FREE":
        statusBadge.classList.add("status-free");
        statusText.textContent = "FREE";
        break;
      case "PUNISHED":
        statusBadge.classList.add("status-punished");
        statusText.textContent = "PUNISHED";
        break;
      case "BANNED":
        statusBadge.classList.add("status-banned");
        statusText.textContent = "BANNED";
        break;
      default:
        statusBadge.classList.add("status-free");
        statusText.textContent = state.state_machine || "FREE";
    }
    const usedMins = Math.floor(used / 60);
    const usedSecs = Math.floor(used % 60);
    timeUsed.textContent = usedMins > 0 ? `${usedMins}m ${usedSecs}s` : `${usedSecs}s`;
    const limitMins = Math.floor(totalAllowed / 60);
    dailyLimit.textContent = `${limitMins}m`;
    const enhancers = state.enhancers_remaining ?? 3;
    const maxEnhancers = state.max_enhancers ?? 3;
    enhancerBar.innerHTML = "";
    for (let i = 0; i < maxEnhancers; i++) {
      const pip = document.createElement("div");
      pip.className = `enhancer-pip ${i < enhancers ? "active" : "used"}`;
      pip.textContent = i < enhancers ? "\u26A1" : "\xB7";
      enhancerBar.appendChild(pip);
    }
    const enhancerActions = document.getElementById("enhancer-actions");
    if (remaining <= 0 && enhancers > 0) {
      enhancerActions.classList.remove("hidden");
    } else {
      enhancerActions.classList.add("hidden");
    }
    if (state.is_blocked && state.blocked_until) {
      banSection.classList.remove("hidden");
      banSection.querySelector("h3").textContent = "\u{1F6AB} BANNED";
      startBanCountdown(new Date(state.blocked_until));
    } else if (remaining <= 0 && enhancers <= 0) {
      banSection.classList.remove("hidden");
      banSection.querySelector("h3").textContent = "\u{1F513} UNLOCKS IN";
      const now = /* @__PURE__ */ new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
      startBanCountdown(nextMidnight);
    } else {
      banSection.classList.add("hidden");
      if (banCountdownInterval) {
        clearInterval(banCountdownInterval);
        banCountdownInterval = null;
      }
    }
  }
  function startBanCountdown(banEnd) {
    if (banCountdownInterval)
      clearInterval(banCountdownInterval);
    const update = () => {
      const diff = banEnd.getTime() - Date.now();
      if (diff <= 0) {
        banTimer.textContent = "EXPIRED";
        clearInterval(banCountdownInterval);
        return;
      }
      const hours = Math.floor(diff / 36e5);
      const mins = Math.floor(diff % 36e5 / 6e4);
      const secs = Math.floor(diff % 6e4 / 1e3);
      banTimer.textContent = `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    };
    update();
    banCountdownInterval = setInterval(update, 1e3);
  }
  init();
})();
