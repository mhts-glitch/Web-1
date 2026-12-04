from typing import List, Literal, Optional
from pydantic import BaseModel, Field


StrategyMode = Literal["EMA_PULLBACK", "SESSION_BREAKOUT", "MEAN_REVERSION"]


class StrategyConfig(BaseModel):
    strategy: StrategyMode = "EMA_PULLBACK"
    symbol: str = "XAUUSD"
    timeframe: str = "M5"
    risk_percent: float = Field(0.5, ge=0.1, le=5.0)
    max_daily_loss_pct: float = Field(3.0, ge=0.5, le=15.0)
    max_open_positions: int = Field(2, ge=1, le=10)
    max_spread_points: int = Field(35, ge=5, le=200)
    session_filter_enabled: bool = True
    session_start_utc: int = Field(12, ge=0, le=23)
    session_end_utc: int = Field(20, ge=0, le=23)
    sl_atr_multiplier: float = Field(1.5, ge=0.5, le=5.0)
    tp_atr_multiplier: float = Field(2.2, ge=0.5, le=8.0)
    use_break_even: bool = True
    use_trailing_stop: bool = True
    kill_switch: bool = False


class Position(BaseModel):
    ticket: int
    symbol: str
    side: Literal["BUY", "SELL"]
    lots: float
    open_price: float
    current_price: float
    sl: float
    tp: float
    pnl: float
    strategy: str
    opened_at: str


class TradeRecord(BaseModel):
    ticket: int
    symbol: str
    side: Literal["BUY", "SELL"]
    lots: float
    open_price: float
    close_price: float
    pnl: float
    strategy: str
    reason: str
    closed_at: str


class EquityPoint(BaseModel):
    time: str
    equity: float
    balance: float


class TelemetryPayload(BaseModel):
    symbol: str
    balance: float
    equity: float
    daily_pnl: float
    open_positions: int
    spread_points: int
    strategy: str
    daily_loss_hit: bool = False
    kill_switch: bool = False


class DashboardState(BaseModel):
    mode: Literal["SIMULATOR", "LIVE_MT5"]
    connected: bool
    last_heartbeat: Optional[str]
    balance: float
    equity: float
    day_start_equity: float
    daily_pnl: float
    daily_drawdown_pct: float
    daily_loss_hit: bool
    win_rate: float
    total_trades: int
    profit_factor: float
    spread_points: int
    current_price: float
    config: StrategyConfig
    positions: List[Position]
    history: List[TradeRecord]
    equity_curve: List[EquityPoint]
