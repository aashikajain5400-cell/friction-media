/**
 * ============================================================
 * popup.js — Doom Scrolling Detox Popup Dashboard
 * ============================================================
 * Controls the extension popup UI. Communicates with the
 * background service worker for all state and auth operations.
 *
 * Features:
 * - Circular progress ring showing time used / remaining
 * - Enhancer pip display (3 monthly, visual indicator)
 * - Ban countdown timer
 * ============================================================
 */

// ──────────────────────────────────────────────
// DOM REFERENCES
// ──────────────────────────────────────────────
const dashboardView = document.getElementById('dashboard-view');
const progressRing = document.getElementById('progress-ring');
const timeDisplay = document.getElementById('time-display');
const timeLabel = document.getElementById('time-label');
const statusBadge = document.getElementById('status-badge');
const statusText = document.getElementById('status-text');
const timeUsed = document.getElementById('time-used');
const dailyLimit = document.getElementById('daily-limit');
const enhancerBar = document.getElementById('enhancer-bar');
const banSection = document.getElementById('ban-section');
const banTimer = document.getElementById('ban-timer');

// ──────────────────────────────────────────────
// STATE
// ──────────────────────────────────────────────
let banCountdownInterval = null;
let refreshInterval = null;

// ──────────────────────────────────────────────
// INITIALIZATION
// ──────────────────────────────────────────────

function init() {
  // Direct load without auth
  loadState();
  if (refreshInterval) clearInterval(refreshInterval);
  refreshInterval = setInterval(loadState, 1000); // Updated to 1s for smoother timer

  // Attach event listeners for enhancer buttons
  document.querySelectorAll('.enhancer-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const duration = btn.getAttribute('data-duration');
      chrome.runtime.sendMessage({ type: 'USE_ENHANCER', duration }, (res) => {
        if (res?.state) updateUI(res.state);
      });
    });
  });
}

// ──────────────────────────────────────────────
// STATE LOADING & DISPLAY
// ──────────────────────────────────────────────

function loadState() {
  chrome.runtime.sendMessage({ type: 'GET_STATE' }, (response) => {
    if (response?.state) {
      updateUI(response.state);
    }
  });
}

/**
 * Update the entire popup UI based on the current state.
 */
function updateUI(state) {
  // ── Circular Progress ──
  const circumference = 2 * Math.PI * 70; // 439.82
  const totalAllowed = state.total_allowed || 1800;
  const used = state.daily_seconds || 0;
  const remaining = Math.max(0, totalAllowed - used);
  const progress = Math.min(used / totalAllowed, 1);

  // Update ring
  const offset = circumference - (progress * circumference);
  progressRing.style.strokeDashoffset = offset;

  // Color coding
  progressRing.classList.remove('warning', 'danger');
  if (progress >= 0.9 || state.is_blocked) {
    progressRing.classList.add('danger');
  } else if (progress >= 0.7) {
    progressRing.classList.add('warning');
  }

  // ── Time Display ──
  timeDisplay.style.display = 'block';
  timeLabel.style.fontSize = '10px';
  timeLabel.style.color = '#666';

  if (state.is_blocked) {
    timeDisplay.textContent = '🚫';
    timeLabel.textContent = 'BANNED';
  } else if (remaining > 0) {
    const mins = Math.floor(remaining / 60);
    const secs = Math.floor(remaining % 60);
    timeDisplay.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
    timeLabel.textContent = 'remaining';
  } else {
    timeDisplay.style.display = 'none';
    timeLabel.textContent = 'LIMIT REACHED';
    timeLabel.style.fontSize = '16px';
    timeLabel.style.color = '#fff';
  }

  // ── Status Badge ──
  statusBadge.className = 'status-badge';
  switch (state.state_machine) {
    case 'FREE':
      statusBadge.classList.add('status-free');
      statusText.textContent = 'FREE';
      break;
    case 'PUNISHED':
      statusBadge.classList.add('status-punished');
      statusText.textContent = 'PUNISHED';
      break;
    case 'BANNED':
      statusBadge.classList.add('status-banned');
      statusText.textContent = 'BANNED';
      break;
    default:
      statusBadge.classList.add('status-free');
      statusText.textContent = state.state_machine || 'FREE';
  }

  // ── Stats ──
  const usedMins = Math.floor(used / 60);
  const usedSecs = Math.floor(used % 60);
  timeUsed.textContent = usedMins > 0 ? `${usedMins}m ${usedSecs}s` : `${usedSecs}s`;

  const limitMins = Math.floor(totalAllowed / 60);
  dailyLimit.textContent = `${limitMins}m`;

  // ── Enhancer Pips ──
  const enhancers = state.enhancers_remaining ?? 3;
  const maxEnhancers = state.max_enhancers ?? 3;
  enhancerBar.innerHTML = '';
  for (let i = 0; i < maxEnhancers; i++) {
    const pip = document.createElement('div');
    pip.className = `enhancer-pip ${i < enhancers ? 'active' : 'used'}`;
    pip.textContent = i < enhancers ? '⚡' : '·';
    enhancerBar.appendChild(pip);
  }

  // ── Enhancer Actions ──
  const enhancerActions = document.getElementById('enhancer-actions');
  if (remaining <= 0 && enhancers > 0) {
    enhancerActions.classList.remove('hidden');
  } else {
    enhancerActions.classList.add('hidden');
  }

  // ── Ban / Unlock Section ──
  if (state.is_blocked && state.blocked_until) {
    banSection.classList.remove('hidden');
    banSection.querySelector('h3').textContent = '🚫 BANNED';
    startBanCountdown(new Date(state.blocked_until));
  } else if (remaining <= 0 && enhancers <= 0) {
    banSection.classList.remove('hidden');
    banSection.querySelector('h3').textContent = '🔓 UNLOCKS IN';
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    startBanCountdown(nextMidnight);
  } else {
    banSection.classList.add('hidden');
    if (banCountdownInterval) {
      clearInterval(banCountdownInterval);
      banCountdownInterval = null;
    }
  }
}

/**
 * Start a countdown timer for the ban expiration.
 */
function startBanCountdown(banEnd) {
  if (banCountdownInterval) clearInterval(banCountdownInterval);

  const update = () => {
    const diff = banEnd.getTime() - Date.now();
    if (diff <= 0) {
      banTimer.textContent = 'EXPIRED';
      clearInterval(banCountdownInterval);
      return;
    }
    const hours = Math.floor(diff / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    banTimer.textContent = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  update();
  banCountdownInterval = setInterval(update, 1000);
}

// ──────────────────────────────────────────────
// STARTUP
// ──────────────────────────────────────────────
init();
