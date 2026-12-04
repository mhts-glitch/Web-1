import math
import random
from datetime import datetime, timezone
from typing import List

from models import DashboardState, EquityPoint, Position, StrategyConfig, TradeRecord


SYMBOL_BASE_PRICES = {
    "XAUUSD": 2650.00,
    "EURUSD": 1.0850,
    "GBPUSD": 1.2720,
    "USDJPY": 152.40,
    "US30": 43850.0,
}

SYMBOL_TICK_SCALE = {
    "XAUUSD": 0.45,
    "EURUSD": 0.00018,
    "GBPUSD": 0.00022,
    "USDJPY": 0.025,
    "US30": 6.5,
}


class ScalpingSimulator:
    """Realistic tick-driven multi-strategy scalping simulator for live dashboard inspection."""

    def __init__(self) -> None:
        self.config = StrategyConfig()
        self.reset()

    def reset(self) -> None:
        self.balance = 10000.0
        self.day_start_equity = 10000.0
        self.daily_loss_hit = False
        self.ticket_seq = 100400
        self.positions: List[Position] = []
        self.history: List[TradeRecord] = []
        self.price = SYMBOL_BASE_PRICES.get(self.config.symbol, 2650.0)
        self.prices_window: List[float] = [self.price for _ in range(30)]
        self.spread_points = 18
        now = datetime.now(timezone.utc).strftime("%H:%M:%S")
        self.equity_curve: List[EquityPoint] = [
            EquityPoint(time=now, equity=self.balance, balance=self.balance)
        ]

    def update_config(self, new_cfg: StrategyConfig) -> None:
        symbol_changed = new_cfg.symbol != self.config.symbol
        self.config = new_cfg
        if symbol_changed:
            self.price = SYMBOL_BASE_PRICES.get(new_cfg.symbol, 2650.0)
            self.prices_window = [self.price for _ in range(30)]
        if new_cfg.kill_switch:
            self._close_all_positions("Kill Switch")

    def _close_all_positions(self, reason: str) -> None:
        now = datetime.now(timezone.utc).strftime("%H:%M:%S")
        for pos in list(self.positions):
            self.balance = round(self.balance + pos.pnl, 2)
            self.history.insert(
                0,
                TradeRecord(
                    ticket=pos.ticket,
                    symbol=pos.symbol,
                    side=pos.side,
                    lots=pos.lots,
                    open_price=pos.open_price,
                    close_price=pos.current_price,
                    pnl=round(pos.pnl, 2),
                    strategy=pos.strategy,
                    reason=reason,
                    closed_at=now,
                ),
            )
        self.positions.clear()
        self.history = self.history[:50]

    def step(self) -> None:
        scale = SYMBOL_TICK_SCALE.get(self.config.symbol, 0.45)
        drift = random.gauss(0.0, scale)
        self.price = round(self.price + drift, 5 if self.price < 10 else 2)
        self.prices_window.append(self.price)
        if len(self.prices_window) > 60:
            self.prices_window.pop(0)

        self.spread_points = max(8, min(48, int(16 + random.gauss(2, 6))))
        now = datetime.now(timezone.utc).strftime("%H:%M:%S")

        # Update open positions & check SL/TP/Trailing
        atr = max(scale * 2.5, (max(self.prices_window[-14:]) - min(self.prices_window[-14:])) / 3.0)
        for pos in list(self.positions):
            pos.current_price = self.price
            diff = (self.price - pos.open_price) if pos.side == "BUY" else (pos.open_price - self.price)
            # Pip value approximation scaled to lot size
            point_mult = 100.0 if self.config.symbol == "XAUUSD" else (100000.0 if self.price < 10 else 10.0)
            pos.pnl = round(diff * pos.lots * point_mult, 2)

            # Break-even & trailing stop
            if self.config.use_break_even and diff >= atr * 0.9:
                if pos.side == "BUY" and pos.sl < pos.open_price:
                    pos.sl = pos.open_price
                elif pos.side == "SELL" and pos.sl > pos.open_price:
                    pos.sl = pos.open_price

            if self.config.use_trailing_stop and diff >= atr * 1.2:
                if pos.side == "BUY":
                    pos.sl = max(pos.sl, round(self.price - atr * 0.8, 2))
                else:
                    pos.sl = min(pos.sl, round(self.price + atr * 0.8, 2))

            hit_sl = (pos.side == "BUY" and self.price <= pos.sl) or (pos.side == "SELL" and self.price >= pos.sl)
            hit_tp = (pos.side == "BUY" and self.price >= pos.tp) or (pos.side == "SELL" and self.price <= pos.tp)

            if hit_sl or hit_tp:
                reason = "Take Profit" if hit_tp else "Stop Loss / Trail"
                self.balance = round(self.balance + pos.pnl, 2)
                self.history.insert(
                    0,
                    TradeRecord(
                        ticket=pos.ticket,
                        symbol=pos.symbol,
                        side=pos.side,
                        lots=pos.lots,
                        open_price=pos.open_price,
                        close_price=self.price,
                        pnl=round(pos.pnl, 2),
                        strategy=pos.strategy,
                        reason=reason,
                        closed_at=now,
                    ),
                )
                self.positions.remove(pos)
                self.history = self.history[:50]

        # Daily loss limit check
        equity = round(self.balance + sum(p.pnl for p in self.positions), 2)
        dd_pct = ((self.day_start_equity - equity) / self.day_start_equity) * 100.0 if self.day_start_equity > 0 else 0.0
        if dd_pct >= self.config.max_daily_loss_pct:
            self.daily_loss_hit = True
            self._close_all_positions("Daily Loss Limit")

        # Entry evaluation
        if (
            not self.config.kill_switch
            and not self.daily_loss_hit
            and self.spread_points <= self.config.max_spread_points
            and len(self.positions) < self.config.max_open_positions
            and random.random() < 0.22
        ):
            fast_ema = sum(self.prices_window[-8:]) / 8.0
            slow_ema = sum(self.prices_window[-21:]) / 21.0
            side = None
            if self.config.strategy == "EMA_PULLBACK":
                side = "BUY" if fast_ema >= slow_ema else "SELL"
            elif self.config.strategy == "SESSION_BREAKOUT":
                side = "BUY" if self.price >= max(self.prices_window[-10:-1]) else ("SELL" if self.price <= min(self.prices_window[-10:-1]) else None)
            elif self.config.strategy == "MEAN_REVERSION":
                mean = sum(self.prices_window[-20:]) / 20.0
                side = "BUY" if self.price < mean else "SELL"

            if side:
                sl_dist = atr * self.config.sl_atr_multiplier
                tp_dist = atr * self.config.tp_atr_multiplier
                risk_money = equity * (self.config.risk_percent / 100.0)
                lots = round(max(0.01, min(2.0, risk_money / max(1.0, sl_dist * 100.0))), 2)
                digits = 5 if self.price < 10 else 2
                sl = round(self.price - sl_dist if side == "BUY" else self.price + sl_dist, digits)
                tp = round(self.price + tp_dist if side == "BUY" else self.price - tp_dist, digits)
                self.ticket_seq += 1
                self.positions.append(
                    Position(
                        ticket=self.ticket_seq,
                        symbol=self.config.symbol,
                        side=side,
                        lots=lots,
                        open_price=self.price,
                        current_price=self.price,
                        sl=sl,
                        tp=tp,
                        pnl=0.0,
                        strategy=self.config.strategy,
                        opened_at=now,
                    )
                )

        equity = round(self.balance + sum(p.pnl for p in self.positions), 2)
        self.equity_curve.append(EquityPoint(time=now, equity=equity, balance=self.balance))
        if len(self.equity_curve) > 40:
            self.equity_curve.pop(0)

    def get_state(self) -> DashboardState:
        equity = round(self.balance + sum(p.pnl for p in self.positions), 2)
        daily_pnl = round(equity - self.day_start_equity, 2)
        dd_pct = round(max(0.0, ((self.day_start_equity - equity) / self.day_start_equity) * 100.0), 2)

        wins = [t.pnl for t in self.history if t.pnl > 0]
        losses = [abs(t.pnl) for t in self.history if t.pnl < 0]
        total = len(self.history)
        win_rate = round((len(wins) / total) * 100.0, 1) if total > 0 else 0.0
        profit_factor = round(sum(wins) / sum(losses), 2) if sum(losses) > 0 else (round(sum(wins), 2) if wins else 0.0)

        return DashboardState(
            mode="SIMULATOR",
            connected=True,
            last_heartbeat=datetime.now(timezone.utc).strftime("%H:%M:%S UTC"),
            balance=round(self.balance, 2),
            equity=equity,
            day_start_equity=round(self.day_start_equity, 2),
            daily_pnl=daily_pnl,
            daily_drawdown_pct=dd_pct,
            daily_loss_hit=self.daily_loss_hit,
            win_rate=win_rate,
            total_trades=total,
            profit_factor=profit_factor,
            spread_points=self.spread_points,
            current_price=self.price,
            config=self.config,
            positions=self.positions,
            history=self.history,
            equity_curve=self.equity_curve,
        )
