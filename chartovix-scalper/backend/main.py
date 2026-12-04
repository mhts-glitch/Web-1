import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from models import DashboardState, StrategyConfig, TelemetryPayload
from simulator import ScalpingSimulator

sim = ScalpingSimulator()
live_telemetry: Optional[TelemetryPayload] = None
live_last_seen: Optional[datetime] = None


async def simulator_loop() -> None:
    while True:
        # Only step simulator if no live MT5 terminal has reported in the last 15 seconds
        is_live = live_last_seen is not None and (datetime.now(timezone.utc) - live_last_seen).total_seconds() < 15
        if not is_live:
            sim.step()
        await asyncio.sleep(1.5)


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(simulator_loop())
    yield
    task.cancel()


app = FastAPI(title="Chartovix Scalper Bridge & API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "chartovix-scalper-bridge"}


@app.get("/api/state", response_model=DashboardState)
def get_state():
    state = sim.get_state()
    if live_telemetry and live_last_seen and (datetime.now(timezone.utc) - live_last_seen).total_seconds() < 15:
        state.mode = "LIVE_MT5"
        state.balance = live_telemetry.balance
        state.equity = live_telemetry.equity
        state.daily_pnl = live_telemetry.daily_pnl
        state.spread_points = live_telemetry.spread_points
        state.daily_loss_hit = live_telemetry.daily_loss_hit
        state.last_heartbeat = live_last_seen.strftime("%H:%M:%S UTC")
    return state


@app.get("/api/mt5/config", response_model=StrategyConfig)
def get_mt5_config():
    return sim.config


@app.post("/api/config", response_model=StrategyConfig)
def update_config(cfg: StrategyConfig):
    sim.update_config(cfg)
    return sim.config


@app.post("/api/kill-switch")
def toggle_kill_switch():
    cfg = sim.config.model_copy(update={"kill_switch": not sim.config.kill_switch})
    sim.update_config(cfg)
    return {"kill_switch": sim.config.kill_switch}


@app.post("/api/reset-sim")
def reset_simulator():
    sim.reset()
    return {"status": "reset"}


@app.post("/api/mt5/telemetry")
def receive_mt5_telemetry(payload: TelemetryPayload):
    global live_telemetry, live_last_seen
    live_telemetry = payload
    live_last_seen = datetime.now(timezone.utc)
    return {"status": "received", "config": sim.config.model_dump()}
