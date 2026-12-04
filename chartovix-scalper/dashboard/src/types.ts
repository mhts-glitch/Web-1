export type StrategyMode = 'EMA_PULLBACK' | 'SESSION_BREAKOUT' | 'MEAN_REVERSION'

export interface StrategyConfig {
  strategy: StrategyMode
  symbol: string
  timeframe: string
  risk_percent: number
  max_daily_loss_pct: number
  max_open_positions: number
  max_spread_points: number
  session_filter_enabled: boolean
  session_start_utc: number
  session_end_utc: number
  sl_atr_multiplier: number
  tp_atr_multiplier: number
  use_break_even: boolean
  use_trailing_stop: boolean
  kill_switch: boolean
}

export interface Position {
  ticket: number
  symbol: string
  side: 'BUY' | 'SELL'
  lots: number
  open_price: number
  current_price: number
  sl: number
  tp: number
  pnl: number
  strategy: string
  opened_at: string
}

export interface TradeRecord {
  ticket: number
  symbol: string
  side: 'BUY' | 'SELL'
  lots: number
  open_price: number
  close_price: number
  pnl: number
  strategy: string
  reason: string
  closed_at: string
}

export interface EquityPoint {
  time: string
  equity: number
  balance: number
}

export interface DashboardState {
  mode: 'SIMULATOR' | 'LIVE_MT5'
  connected: boolean
  last_heartbeat: string | null
  balance: number
  equity: number
  day_start_equity: number
  daily_pnl: number
  daily_drawdown_pct: number
  daily_loss_hit: boolean
  win_rate: number
  total_trades: number
  profit_factor: number
  spread_points: number
  current_price: number
  config: StrategyConfig
  positions: Position[]
  history: TradeRecord[]
  equity_curve: EquityPoint[]
}
