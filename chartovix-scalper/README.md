# Chartovix Scalper — Open Multi-Strategy MT5 Forex & Gold Scalping System

An inspectable, production-grade **MetaTrader 5 (MT5)** Forex & Gold (`XAUUSD`) scalping system modeled on the architecture advertised by [Chartovix](https://www.chartovix.com/):

- **24/7 Automated MT5 Execution** (`mt5/ChartovixScalper.mq5`) with NY Session Gold (`XAUUSD`) optimization
- **Multi-Strategy Engine** (3 selectable presets: EMA Pullback Momentum, Session Range Breakout, Mean Reversion)
- **Strict Risk & Drawdown Protection** (Dynamic % risk lot sizing, hard Daily Loss Limit, Max Spread filter, ATR volatility filter, Break-Even & Trailing Stop, Emergency Kill Switch)
- **FastAPI Telemetry Bridge + Paper Simulator** (`backend/`)
- **Real-Time Web Dashboard** (`dashboard/`) for live monitoring and parameter control

---

## 1. Inspection of Chartovix (`chartovix.com`)

A direct inspection of `https://www.chartovix.com/` shows:
- **Publicly disclosed architecture**: MetaTrader 5 integration (brokers such as Exness), 24/7 automated profit scalping across 5+ pairs with optimal performance during the **New York session for Gold (`XAUUSD`)**, per-trade risk controls, daily loss limits, customizable settings, and a responsive web dashboard.
- **Not publicly disclosed**: Chartovix is a closed-source commercial product sold via WhatsApp; it does not publish its proprietary entry/exit formula or verified live trade logs on its website.

This repository provides a **transparent, fully inspectable, and customizable** implementation of that exact architecture so you can audit every line of entry, exit, and risk logic and backtest it tick-by-tick in the MT5 Strategy Tester.

---

## 2. How the Scalping System Trades

### Risk & Safety Engine (Always Active Across All Presets)
1. **Dynamic Position Sizing**: Calculates lot size from `InpRiskPercent` (% of current equity) divided by the ATR stop-loss distance.
2. **Hard Daily Loss Limit**: Records UTC day-start equity. If drawdown reaches `InpMaxDailyLossPct` (default `3.0%`), all open positions are closed immediately and trading halts until the next UTC day.
3. **Session Timing Filter**: Restricts entries to high-liquidity hours (default `12:00–20:00 UTC` for NY Gold volatility).
4. **Spread & ATR Volatility Filters**: Blocks entries during spread spikes (`> InpMaxSpreadPoints`), dead markets (`ATR < InpMinAtrPoints`), or extreme news spikes (`ATR > InpMaxAtrPoints`).
5. **Trade Management**: Moves Stop Loss to Break-Even at `1.0x ATR` profit and trails price using an ATR trailing stop (`0.8x ATR`).

### Selectable Strategy Presets
| Preset | Entry Logic | Best Market Regime |
| :--- | :--- | :--- |
| **`EMA_PULLBACK`** | Higher-timeframe (M15) EMA 50 > EMA 200 trend filter + M5 EMA 8/13/21 fan + pullback candle rejection + RSI confirmation | Trending NY Session Gold (`XAUUSD`) & majors |
| **`SESSION_BREAKOUT`** | Close outside the prior N-bar range high/low with candle body > `0.4x ATR` and RSI momentum | London / New York open volatility expansion |
| **`MEAN_REVERSION`** | Price pierces Bollinger Band (20, 2.0) outer band and closes back inside with RSI extreme (`< 32` / `> 68`) | Range-bound / mean-reverting sessions |

---

## 3. Quick Start

### A. Run the FastAPI Bridge & Simulator
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

### B. Run the Real-Time Web Dashboard
```bash
cd dashboard
npm install
npm run dev
```
Open `http://localhost:5173`. In the absence of a live MT5 terminal, the built-in paper simulator runs automatically so you can test strategy presets, daily loss limits, and the kill switch live.

### C. Compile & Attach the MetaTrader 5 Expert Advisor
1. Copy `mt5/ChartovixScalper.mq5` into your MT5 `MQL5/Experts/` folder.
2. Open **MetaEditor** (`F4` in MT5) and click **Compile** (`F7`).
3. In MT5, go to **Tools → Options → Expert Advisors**, enable **Allow Algorithmic Trading** and **Allow WebRequest for listed URL**, and add `http://127.0.0.1:8000` (or your hosted backend URL).
4. Attach `ChartovixScalper` to an `XAUUSD` **M5** chart and load `mt5/ChartovixScalper_NY_Gold.set`.

---

## 4. Push as a Standalone GitHub Repository

```bash
cd chartovix-scalper
git init -b main
git add .
git commit -m "Initial commit: Chartovix Scalper MT5 EA + FastAPI Bridge + Web Dashboard"
git remote add origin https://github.com/<your-username>/chartovix-scalper.git
git push -u origin main
```

> **Disclaimer**: Trading Forex and Gold (CFDs) involves substantial risk of loss. Always backtest thoroughly in the MT5 Strategy Tester and forward-test on a demo account before risking live capital.
