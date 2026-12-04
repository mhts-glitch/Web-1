import { useEffect, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Power,
  RefreshCw,
  ShieldCheck,
  Sliders,
  TrendingUp,
} from 'lucide-react'
import type { DashboardState, StrategyConfig, StrategyMode } from './types'

const STRATEGY_INFO: Record<StrategyMode, { label: string; desc: string }> = {
  EMA_PULLBACK: {
    label: 'EMA Pullback Momentum',
    desc: 'HTF EMA 50/200 bias + M5 EMA 8/13/21 fan pullback + RSI & ATR filter (NY Gold)',
  },
  SESSION_BREAKOUT: {
    label: 'Session Range Breakout',
    desc: 'London/NY pre-session high/low breakout with ATR expansion confirmation',
  },
  MEAN_REVERSION: {
    label: 'Mean Reversion (BB + RSI)',
    desc: 'Bollinger Band (20, 2.0) outer band rejection + RSI extreme reversal',
  },
}

const SYMBOLS = ['XAUUSD', 'EURUSD', 'GBPUSD', 'USDJPY', 'US30']

function EquityChart({ points }: { points: { time: string; equity: number }[] }) {
  if (points.length < 2) {
    return (
      <div className="h-44 flex items-center justify-center text-slate-500 text-sm">
        Collecting equity telemetry...
      </div>
    )
  }

  const values = points.map((p) => p.equity)
  const min = Math.min(...values) * 0.9995
  const max = Math.max(...values) * 1.0005
  const range = Math.max(1, max - min)

  const width = 600
  const height = 160
  const coords = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * width
      const y = height - ((p.equity - min) / range) * (height - 20) - 10
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  const isUp = values[values.length - 1] >= values[0]

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
      <defs>
        <linearGradient id="eqGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isUp ? '#10b981' : '#f43f5e'} stopOpacity="0.35" />
          <stop offset="100%" stopColor={isUp ? '#10b981' : '#f43f5e'} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <polyline
        fill="none"
        stroke={isUp ? '#10b981' : '#f43f5e'}
        strokeWidth="2.5"
        points={coords}
      />
      <polygon
        fill="url(#eqGrad)"
        points={`0,${height} ${coords} ${width},${height}`}
      />
    </svg>
  )
}

export default function App() {
  const [state, setState] = useState<DashboardState | null>(null)
  const [draft, setDraft] = useState<StrategyConfig | null>(null)
  const [saving, setSaving] = useState(false)

  const fetchState = async () => {
    try {
      const res = await fetch('/api/state')
      if (!res.ok) return
      const data: DashboardState = await res.json()
      setState(data)
      setDraft((prev) => prev ?? data.config)
    } catch {
      // Backend still starting
    }
  }

  useEffect(() => {
    fetchState()
    const id = setInterval(fetchState, 1500)
    return () => clearInterval(id)
  }, [])

  const applyConfig = async (cfg: StrategyConfig) => {
    setSaving(true)
    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg),
      })
      if (res.ok) {
        const updated: StrategyConfig = await res.json()
        setDraft(updated)
        await fetchState()
      }
    } finally {
      setSaving(false)
    }
  }

  const toggleKillSwitch = async () => {
    const res = await fetch('/api/kill-switch', { method: 'POST' })
    if (res.ok) {
      const data = await res.json()
      setDraft((prev) => (prev ? { ...prev, kill_switch: data.kill_switch } : prev))
      await fetchState()
    }
  }

  const resetSim = async () => {
    await fetch('/api/reset-sim', { method: 'POST' })
    await fetchState()
  }

  if (!state || !draft) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex items-center gap-3">
          <RefreshCw className="w-5 h-5 animate-spin text-emerald-400" />
          <span>Connecting to Chartovix Scalper Bridge...</span>
        </div>
      </div>
    )
  }

  const ddProgress = Math.min(100, (state.daily_drawdown_pct / state.config.max_daily_loss_pct) * 100)

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <TrendingUp className="w-6 h-6 text-emerald-400" />
            <h1 className="text-xl font-bold tracking-tight">Chartovix Scalper — MT5 Control Center</h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                state.mode === 'LIVE_MT5'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}
            >
              {state.mode === 'LIVE_MT5' ? 'LIVE MT5 CONNECTED' : 'PAPER SIMULATOR'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Multi-Strategy Forex &amp; Gold (XAUUSD) Scalping System · Heartbeat: {state.last_heartbeat ?? '—'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={resetSim}
            className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium flex items-center gap-1.5 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reset Paper Account
          </button>
          <button
            onClick={toggleKillSwitch}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
              state.config.kill_switch
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-rose-600 hover:bg-rose-500 text-white'
            }`}
          >
            <Power className="w-4 h-4" />
            {state.config.kill_switch ? 'Resume Bot' : 'Emergency Kill Switch'}
          </button>
        </div>
      </header>

      {state.daily_loss_hit && (
        <div className="bg-rose-500/15 border border-rose-500/40 rounded-xl p-4 flex items-center gap-3 text-rose-200 text-sm">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <span>
            <strong>Daily Loss Limit Triggered ({state.config.max_daily_loss_pct}%).</strong> All positions were
            closed automatically. Trading is halted until the next UTC session or account reset.
          </span>
        </div>
      )}

      {/* KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>Account Equity</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold mt-1">${state.equity.toLocaleString()}</div>
          <div className="text-xs text-slate-400 mt-1">Balance: ${state.balance.toLocaleString()}</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>Daily P&amp;L</span>
            <ShieldCheck className="w-4 h-4 text-sky-400" />
          </div>
          <div
            className={`text-2xl font-bold mt-1 ${
              state.daily_pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {state.daily_pnl >= 0 ? '+' : ''}${state.daily_pnl.toFixed(2)}
          </div>
          <div className="mt-2">
            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
              <span>Drawdown: {state.daily_drawdown_pct}%</span>
              <span>Limit: {state.config.max_daily_loss_pct}%</span>
            </div>
            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full ${ddProgress > 75 ? 'bg-rose-500' : 'bg-emerald-500'}`}
                style={{ width: `${ddProgress}%` }}
              />
            </div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>Win Rate / PF</span>
            <BarChart3 className="w-4 h-4 text-violet-400" />
          </div>
          <div className="text-2xl font-bold mt-1">{state.win_rate}%</div>
          <div className="text-xs text-slate-400 mt-1">
            PF: {state.profit_factor} · {state.total_trades} closed trades
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>{state.config.symbol} Live Price</span>
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
              {state.config.timeframe}
            </span>
          </div>
          <div className="text-2xl font-bold mt-1 font-mono">{state.current_price}</div>
          <div className="text-xs text-slate-400 mt-1">
            Spread: <span className={state.spread_points > state.config.max_spread_points ? 'text-rose-400' : 'text-emerald-400'}>{state.spread_points} pts</span> (max {state.config.max_spread_points})
          </div>
        </div>
      </section>

      {/* Main Grid: Equity Curve + Strategy Controls */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm">Real-Time Equity Curve</h2>
            <span className="text-xs text-slate-400">
              Active: <strong className="text-slate-200">{STRATEGY_INFO[state.config.strategy].label}</strong>
            </span>
          </div>
          <EquityChart points={state.equity_curve} />

          {/* Open Positions */}
          <div className="pt-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Open Positions ({state.positions.length} / {state.config.max_open_positions})
            </h3>
            {state.positions.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-800 rounded-lg">
                No open positions — waiting for next confluence signal.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2">Ticket</th>
                      <th>Symbol</th>
                      <th>Side</th>
                      <th>Lots</th>
                      <th>Open</th>
                      <th>SL / TP</th>
                      <th className="text-right">P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {state.positions.map((p) => (
                      <tr key={p.ticket}>
                        <td className="py-2 font-mono text-slate-400">#{p.ticket}</td>
                        <td className="font-semibold">{p.symbol}</td>
                        <td>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              p.side === 'BUY'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {p.side}
                          </span>
                        </td>
                        <td>{p.lots}</td>
                        <td className="font-mono">{p.open_price}</td>
                        <td className="font-mono text-slate-400">
                          {p.sl} / {p.tp}
                        </td>
                        <td
                          className={`text-right font-mono font-semibold ${
                            p.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {p.pnl >= 0 ? '+' : ''}${p.pnl.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Strategy & Risk Config Panel */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-400" />
            <h2 className="font-semibold text-sm">Strategy &amp; Risk Engine</h2>
          </div>

          <div className="space-y-2">
            <label className="text-xs text-slate-400">Strategy Preset</label>
            <div className="space-y-1.5">
              {(Object.keys(STRATEGY_INFO) as StrategyMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setDraft({ ...draft, strategy: mode })}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs transition ${
                    draft.strategy === mode
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                      : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="font-semibold">{STRATEGY_INFO[mode].label}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{STRATEGY_INFO[mode].desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">Symbol</label>
              <select
                value={draft.symbol}
                onChange={(e) => setDraft({ ...draft, symbol: e.target.value })}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5"
              >
                {SYMBOLS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Risk / Trade (%)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="5"
                value={draft.risk_percent}
                onChange={(e) => setDraft({ ...draft, risk_percent: parseFloat(e.target.value) || 0.5 })}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Daily Loss Limit (%)</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="15"
                value={draft.max_daily_loss_pct}
                onChange={(e) => setDraft({ ...draft, max_daily_loss_pct: parseFloat(e.target.value) || 3.0 })}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">Max Spread (pts)</label>
              <input
                type="number"
                step="5"
                min="5"
                max="200"
                value={draft.max_spread_points}
                onChange={(e) => setDraft({ ...draft, max_spread_points: parseInt(e.target.value, 10) || 35 })}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.use_break_even}
                onChange={(e) => setDraft({ ...draft, use_break_even: e.target.checked })}
                className="accent-emerald-500"
              />
              <span>Break-Even Lock</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.use_trailing_stop}
                onChange={(e) => setDraft({ ...draft, use_trailing_stop: e.target.checked })}
                className="accent-emerald-500"
              />
              <span>ATR Trailing Stop</span>
            </label>
          </div>

          <button
            onClick={() => applyConfig(draft)}
            disabled={saving}
            className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold transition"
          >
            {saving ? 'Syncing...' : 'Apply & Sync to MT5'}
          </button>
        </div>
      </section>

      {/* Trade History */}
      <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        <h2 className="font-semibold text-sm mb-3">Recent Closed Trades</h2>
        {state.history.length === 0 ? (
          <div className="text-xs text-slate-500 py-4 text-center">No closed trades yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2">Time</th>
                  <th>Ticket</th>
                  <th>Symbol</th>
                  <th>Side</th>
                  <th>Strategy</th>
                  <th>Exit Reason</th>
                  <th className="text-right">P&amp;L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {state.history.slice(0, 10).map((t) => (
                  <tr key={`${t.ticket}-${t.closed_at}`}>
                    <td className="py-2 text-slate-400">{t.closed_at}</td>
                    <td className="font-mono text-slate-400">#{t.ticket}</td>
                    <td className="font-semibold">{t.symbol}</td>
                    <td className={t.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}>{t.side}</td>
                    <td className="text-slate-300">{t.strategy}</td>
                    <td className="text-slate-400">{t.reason}</td>
                    <td
                      className={`text-right font-mono font-semibold ${
                        t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {t.pnl >= 0 ? '+' : ''}${t.pnl.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
