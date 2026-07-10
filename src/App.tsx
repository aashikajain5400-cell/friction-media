import { useState, useEffect, useRef } from 'react';

// ──────────────────────────────────────────────
// TYPES
// ──────────────────────────────────────────────
interface SimState {
  daily_seconds: number;
  daily_limit: number;
  total_allowed: number;
  remaining_seconds: number;
  enhancers_remaining: number;
  max_enhancers: number;
  is_blocked: boolean;
  blocked_until: string | null;
  state_machine: 'FREE' | 'PUNISHED' | 'BANNED';
  extension_seconds: number;
}

// ──────────────────────────────────────────────
// CONSTANTS
// ──────────────────────────────────────────────
const DAILY_LIMIT = 1800;
const ENHANCER_OPTIONS: Record<string, number> = {
  '10min': 600,
  '30min': 1800,
  '1hr': 3600,
};

// ──────────────────────────────────────────────
// HELPERS
// ──────────────────────────────────────────────
function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatTimeLong(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

// ──────────────────────────────────────────────
// CIRCULAR PROGRESS COMPONENT
// ──────────────────────────────────────────────
function CircularProgress({
  progress,
  size = 200,
  strokeWidth = 10,
  state,
  remaining,
}: {
  progress: number;
  size?: number;
  strokeWidth?: number;
  state: string;
  remaining: number;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - progress * circumference;

  const colorMap: Record<string, string> = {
    FREE: '#00ff88',
    PUNISHED: '#ffaa00',
    BANNED: '#ff4444',
  };
  const color = colorMap[state] || '#00ff88';

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.05)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transform: 'rotate(-90deg)',
            transformOrigin: 'center',
            transition: 'stroke-dashoffset 0.5s ease, stroke 0.3s ease',
            filter: `drop-shadow(0 0 8px ${color}40)`,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {state === 'BANNED' ? (
          <>
            <span className="text-4xl">🚫</span>
            <span className="text-xs text-red-400 mt-1 uppercase tracking-widest">Banned</span>
          </>
        ) : (
          <>
            <span
              className="text-3xl font-bold tabular-nums"
              style={{ color }}
            >
              {formatTime(remaining)}
            </span>
            <span className="text-[10px] text-gray-500 mt-1 uppercase tracking-widest">
              remaining
            </span>
          </>
        )}
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────
// ENHANCER PIP COMPONENT
// ──────────────────────────────────────────────
function EnhancerPips({
  remaining,
  max,
}: {
  remaining: number;
  max: number;
}) {
  return (
    <div className="flex gap-3 justify-center">
      {Array.from({ length: max }).map((_, i) => (
        <div
          key={i}
          className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg border transition-all duration-300 ${
            i < remaining
              ? 'bg-emerald-500/15 border-emerald-500/50 shadow-[0_0_12px_rgba(0,255,136,0.2)]'
              : 'bg-white/[0.02] border-white/[0.05] opacity-30'
          }`}
        >
          {i < remaining ? '⚡' : '·'}
        </div>
      ))}
    </div>
  );
}

// ──────────────────────────────────────────────
// STATUS BADGE COMPONENT
// ──────────────────────────────────────────────
function StatusBadge({ state }: { state: string }) {
  const styles: Record<string, string> = {
    FREE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    PUNISHED: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    BANNED: 'bg-red-500/10 text-red-400 border-red-500/20',
  };

  return (
    <div
      className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold uppercase tracking-widest border ${styles[state] || styles.FREE}`}
    >
      <div
        className="w-1.5 h-1.5 rounded-full animate-pulse"
        style={{ backgroundColor: 'currentColor' }}
      />
      {state}
    </div>
  );
}

// ──────────────────────────────────────────────
// FILE VIEWER COMPONENT
// ──────────────────────────────────────────────
function FileViewer({
  filename,
  description,
  isActive,
  onClick,
}: {
  filename: string;
  description: string;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-3 rounded-lg border transition-all duration-200 ${
        isActive
          ? 'bg-emerald-500/10 border-emerald-500/30 shadow-[0_0_15px_rgba(0,255,136,0.05)]'
          : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04] hover:border-white/[0.1]'
      }`}
    >
      <div className="flex items-center gap-2">
        <span className="text-sm">📄</span>
        <span
          className={`text-sm font-mono font-medium ${
            isActive ? 'text-emerald-400' : 'text-gray-300'
          }`}
        >
          {filename}
        </span>
      </div>
      <p className="text-[11px] text-gray-500 mt-1 ml-6">{description}</p>
    </button>
  );
}

// ──────────────────────────────────────────────
// ENHANCER MODAL COMPONENT
// ──────────────────────────────────────────────
function EnhancerModal({
  enhancersRemaining,
  onUse,
  onDecline,
}: {
  enhancersRemaining: number;
  onUse: (duration: string) => void;
  onDecline: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
      <div className="bg-[#14141e] border border-emerald-500/20 rounded-2xl p-8 max-w-md w-full mx-4 shadow-[0_8px_40px_rgba(0,0,0,0.6),0_0_30px_rgba(0,255,136,0.05)]">
        <h2 className="text-xl font-bold text-white text-center mb-2">⚡ Use an Enhancer?</h2>
        <p className="text-sm text-gray-400 text-center mb-6 leading-relaxed">
          You've exceeded your daily limit. Use an Enhancer to extend your time,
          or accept the punishment (grayscale + inverted scroll).
        </p>
        <div className="inline-block mx-auto bg-emerald-500/[0.08] text-emerald-400 text-xs px-4 py-2 rounded-lg mb-6 w-full text-center">
          {enhancersRemaining} of 3 Enhancers remaining this month
        </div>
        <div className="flex gap-3 justify-center mb-4">
          {Object.entries(ENHANCER_OPTIONS).map(([key, _secs]) => (
            <button
              key={key}
              onClick={() => onUse(key)}
              className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 px-5 py-3 rounded-xl text-sm font-semibold hover:bg-emerald-500/20 hover:border-emerald-500/60 hover:-translate-y-0.5 hover:shadow-[0_4px_15px_rgba(0,255,136,0.2)] transition-all"
            >
              +{key === '1hr' ? '1 hour' : key}
            </button>
          ))}
        </div>
        <button
          onClick={onDecline}
          className="w-full border border-white/10 text-gray-500 py-2.5 rounded-lg text-sm hover:border-white/20 hover:text-gray-400 transition-all"
        >
          No thanks, I'll endure it 💪
        </button>
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────
// MAIN APP COMPONENT
// ──────────────────────────────────────────────
export default function App() {
  const [activeTab, setActiveTab] = useState<'demo' | 'files' | 'setup'>('demo');
  const [activeFile, setActiveFile] = useState('manifest.json');
  const [showEnhancerModal, setShowEnhancerModal] = useState(false);
  const [simRunning, setSimRunning] = useState(false);
  const [simSpeed, setSimSpeed] = useState(60); // 60x speed = 1 min per second
  const simRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const simSpeedRef = useRef(simSpeed);

  // Keep ref in sync with state
  useEffect(() => {
    simSpeedRef.current = simSpeed;
  }, [simSpeed]);

  const [simState, setSimState] = useState<SimState>({
    daily_seconds: 0,
    daily_limit: DAILY_LIMIT,
    total_allowed: DAILY_LIMIT,
    remaining_seconds: DAILY_LIMIT,
    enhancers_remaining: 3,
    max_enhancers: 3,
    is_blocked: false,
    blocked_until: null,
    state_machine: 'FREE',
    extension_seconds: 0,
  });

  // Simulation tick - separated from state setter to avoid calling setState inside setState
  useEffect(() => {
    if (simRunning && !simState.is_blocked) {
      simRef.current = setInterval(() => {
        // Use functional update to always get latest state
        setSimState((prev) => {
          const speed = simSpeedRef.current;
          const newSeconds = prev.daily_seconds + speed;
          const totalAllowed = prev.total_allowed;
          const remaining = Math.max(0, totalAllowed - newSeconds);
          let newStateMachine = prev.state_machine;

          // Check limit reached
          if (newSeconds >= totalAllowed && prev.state_machine === 'FREE') {
            newStateMachine = 'PUNISHED';
          }

          return {
            ...prev,
            daily_seconds: newSeconds,
            remaining_seconds: remaining,
            state_machine: newStateMachine,
          };
        });
      }, 1000);
    }

    return () => {
      if (simRef.current) {
        clearInterval(simRef.current);
        simRef.current = null;
      }
    };
  }, [simRunning, simState.is_blocked]);

  // Separate effect: watch for state machine transitions that need UI side effects
  const prevStateMachineRef = useRef<string>('FREE');
  useEffect(() => {
    if (simState.state_machine === 'PUNISHED' && prevStateMachineRef.current === 'FREE') {
      // Just transitioned to PUNISHED — pause and show enhancer modal
      setSimRunning(false);
      setShowEnhancerModal(true);
    }
    prevStateMachineRef.current = simState.state_machine;
  }, [simState.state_machine]);

  const handleUseEnhancer = (duration: string) => {
    const extra = ENHANCER_OPTIONS[duration];
    setSimState((prev) => {
      const newEnhancers = prev.enhancers_remaining - 1;
      if (newEnhancers < 0) {
        const banEnd = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
        return {
          ...prev,
          is_blocked: true,
          blocked_until: banEnd.toISOString(),
          state_machine: 'BANNED',
          enhancers_remaining: 0,
        };
      }
      const newTotal = prev.total_allowed + extra;
      return {
        ...prev,
        enhancers_remaining: newEnhancers,
        extension_seconds: prev.extension_seconds + extra,
        total_allowed: newTotal,
        remaining_seconds: Math.max(0, newTotal - prev.daily_seconds),
        state_machine: 'FREE',
      };
    });
    setShowEnhancerModal(false);
    setSimRunning(true);
  };

  const handleDeclineEnhancer = () => {
    setShowEnhancerModal(false);
    // Stay punished, keep sim paused - user sees the punishment state
    // Do NOT resume sim because they're already past the limit
  };

  const handleReset = () => {
    // Clear any running interval first
    if (simRef.current) {
      clearInterval(simRef.current);
      simRef.current = null;
    }
    setSimRunning(false);
    setShowEnhancerModal(false);
    prevStateMachineRef.current = 'FREE';
    setSimState({
      daily_seconds: 0,
      daily_limit: DAILY_LIMIT,
      total_allowed: DAILY_LIMIT,
      remaining_seconds: DAILY_LIMIT,
      enhancers_remaining: 3,
      max_enhancers: 3,
      is_blocked: false,
      blocked_until: null,
      state_machine: 'FREE',
      extension_seconds: 0,
    });
  };

  const handleForceExhaust = () => {
    if (simRef.current) {
      clearInterval(simRef.current);
      simRef.current = null;
    }
    setSimRunning(false);
    setShowEnhancerModal(false);
    prevStateMachineRef.current = 'PUNISHED';
    setSimState((prev) => ({
      ...prev,
      daily_seconds: prev.total_allowed,
      remaining_seconds: 0,
      state_machine: 'PUNISHED',
      enhancers_remaining: 0,
    }));
  };

  const handleForceBan = () => {
    if (simRef.current) {
      clearInterval(simRef.current);
      simRef.current = null;
    }
    setSimRunning(false);
    setShowEnhancerModal(false);
    prevStateMachineRef.current = 'BANNED';
    const banEnd = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    setSimState((prev) => ({
      ...prev,
      is_blocked: true,
      blocked_until: banEnd.toISOString(),
      state_machine: 'BANNED',
      enhancers_remaining: 0,
    }));
  };

  const progress = Math.min(simState.daily_seconds / simState.total_allowed, 1);

  const files = [
    { name: 'manifest.json', desc: 'Extension manifest — permissions, content scripts, service worker' },
    { name: 'esbuild.config.js', desc: 'Build script — bundles background, content, popup with esbuild' },
    { name: 'supabaseClient.js', desc: 'Shared Supabase client with chrome.storage adapter' },
    { name: 'background.js', desc: 'Service worker — heartbeat, state machine, enhancer logic, bans' },
    { name: 'content.js', desc: 'Content script — shadow DOM overlay, grayscale, scroll inversion' },
    { name: 'popup.html', desc: 'Popup dashboard — dark themed with circular progress' },
    { name: 'popup.js', desc: 'Popup logic — auth, state display, sync button' },
    { name: 'supabase-schema.sql', desc: 'Database schema — user_state table, RLS, pg_cron jobs' },
  ];

  return (
    <div className="min-h-screen bg-[#05050a] text-gray-200">
      {/* Enhancer modal overlay */}
      {showEnhancerModal && (
        <EnhancerModal
          enhancersRemaining={simState.enhancers_remaining}
          onUse={handleUseEnhancer}
          onDecline={handleDeclineEnhancer}
        />
      )}

      {/* ── Header ── */}
      <header className="border-b border-white/[0.06] bg-[#08080e]/80 backdrop-blur-xl sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🛡️</span>
            <div>
              <h1 className="text-lg font-bold text-white tracking-tight">
                Doom Scrolling Detox
              </h1>
              <p className="text-[11px] text-gray-500">Chrome Extension v1.0.0</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {(['demo', 'files', 'setup'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  activeTab === tab
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.04]'
                }`}
              >
                {tab === 'demo' ? '🎮 Demo' : tab === 'files' ? '📁 Files' : '🛠 Setup'}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* ── Hero Section ── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-emerald-500/[0.03] to-transparent" />
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-emerald-500/[0.04] rounded-full blur-[120px]" />
        <div className="max-w-6xl mx-auto px-6 pt-16 pb-12 relative">
          <div className="text-center max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 bg-white/[0.03] border border-white/[0.06] rounded-full px-4 py-1.5 mb-6">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs text-gray-400">Manifest V3 • Supabase • esbuild</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-bold text-white mb-4 leading-tight">
              Take back your{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400">
                attention
              </span>
            </h2>
            <p className="text-gray-400 text-lg leading-relaxed mb-8">
              Track time on social media, apply friction after 30 minutes, and enforce
              a 3-day ban when you burn through your monthly Enhancers.
            </p>

            {/* Feature pills */}
            <div className="flex flex-wrap gap-3 justify-center">
              {[
                { icon: '⏱', text: '30 min daily limit' },
                { icon: '🔲', text: 'Grayscale + inverted scroll' },
                { icon: '⚡', text: '3 monthly enhancers' },
                { icon: '🚫', text: '3-day ban escalation' },
                { icon: '☁️', text: 'Cross-browser sync' },
                { icon: '🔒', text: 'Bypass detection' },
              ].map((f, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 bg-white/[0.03] border border-white/[0.06] rounded-full px-4 py-2 text-sm text-gray-300"
                >
                  <span>{f.icon}</span>
                  {f.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Main Content ── */}
      <main className="max-w-6xl mx-auto px-6 pb-20">
        {/* DEMO TAB */}
        {activeTab === 'demo' && (
          <div className="space-y-8">
            {/* Interactive simulator */}
            <div className="bg-[#0a0a12] border border-white/[0.06] rounded-2xl overflow-hidden">
              <div className="border-b border-white/[0.06] px-6 py-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">Interactive Simulator</h3>
                  <p className="text-xs text-gray-500 mt-1">
                    Experience the extension's behavior without installing it
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-xs text-gray-500">Speed:</label>
                  <select
                    value={simSpeed}
                    onChange={(e) => setSimSpeed(Number(e.target.value))}
                    className="bg-white/[0.05] border border-white/[0.1] rounded-lg px-3 py-1.5 text-xs text-gray-300 outline-none"
                  >
                    <option value={10}>10x</option>
                    <option value={30}>30x</option>
                    <option value={60}>60x (1 min/s)</option>
                    <option value={180}>180x (3 min/s)</option>
                    <option value={600}>600x (10 min/s)</option>
                  </select>
                </div>
              </div>

              <div className="p-8">
                {/* Simulator content */}
                <div className="flex flex-col lg:flex-row items-center lg:items-start gap-12">
                  {/* Left: Circular progress */}
                  <div className="flex flex-col items-center gap-4">
                    <CircularProgress
                      progress={progress}
                      size={220}
                      strokeWidth={12}
                      state={simState.state_machine}
                      remaining={simState.remaining_seconds}
                    />
                    <StatusBadge state={simState.state_machine} />
                  </div>

                  {/* Right: Stats & controls */}
                  <div className="flex-1 space-y-6 w-full">
                    {/* Stats grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 text-center">
                        <div className="text-xl font-bold text-white tabular-nums">
                          {formatTimeLong(simState.daily_seconds)}
                        </div>
                        <div className="text-[10px] text-gray-500 mt-1 uppercase tracking-widest">
                          Used Today
                        </div>
                      </div>
                      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 text-center">
                        <div className="text-xl font-bold text-white">
                          {Math.floor(simState.total_allowed / 60)}m
                        </div>
                        <div className="text-[10px] text-gray-500 mt-1 uppercase tracking-widest">
                          Total Limit
                        </div>
                      </div>
                      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 text-center">
                        <div className="text-xl font-bold text-emerald-400">
                          {simState.enhancers_remaining}
                        </div>
                        <div className="text-[10px] text-gray-500 mt-1 uppercase tracking-widest">
                          Enhancers
                        </div>
                      </div>
                      <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 text-center">
                        <div className="text-xl font-bold text-white">
                          {simState.extension_seconds > 0
                            ? `+${Math.floor(simState.extension_seconds / 60)}m`
                            : '—'}
                        </div>
                        <div className="text-[10px] text-gray-500 mt-1 uppercase tracking-widest">
                          Extended By
                        </div>
                      </div>
                    </div>

                    {/* Enhancer pips */}
                    <div>
                      <EnhancerPips
                        remaining={simState.enhancers_remaining}
                        max={simState.max_enhancers}
                      />
                      <p className="text-center text-[10px] text-gray-500 mt-2 uppercase tracking-widest">
                        Monthly Enhancers
                      </p>
                    </div>

                    {/* Ban countdown */}
                    {simState.is_blocked && simState.blocked_until && (
                      <div className="bg-red-500/5 border border-red-500/15 rounded-xl p-4 text-center">
                        <h4 className="text-red-400 text-sm font-semibold mb-1">🚫 BANNED</h4>
                        <BanCountdown blockedUntil={simState.blocked_until} />
                      </div>
                    )}

                    {/* Control buttons */}
                    <div className="flex flex-wrap gap-3">
                      <button
                        onClick={() => {
                          if (simRunning) {
                            // Pausing: just stop the timer
                            setSimRunning(false);
                          } else {
                            // Starting: check if we can scroll
                            if (simState.state_machine === 'PUNISHED') {
                              // Resuming while punished - show enhancer modal if enhancers available
                              if (simState.enhancers_remaining > 0) {
                                setShowEnhancerModal(true);
                              } else {
                                // No enhancers left - can't bypass, resume tracking
                                setSimRunning(true);
                              }
                            } else if (simState.state_machine === 'FREE' || simState.state_machine === 'BANNED') {
                              setSimRunning(true);
                            }
                          }
                        }}
                        disabled={simState.is_blocked}
                        className={`px-6 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                          simRunning
                            ? 'bg-amber-500/15 border border-amber-500/30 text-amber-400 hover:bg-amber-500/25'
                            : 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/25'
                        } disabled:opacity-30 disabled:cursor-not-allowed`}
                      >
                        {simRunning ? '⏸ Pause' : '▶ Start Scrolling'}
                      </button>
                      <button
                        onClick={handleReset}
                        className="px-6 py-2.5 rounded-xl text-sm font-medium bg-white/[0.04] border border-white/[0.08] text-gray-400 hover:bg-white/[0.08] hover:text-gray-200 transition-all"
                      >
                        ↻ Reset
                      </button>
                      <button
                        onClick={handleForceExhaust}
                        className="px-6 py-2.5 rounded-xl text-sm font-medium bg-white/[0.04] border border-white/[0.08] text-gray-400 hover:bg-white/[0.08] hover:text-gray-200 transition-all"
                      >
                        ⚡ Exhaust Enhancers
                      </button>
                      <button
                        onClick={handleForceBan}
                        className="px-6 py-2.5 rounded-xl text-sm font-medium bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-all"
                      >
                        🚫 Force Ban
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* State machine diagram */}
            <div className="bg-[#0a0a12] border border-white/[0.06] rounded-2xl p-8">
              <h3 className="text-sm font-semibold text-white mb-6">State Machine Flow</h3>
              <div className="flex flex-col md:flex-row items-center justify-center gap-4">
                {[
                  {
                    state: 'FREE',
                    color: 'emerald',
                    icon: '✅',
                    desc: 'Normal browsing, time tracking active',
                  },
                  {
                    state: 'PUNISHED',
                    color: 'amber',
                    icon: '⚠️',
                    desc: 'Grayscale + inverted scroll applied',
                  },
                  {
                    state: 'BANNED',
                    color: 'red',
                    icon: '🚫',
                    desc: 'Full-screen block for 3 days',
                  },
                ].map((item, i) => (
                  <div key={item.state} className="flex items-center gap-4">
                    <div
                      className={`bg-${item.color}-500/10 border border-${item.color}-500/20 rounded-xl p-4 text-center min-w-[160px]`}
                      style={{
                        background: `rgba(${item.color === 'emerald' ? '0,255,136' : item.color === 'amber' ? '255,170,0' : '255,68,68'}, 0.08)`,
                        borderColor: `rgba(${item.color === 'emerald' ? '0,255,136' : item.color === 'amber' ? '255,170,0' : '255,68,68'}, 0.2)`,
                      }}
                    >
                      <div className="text-2xl mb-2">{item.icon}</div>
                      <div className="text-sm font-semibold text-white">{item.state}</div>
                      <div className="text-[10px] text-gray-400 mt-1">{item.desc}</div>
                    </div>
                    {i < 2 && (
                      <div className="text-gray-600 text-xl rotate-0 md:rotate-0">→</div>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-6 grid md:grid-cols-3 gap-4 text-center">
                <div className="text-xs text-gray-500">
                  <span className="text-emerald-400">FREE → PUNISHED</span>
                  <br />
                  When daily_seconds ≥ 1800
                </div>
                <div className="text-xs text-gray-500">
                  <span className="text-amber-400">PUNISHED → FREE</span>
                  <br />
                  Enhancer used (if remaining {'>'} 0)
                </div>
                <div className="text-xs text-gray-500">
                  <span className="text-red-400">PUNISHED → BANNED</span>
                  <br />
                  Bypass detected + 0 enhancers
                </div>
              </div>
            </div>
          </div>
        )}

        {/* FILES TAB */}
        {activeTab === 'files' && (
          <div className="grid md:grid-cols-[280px_1fr] gap-6">
            {/* File list */}
            <div className="space-y-2">
              <h3 className="text-xs text-gray-500 uppercase tracking-widest mb-3 px-1">
                Extension Files
              </h3>
              {files.map((f) => (
                <FileViewer
                  key={f.name}
                  filename={f.name}
                  description={f.desc}
                  isActive={activeFile === f.name}
                  onClick={() => setActiveFile(f.name)}
                />
              ))}
            </div>

            {/* File detail */}
            <div className="bg-[#0a0a12] border border-white/[0.06] rounded-2xl overflow-hidden">
              <div className="border-b border-white/[0.06] px-6 py-4 flex items-center gap-3">
                <span className="text-sm">📄</span>
                <span className="font-mono text-sm text-emerald-400 font-medium">
                  {activeFile}
                </span>
              </div>
              <div className="p-6">
                <FileDetail filename={activeFile} />
              </div>
            </div>
          </div>
        )}

        {/* SETUP TAB */}
        {activeTab === 'setup' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="bg-[#0a0a12] border border-white/[0.06] rounded-2xl p-8">
              <h3 className="text-lg font-bold text-white mb-6">🛠 Setup Instructions</h3>

              <div className="space-y-6">
                {[
                  {
                    step: 1,
                    title: 'Set up Supabase',
                    content: `Create a new Supabase project at supabase.com. Go to the SQL Editor and run the supabase-schema.sql file. Enable the pg_cron extension under Database → Extensions. Enable Google OAuth under Authentication → Providers if you want Google sign-in.`,
                  },
                  {
                    step: 2,
                    title: 'Configure credentials',
                    content: `Open extension/src/shared/supabaseClient.js and replace SUPABASE_URL and SUPABASE_ANON_KEY with your project's values. You can find these under Settings → API in your Supabase dashboard.`,
                  },
                  {
                    step: 3,
                    title: 'Install dependencies & build',
                    content: `Navigate to the extension/ directory and run:\n\nnpm install\nnpm run build\n\nThis uses esbuild to bundle all scripts with the Supabase SDK inlined (CSP-safe).`,
                  },
                  {
                    step: 4,
                    title: 'Load in Chrome',
                    content: `Open chrome://extensions, enable Developer mode, click "Load unpacked", and select the extension/dist folder. The extension icon should appear in your toolbar.`,
                  },
                  {
                    step: 5,
                    title: 'Sign up & start using',
                    content: `Click the extension icon, create an account (or sign in with Google), and start browsing social media. The extension will track your time and apply friction after 30 minutes.`,
                  },
                ].map((item) => (
                  <div key={item.step} className="flex gap-4">
                    <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 text-sm font-bold">
                      {item.step}
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-white mb-2">{item.title}</h4>
                      <p className="text-sm text-gray-400 leading-relaxed whitespace-pre-line">
                        {item.content}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Architecture overview */}
            <div className="bg-[#0a0a12] border border-white/[0.06] rounded-2xl p-8">
              <h3 className="text-lg font-bold text-white mb-6">📐 Architecture</h3>
              <div className="grid sm:grid-cols-2 gap-4">
                {[
                  {
                    title: 'Background Service Worker',
                    desc: 'Heartbeat timer, state machine, gap detection, Supabase sync, alarm handlers',
                    icon: '⚙️',
                  },
                  {
                    title: 'Content Script',
                    desc: 'Shadow DOM overlay, grayscale filter, scroll inversion, enhancer modal, ban screen',
                    icon: '🎨',
                  },
                  {
                    title: 'Popup Dashboard',
                    desc: 'Auth UI, circular progress, enhancer pips, ban countdown, manual sync',
                    icon: '📊',
                  },
                  {
                    title: 'Supabase Backend',
                    desc: 'user_state table with RLS, Realtime subscriptions, pg_cron for monthly resets',
                    icon: '☁️',
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="bg-white/[0.02] border border-white/[0.05] rounded-xl p-5"
                  >
                    <div className="text-2xl mb-3">{item.icon}</div>
                    <h4 className="text-sm font-semibold text-white mb-1">{item.title}</h4>
                    <p className="text-xs text-gray-400 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Tracked sites */}
            <div className="bg-[#0a0a12] border border-white/[0.06] rounded-2xl p-8">
              <h3 className="text-lg font-bold text-white mb-6">🌐 Tracked Sites</h3>
              <div className="flex flex-wrap gap-3">
                {[
                  { name: 'Twitter / X', domain: 'twitter.com, x.com' },
                  { name: 'Instagram', domain: 'instagram.com' },
                  { name: 'YouTube', domain: 'youtube.com' },
                  { name: 'Facebook', domain: 'facebook.com' },
                  { name: 'Reddit', domain: 'reddit.com' },
                ].map((site) => (
                  <div
                    key={site.name}
                    className="bg-white/[0.03] border border-white/[0.06] rounded-xl px-4 py-3"
                  >
                    <div className="text-sm font-medium text-white">{site.name}</div>
                    <div className="text-[10px] text-gray-500 font-mono mt-1">{site.domain}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-white/[0.04] py-8 text-center">
        <p className="text-xs text-gray-600">
          Doom Scrolling Detox v1.0.0 • Built with Manifest V3 • Supabase • esbuild
        </p>
      </footer>
    </div>
  );
}

// ──────────────────────────────────────────────
// BAN COUNTDOWN COMPONENT
// ──────────────────────────────────────────────
function BanCountdown({ blockedUntil }: { blockedUntil: string }) {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const update = () => {
      const diff = new Date(blockedUntil).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft('EXPIRED');
        return;
      }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setTimeLeft(
        `${d}d ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      );
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [blockedUntil]);

  return (
    <div className="text-red-400 text-2xl font-bold tabular-nums">{timeLeft}</div>
  );
}

// ──────────────────────────────────────────────
// FILE DETAIL COMPONENT
// ──────────────────────────────────────────────
function FileDetail({ filename }: { filename: string }) {
  const details: Record<string, { purpose: string; highlights: string[] }> = {
    'manifest.json': {
      purpose:
        'The Chrome Extension manifest (V3). Declares permissions, content scripts, background service worker, popup action, and CSP.',
      highlights: [
        'Manifest V3 with service_worker background',
        'Permissions: storage, scripting, tabs, alarms, activeTab',
        'Host permissions for Twitter/X, Instagram, YouTube, Facebook, Reddit',
        'Content script auto-injects on all tracked domains at document_idle',
        'Strict CSP: script-src \'self\' for extension pages',
      ],
    },
    'esbuild.config.js': {
      purpose:
        'Build configuration using esbuild to bundle all JavaScript files with the Supabase SDK inlined. This avoids CSP issues with external imports.',
      highlights: [
        'Bundles 3 entry points: background.js, content.js, popup.js',
        'IIFE format — no import/export in output (MV3 compatible)',
        'Copies manifest.json, popup.html, and icons to /dist',
        'Target: chrome110+ for modern syntax support',
        'Source maps disabled for extension compatibility',
      ],
    },
    'supabaseClient.js': {
      purpose:
        'Initializes the Supabase JS client with a custom storage adapter that uses chrome.storage.local instead of localStorage.',
      highlights: [
        'Custom chromeStorageAdapter for auth token persistence',
        'Works in service workers (no localStorage)',
        'Realtime throttled to 2 events/second',
        'Auto-refresh tokens enabled',
        'Placeholder SUPABASE_URL and SUPABASE_ANON_KEY for easy config',
      ],
    },
    'background.js': {
      purpose:
        'The brain of the extension. Runs as a Manifest V3 service worker handling all core logic.',
      highlights: [
        'Heartbeat timer: ticks every 5s to increment daily_seconds',
        'Gap detection: 15s gap in PUNISHED state → bypass attempt',
        'State machine: FREE → PUNISHED → BANNED transitions',
        'Enhancer logic: deduct from 3 monthly, offer 10min/30min/1hr',
        'Supabase Realtime subscription for cross-browser sync',
        'Tab tracking: monitors active tabs for tracked domains',
        'Alarm-based periodic saves and day/ban checks',
        'Full auth support: email/password + Google OAuth',
      ],
    },
    'content.js': {
      purpose:
        'Injected into tracked social media pages. Uses a closed Shadow DOM to render overlays that can\'t be tampered with by page scripts.',
      highlights: [
        'Closed Shadow DOM for tamper-proof overlays',
        'Grayscale filter applied to document root',
        'Scroll inversion: reverses wheel events for friction',
        'Punishment badge: corner notification with time over limit',
        'Ban overlay: full-screen block with live countdown timer',
        'Enhancer modal: choose +10min, +30min, or +1hr extension',
        'Warning pill: shown when <5 minutes remain',
        'Clean animations and neon dark theme',
      ],
    },
    'popup.html': {
      purpose:
        'The extension popup UI (350×500px). Dark themed dashboard with all controls.',
      highlights: [
        'Dark slate/black theme with emerald neon accents',
        'Fixed 350×500px dimensions for Chrome popup',
        'Circular SVG progress ring for time tracking',
        'Enhancer pip display (visual 3-pip bar)',
        'Auth forms: sign in, sign up, Google OAuth button',
        'Ban countdown section (hidden when not banned)',
        'Manual sync button for on-demand Supabase refresh',
      ],
    },
    'popup.js': {
      purpose:
        'Controls the popup dashboard UI. All logic runs via message passing to the background service worker.',
      highlights: [
        'View toggling: auth view vs dashboard view',
        'Auto-refreshes state every 5 seconds',
        'Circular progress ring with dynamic color coding',
        'Ban countdown with live timer (days:hours:mins:secs)',
        'Auth: email/password sign in/up with validation',
        'Google OAuth via chrome.tabs.create for full-tab flow',
        'Manual sync button with spinner loading state',
      ],
    },
    'supabase-schema.sql': {
      purpose:
        'PostgreSQL schema for Supabase. Creates the user_state table, RLS policies, Realtime publication, and pg_cron jobs.',
      highlights: [
        'user_state table with all tracking columns',
        'Row Level Security: users can only access their own row',
        'Realtime enabled via ALTER PUBLICATION',
        'Auto-update trigger for updated_at column',
        'pg_cron: monthly enhancer reset (1st of every month)',
        'pg_cron: hourly ban cleanup for expired bans',
        'pg_cron: daily counter reset at midnight UTC',
        'CHECK constraint on state_machine values',
      ],
    },
  };

  const detail = details[filename];
  if (!detail) return <p className="text-gray-500 text-sm">Select a file to view details.</p>;

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-300 leading-relaxed">{detail.purpose}</p>
      <div>
        <h4 className="text-xs text-gray-500 uppercase tracking-widest mb-3">Key Features</h4>
        <ul className="space-y-2">
          {detail.highlights.map((h, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="text-emerald-400 text-xs mt-0.5">▸</span>
              <span className="text-sm text-gray-400">{h}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}