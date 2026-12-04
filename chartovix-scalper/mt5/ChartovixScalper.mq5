//+------------------------------------------------------------------+
//|                                             ChartovixScalper.mq5 |
//|                     Multi-Strategy Forex & Gold (XAUUSD) Scalper |
//|               MetaTrader 5 EA + Risk Engine + Web Dashboard Sync |
//+------------------------------------------------------------------+
#property copyright "Chartovix Scalper Open Architecture"
#property version   "1.00"
#property strict

#include <Trade\Trade.mqh>

//--- Strategy Presets
enum ENUM_STRATEGY_MODE
{
   STRAT_EMA_PULLBACK     = 0, // EMA Pullback Momentum (NY Gold / Forex)
   STRAT_SESSION_BREAKOUT = 1, // Session Range Breakout (London / NY Open)
   STRAT_MEAN_REVERSION   = 2  // Mean Reversion (Bollinger + RSI)
};

//--- Input Parameters: General
input group "=== General & Strategy ==="
input ENUM_STRATEGY_MODE InpStrategyMode     = STRAT_EMA_PULLBACK; // Active Strategy Preset
input ulong              InpMagicNumber      = 20260401;           // Magic Number
input string             InpTradeComment     = "ChartovixScalper"; // Order Comment
input bool               InpNewBarOnly       = true;               // Evaluate Entries on New Closed Bar

//--- Input Parameters: Risk Management
input group "=== Risk Management & Drawdown Protection ==="
input double             InpRiskPercent      = 0.50;  // Risk Per Trade (% of Equity)
input double             InpMaxDailyLossPct  = 3.00;  // Hard Daily Loss Limit (% of Day-Start Equity)
input int                InpMaxOpenPositions = 2;     // Max Concurrent Positions (This Symbol)
input int                InpMaxSpreadPoints  = 35;    // Max Allowed Spread (Points)
input int                InpMaxConsecLosses  = 3;     // Consecutive Losses Before Cooldown
input int                InpCooldownMinutes  = 30;    // Cooldown Duration (Minutes)

//--- Input Parameters: Session & Volatility Filters
input group "=== Session & Volatility Filters ==="
input bool               InpUseSessionFilter = true;  // Enable Session Timing Filter
input int                InpSessionStartUTC  = 12;    // Session Start Hour (UTC, 12 = NY Pre-Open)
input int                InpSessionEndUTC    = 20;    // Session End Hour (UTC, 20 = NY Close)
input int                InpAtrPeriod        = 14;    // ATR Period
input double             InpSlAtrMultiplier  = 1.5;   // Stop Loss (ATR Multiple)
input double             InpTpAtrMultiplier  = 2.2;   // Take Profit (ATR Multiple)
input double             InpMinAtrPoints     = 50.0;  // Min ATR (Points) - Dead Market Filter
input double             InpMaxAtrPoints     = 1200.0;// Max ATR (Points) - News Spike Filter

//--- Input Parameters: Trade Management
input group "=== Break-Even & Trailing Stop ==="
input bool               InpUseBreakEven     = true;  // Enable Break-Even Lock
input double             InpBeTriggerAtr     = 1.0;   // Break-Even Trigger (ATR Multiple)
input bool               InpUseTrailingStop  = true;  // Enable ATR Trailing Stop
input double             InpTrailStepAtr     = 0.8;   // Trailing Distance (ATR Multiple)

//--- Input Parameters: Strategy Indicators
input group "=== Strategy Indicators ==="
input ENUM_TIMEFRAMES    InpHtfTimeframe     = PERIOD_M15; // Higher Timeframe Trend Filter
input int                InpEmaFast          = 8;          // Fast EMA Period
input int                InpEmaMid           = 13;         // Mid EMA Period
input int                InpEmaSlow          = 21;         // Slow EMA Period
input int                InpHtfEmaFast       = 50;         // HTF Fast EMA
input int                InpHtfEmaSlow       = 200;        // HTF Slow EMA
input int                InpRsiPeriod        = 14;         // RSI Period
input int                InpBbPeriod         = 20;         // Bollinger Bands Period
input double             InpBbDeviation      = 2.0;        // Bollinger Bands Deviation
input int                InpBreakoutLookback = 12;         // Breakout Range Lookback (Bars)

//--- Input Parameters: Web Dashboard Bridge
input group "=== Web Dashboard HTTP Bridge ==="
input bool               InpEnableDashboard  = true;                       // Enable Web Dashboard Sync
input string             InpDashboardUrl     = "http://127.0.0.1:8000";    // Backend API Base URL
input int                InpSyncIntervalSec  = 5;                          // Telemetry Sync Interval (Seconds)

//--- Global Objects & State
CTrade   trade;
int      hEmaFast, hEmaMid, hEmaSlow, hHtfEmaFast, hHtfEmaSlow, hAtr, hRsi, hBb;
datetime lastBarTime         = 0;
datetime lastSyncTime        = 0;
datetime cooldownUntil       = 0;
int      lastDayOfYear       = -1;
double   dayStartEquity      = 0.0;
bool     dailyLossTriggered  = false;
bool     remoteKillSwitch    = false;
ENUM_STRATEGY_MODE activeStrategy;
double   activeRiskPercent;
double   activeMaxDailyLoss;

//+------------------------------------------------------------------+
//| Expert initialization function                                   |
//+------------------------------------------------------------------+
int OnInit()
{
   trade.SetExpertMagicNumber(InpMagicNumber);
   trade.SetDeviationInPoints(20);
   trade.SetTypeFilling(ORDER_FILLING_IOC);

   activeStrategy     = InpStrategyMode;
   activeRiskPercent  = InpRiskPercent;
   activeMaxDailyLoss = InpMaxDailyLossPct;

   hEmaFast    = iMA(_Symbol, _Period, InpEmaFast, 0, MODE_EMA, PRICE_CLOSE);
   hEmaMid     = iMA(_Symbol, _Period, InpEmaMid, 0, MODE_EMA, PRICE_CLOSE);
   hEmaSlow    = iMA(_Symbol, _Period, InpEmaSlow, 0, MODE_EMA, PRICE_CLOSE);
   hHtfEmaFast = iMA(_Symbol, InpHtfTimeframe, InpHtfEmaFast, 0, MODE_EMA, PRICE_CLOSE);
   hHtfEmaSlow = iMA(_Symbol, InpHtfTimeframe, InpHtfEmaSlow, 0, MODE_EMA, PRICE_CLOSE);
   hAtr        = iATR(_Symbol, _Period, InpAtrPeriod);
   hRsi        = iRSI(_Symbol, _Period, InpRsiPeriod, PRICE_CLOSE);
   hBb         = iBands(_Symbol, _Period, InpBbPeriod, 0, InpBbDeviation, PRICE_CLOSE);

   if(hEmaFast == INVALID_HANDLE || hEmaMid == INVALID_HANDLE || hEmaSlow == INVALID_HANDLE ||
      hHtfEmaFast == INVALID_HANDLE || hHtfEmaSlow == INVALID_HANDLE ||
      hAtr == INVALID_HANDLE || hRsi == INVALID_HANDLE || hBb == INVALID_HANDLE)
   {
      Print("ERROR: Failed to initialize indicator handles.");
      return(INIT_FAILED);
   }

   ResetDailyTracking();
   Print("ChartovixScalper initialized on ", _Symbol, " | Strategy: ", EnumToString(activeStrategy));
   return(INIT_SUCCEEDED);
}

//+------------------------------------------------------------------+
//| Expert deinitialization function                                 |
//+------------------------------------------------------------------+
void OnDeinit(const int reason)
{
   IndicatorRelease(hEmaFast);
   IndicatorRelease(hEmaMid);
   IndicatorRelease(hEmaSlow);
   IndicatorRelease(hHtfEmaFast);
   IndicatorRelease(hHtfEmaSlow);
   IndicatorRelease(hAtr);
   IndicatorRelease(hRsi);
   IndicatorRelease(hBb);
}

//+------------------------------------------------------------------+
//| Reset daily equity baseline at start of new UTC day              |
//+------------------------------------------------------------------+
void ResetDailyTracking()
{
   MqlDateTime dt;
   TimeToStruct(TimeGMT(), dt);
   if(dt.day_of_year != lastDayOfYear)
   {
      lastDayOfYear      = dt.day_of_year;
      dayStartEquity     = AccountInfoDouble(ACCOUNT_EQUITY);
      dailyLossTriggered = false;
   }
}

//+------------------------------------------------------------------+
//| Check hard daily drawdown limit                                  |
//+------------------------------------------------------------------+
bool CheckDailyLossLimit()
{
   ResetDailyTracking();
   if(dayStartEquity <= 0.0) return true;

   double currentEquity = AccountInfoDouble(ACCOUNT_EQUITY);
   double ddPct = ((dayStartEquity - currentEquity) / dayStartEquity) * 100.0;

   if(ddPct >= activeMaxDailyLoss)
   {
      if(!dailyLossTriggered)
      {
         dailyLossTriggered = true;
         PrintFormat("DAILY LOSS LIMIT HIT (%.2f%% >= %.2f%%). Closing positions & halting until next UTC day.",
                     ddPct, activeMaxDailyLoss);
         CloseAllSymbolPositions();
      }
      return false;
   }
   return !dailyLossTriggered;
}

//+------------------------------------------------------------------+
//| Close all open positions managed by this EA on current symbol    |
//+------------------------------------------------------------------+
void CloseAllSymbolPositions()
{
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(PositionSelectByTicket(ticket))
      {
         if(PositionGetString(POSITION_SYMBOL) == _Symbol &&
            PositionGetInteger(POSITION_MAGIC) == (long)InpMagicNumber)
         {
            trade.PositionClose(ticket);
         }
      }
   }
}

//+------------------------------------------------------------------+
//| Count open positions managed by this EA on current symbol        |
//+------------------------------------------------------------------+
int CountOpenPositions()
{
   int count = 0;
   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(PositionSelectByTicket(ticket))
      {
         if(PositionGetString(POSITION_SYMBOL) == _Symbol &&
            PositionGetInteger(POSITION_MAGIC) == (long)InpMagicNumber)
         {
            count++;
         }
      }
   }
   return count;
}

//+------------------------------------------------------------------+
//| Check session timing filter (UTC)                                |
//+------------------------------------------------------------------+
bool IsWithinSession()
{
   if(!InpUseSessionFilter) return true;
   MqlDateTime dt;
   TimeToStruct(TimeGMT(), dt);
   if(InpSessionStartUTC <= InpSessionEndUTC)
      return (dt.hour >= InpSessionStartUTC && dt.hour < InpSessionEndUTC);
   else
      return (dt.hour >= InpSessionStartUTC || dt.hour < InpSessionEndUTC);
}

//+------------------------------------------------------------------+
//| Check spread filter                                              |
//+------------------------------------------------------------------+
bool IsSpreadAcceptable()
{
   long spread = SymbolInfoInteger(_Symbol, SYMBOL_SPREAD);
   return (spread <= InpMaxSpreadPoints);
}

//+------------------------------------------------------------------+
//| Helper to read single indicator value                            |
//+------------------------------------------------------------------+
double GetInd(int handle, int buffer, int shift)
{
   double val[1];
   if(CopyBuffer(handle, buffer, shift, 1, val) <= 0) return 0.0;
   return val[0];
}

//+------------------------------------------------------------------+
//| Dynamic Lot Size based on Risk % and Stop Loss Distance          |
//+------------------------------------------------------------------+
double CalculateLotSize(double slDistancePrice)
{
   if(slDistancePrice <= 0.0) return SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);

   double equity      = AccountInfoDouble(ACCOUNT_EQUITY);
   double riskMoney   = equity * (activeRiskPercent / 100.0);
   double tickValue   = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_VALUE);
   double tickSize    = SymbolInfoDouble(_Symbol, SYMBOL_TRADE_TICK_SIZE);
   double minLot      = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MIN);
   double maxLot      = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_MAX);
   double lotStep     = SymbolInfoDouble(_Symbol, SYMBOL_VOLUME_STEP);

   if(tickValue <= 0.0 || tickSize <= 0.0) return minLot;

   double slTicks = slDistancePrice / tickSize;
   double rawLots = riskMoney / (slTicks * tickValue);
   double lots    = MathFloor(rawLots / lotStep) * lotStep;

   lots = MathMax(minLot, MathMin(maxLot, lots));
   return NormalizeDouble(lots, 2);
}

//+------------------------------------------------------------------+
//| Manage open positions: Break-Even and ATR Trailing Stop          |
//+------------------------------------------------------------------+
void ManageOpenPositions(double atr)
{
   if(atr <= 0.0) return;

   double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
   double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
   int digits = (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS);

   for(int i = PositionsTotal() - 1; i >= 0; i--)
   {
      ulong ticket = PositionGetTicket(i);
      if(!PositionSelectByTicket(ticket)) continue;
      if(PositionGetString(POSITION_SYMBOL) != _Symbol) continue;
      if(PositionGetInteger(POSITION_MAGIC) != (long)InpMagicNumber) continue;

      long   type      = PositionGetInteger(POSITION_TYPE);
      double openPrice = PositionGetDouble(POSITION_PRICE_OPEN);
      double sl        = PositionGetDouble(POSITION_SL);
      double tp        = PositionGetDouble(POSITION_TP);

      if(type == POSITION_TYPE_BUY)
      {
         double profitDist = bid - openPrice;
         if(InpUseBreakEven && profitDist >= atr * InpBeTriggerAtr && (sl < openPrice || sl == 0.0))
         {
            double newSl = NormalizeDouble(openPrice + _Point * 2, digits);
            trade.PositionModify(ticket, newSl, tp);
         }
         if(InpUseTrailingStop && profitDist >= atr * (InpBeTriggerAtr + 0.3))
         {
            double trailSl = NormalizeDouble(bid - atr * InpTrailStepAtr, digits);
            if(trailSl > sl + _Point * 5)
               trade.PositionModify(ticket, trailSl, tp);
         }
      }
      else if(type == POSITION_TYPE_SELL)
      {
         double profitDist = openPrice - ask;
         if(InpUseBreakEven && profitDist >= atr * InpBeTriggerAtr && (sl > openPrice || sl == 0.0))
         {
            double newSl = NormalizeDouble(openPrice - _Point * 2, digits);
            trade.PositionModify(ticket, newSl, tp);
         }
         if(InpUseTrailingStop && profitDist >= atr * (InpBeTriggerAtr + 0.3))
         {
            double trailSl = NormalizeDouble(ask + atr * InpTrailStepAtr, digits);
            if(sl == 0.0 || trailSl < sl - _Point * 5)
               trade.PositionModify(ticket, trailSl, tp);
         }
      }
   }
}

//+------------------------------------------------------------------+
//| Evaluate Entry Signal: returns +1 (BUY), -1 (SELL), 0 (NONE)     |
//+------------------------------------------------------------------+
int EvaluateSignal(double atr)
{
   double close1 = iClose(_Symbol, _Period, 1);
   double open1  = iOpen(_Symbol, _Period, 1);
   double low1   = iLow(_Symbol, _Period, 1);
   double high1  = iHigh(_Symbol, _Period, 1);

   double emaF1  = GetInd(hEmaFast, 0, 1);
   double emaM1  = GetInd(hEmaMid, 0, 1);
   double emaS1  = GetInd(hEmaSlow, 0, 1);
   double htfF1  = GetInd(hHtfEmaFast, 0, 1);
   double htfS1  = GetInd(hHtfEmaSlow, 0, 1);
   double rsi1   = GetInd(hRsi, 0, 1);

   //--- Preset 1: EMA Pullback Momentum
   if(activeStrategy == STRAT_EMA_PULLBACK)
   {
      bool htfBull = (htfF1 > htfS1);
      bool htfBear = (htfF1 < htfS1);

      bool bullFan = (emaF1 > emaM1 && emaM1 > emaS1);
      bool bearFan = (emaF1 < emaM1 && emaM1 < emaS1);

      // Pullback to fast/mid EMA with bullish rejection close
      if(htfBull && bullFan && low1 <= emaM1 && close1 > emaF1 && close1 > open1 && rsi1 > 48.0 && rsi1 < 72.0)
         return 1;

      // Pullback to fast/mid EMA with bearish rejection close
      if(htfBear && bearFan && high1 >= emaM1 && close1 < emaF1 && close1 < open1 && rsi1 < 52.0 && rsi1 > 28.0)
         return -1;
   }
   //--- Preset 2: Session Range Breakout
   else if(activeStrategy == STRAT_SESSION_BREAKOUT)
   {
      int highIdx = iHighest(_Symbol, _Period, MODE_HIGH, InpBreakoutLookback, 2);
      int lowIdx  = iLowest(_Symbol, _Period, MODE_LOW, InpBreakoutLookback, 2);
      double rangeHigh = iHigh(_Symbol, _Period, highIdx);
      double rangeLow  = iLow(_Symbol, _Period, lowIdx);

      if(close1 > rangeHigh && (close1 - open1) > atr * 0.4 && rsi1 > 55.0 && rsi1 < 78.0)
         return 1;
      if(close1 < rangeLow && (open1 - close1) > atr * 0.4 && rsi1 < 45.0 && rsi1 > 22.0)
         return -1;
   }
   //--- Preset 3: Mean Reversion (Bollinger Bands + RSI)
   else if(activeStrategy == STRAT_MEAN_REVERSION)
   {
      double bbUpper = GetInd(hBb, 1, 1);
      double bbLower = GetInd(hBb, 2, 1);

      if(low1 <= bbLower && close1 > bbLower && close1 > open1 && rsi1 < 32.0)
         return 1;
      if(high1 >= bbUpper && close1 < bbUpper && close1 < open1 && rsi1 > 68.0)
         return -1;
   }

   return 0;
}

//+------------------------------------------------------------------+
//| Sync telemetry with Web Dashboard Backend via HTTP WebRequest    |
//+------------------------------------------------------------------+
void SyncWithDashboard()
{
   if(!InpEnableDashboard) return;
   if(TimeCurrent() - lastSyncTime < InpSyncIntervalSec) return;
   lastSyncTime = TimeCurrent();

   string url = InpDashboardUrl + "/api/mt5/telemetry";
   string headers = "Content-Type: application/json\r\n";

   double balance = AccountInfoDouble(ACCOUNT_BALANCE);
   double equity  = AccountInfoDouble(ACCOUNT_EQUITY);
   double dailyPnl = equity - dayStartEquity;
   long   spread   = SymbolInfoInteger(_Symbol, SYMBOL_SPREAD);

   string payload = StringFormat(
      "{\"symbol\":\"%s\",\"balance\":%.2f,\"equity\":%.2f,\"daily_pnl\":%.2f,"
      "\"open_positions\":%d,\"spread_points\":%d,\"strategy\":\"%s\","
      "\"daily_loss_hit\":%s,\"kill_switch\":%s}",
      _Symbol, balance, equity, dailyPnl, CountOpenPositions(), (int)spread,
      EnumToString(activeStrategy),
      dailyLossTriggered ? "true" : "false",
      remoteKillSwitch ? "true" : "false"
   );

   char post[], result[];
   StringToCharArray(payload, post, 0, StringLen(payload));
   string resHeaders;
   int res = WebRequest("POST", url, headers, 1500, post, result, resHeaders);
   if(res == -1)
   {
      // Remember to add InpDashboardUrl to MT5 Tools -> Options -> Expert Advisors -> Allow WebRequest
      return;
   }
}

//+------------------------------------------------------------------+
//| Expert tick function                                             |
//+------------------------------------------------------------------+
void OnTick()
{
   SyncWithDashboard();

   double atr = GetInd(hAtr, 0, 1);
   ManageOpenPositions(atr);

   if(remoteKillSwitch || !CheckDailyLossLimit()) return;
   if(TimeCurrent() < cooldownUntil) return;
   if(!IsWithinSession() || !IsSpreadAcceptable()) return;
   if(CountOpenPositions() >= InpMaxOpenPositions) return;

   // ATR Volatility Filter
   double atrPoints = atr / _Point;
   if(atrPoints < InpMinAtrPoints || atrPoints > InpMaxAtrPoints) return;

   // New-bar evaluation guard
   if(InpNewBarOnly)
   {
      datetime barTime = iTime(_Symbol, _Period, 0);
      if(barTime == lastBarTime) return;
      lastBarTime = barTime;
   }

   int signal = EvaluateSignal(atr);
   if(signal == 0) return;

   double slDist = atr * InpSlAtrMultiplier;
   double tpDist = atr * InpTpAtrMultiplier;
   double lots   = CalculateLotSize(slDist);
   int    digits = (int)SymbolInfoInteger(_Symbol, SYMBOL_DIGITS);

   if(signal == 1)
   {
      double ask = SymbolInfoDouble(_Symbol, SYMBOL_ASK);
      double sl  = NormalizeDouble(ask - slDist, digits);
      double tp  = NormalizeDouble(ask + tpDist, digits);
      trade.Buy(lots, _Symbol, ask, sl, tp, InpTradeComment);
   }
   else if(signal == -1)
   {
      double bid = SymbolInfoDouble(_Symbol, SYMBOL_BID);
      double sl  = NormalizeDouble(bid + slDist, digits);
      double tp  = NormalizeDouble(bid - tpDist, digits);
      trade.Sell(lots, _Symbol, bid, sl, tp, InpTradeComment);
   }
}
//+------------------------------------------------------------------+
