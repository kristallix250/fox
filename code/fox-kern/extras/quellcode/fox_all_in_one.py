#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
# Copyright (c) 2026 SÆPHRiX
import argparse
from dataclasses import dataclass, asdict
import json
from pathlib import Path
import time
import urllib.parse
import urllib.request


@dataclass
class GuardrailConfig:
    start_capital: float = 10_000.0
    risk_fraction: float = 0.02           # Ziel-Risikoanteil pro Trade
    max_allocation: float = 1.0           # Max. Kapitalquote pro Einstieg (0.0 - 1.0)
    max_drawdown: float = 0.05            # Max. Drawdown ab Peak Equity (z. B. 0.05 = 5 %)
    stop_loss_pct: float = 0.03           # Harter Stop-Loss ab Einstiegskurs
    trailing_stop_pct: float = 0.04       # Trailing-Stop ab Höchstkurs nach Einstieg
    breakeven_trigger_pct: float = 0.03   # Ab +X % über Entry Stop mind. auf Entry ziehen
    cooldown_bars: int = 2                # Sperr-Takte nach Verlusttrade
    fee_rate: float = 0.001               # Gebühr pro Order (z. B. 0.001 = 0,1 %)
    require_spot_above_fast: bool = True  # Spot >= Fast-EMA für Einstieg verlangen
    boost_factor: float = 800.0           # Verstärkungsfaktor für Impuls- & Signal-Scoring
    entry_mode: str = "cross_or_rebound"  # "cross" oder "cross_or_rebound"


def fetch_coin_closes(coin_id: str, days: int = 90, vs_currency: str = "eur") -> list[float]:
    params: dict[str, str | int] = {
        "vs_currency": vs_currency,
        "days": days,
    }
    if days > 7:
        params["interval"] = "daily"
    query = urllib.parse.urlencode(params)
    url = f"https://api.coingecko.com/api/v3/coins/{urllib.parse.quote(coin_id)}/market_chart?{query}"
    req = urllib.request.Request(url, headers={"User-Agent": "fox-cli/5.2"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    prices = payload.get("prices", [])
    return [float(p[1]) for p in prices if isinstance(p, list) and len(p) >= 2]


def fetch_coin_spot(coin_id: str, vs_currency: str = "eur") -> float:
    query = urllib.parse.urlencode({
        "ids": coin_id,
        "vs_currencies": vs_currency,
    })
    url = f"https://api.coingecko.com/api/v3/simple/price?{query}"
    req = urllib.request.Request(url, headers={"User-Agent": "fox-cli/5.2"})
    with urllib.request.urlopen(req, timeout=10) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    return float(payload[coin_id][vs_currency])


def compute_ema(values: list[float], period: int) -> list[float | None]:
    if period <= 0 or len(values) < period:
        return [None] * len(values)
    k = 2.0 / (period + 1)
    ema: list[float | None] = [None] * len(values)
    seed = sum(values[:period]) / period
    ema[period - 1] = seed
    prev = seed
    for i in range(period, len(values)):
        prev = values[i] * k + prev * (1.0 - k)
        ema[i] = prev
    return ema


def position_allocation(cash: float, price: float, cfg: GuardrailConfig) -> float:
    if cash <= 0.0 or price <= 0.0:
        return 0.0
    max_cap = cash * max(0.0, min(1.0, cfg.max_allocation))
    if cfg.stop_loss_pct > 0.0:
        per_unit_risk = price * cfg.stop_loss_pct + (2.0 * price * cfg.fee_rate)
        if per_unit_risk > 0.0:
            risk_budget = cash * max(0.0, cfg.risk_fraction)
            units = risk_budget / per_unit_risk
            risk_based_notional = units * price
            return min(max_cap, risk_based_notional)
    return min(max_cap, cash * min(1.0, cfg.risk_fraction * 10.0))


def entry_signal_triggered(
    i: int,
    price: float,
    ema_f: list[float | None],
    ema_s: list[float | None],
    cfg: GuardrailConfig,
) -> bool:
    if None in (ema_f[i], ema_s[i], ema_f[i - 1], ema_s[i - 1]):
        return False
    spot_ok = True if not cfg.require_spot_above_fast else (price >= ema_f[i])
    bull_cross = ema_f[i - 1] <= ema_s[i - 1] and ema_f[i] > ema_s[i]
    if bull_cross and spot_ok:
        return True
    if cfg.entry_mode == "cross_or_rebound":
        fast_rising = ema_f[i] > ema_f[i - 1]
        above_slow = ema_f[i] > ema_s[i]
        return above_slow and fast_rising and spot_ok
    return False


def simulate_with_guardrails(
    closes: list[float],
    fast: int,
    slow: int,
    cfg: GuardrailConfig,
) -> dict:
    ema_f = compute_ema(closes, fast)
    ema_s = compute_ema(closes, slow)

    cash = cfg.start_capital
    btc = 0.0
    entry_capital = cfg.start_capital
    entry_price = 0.0
    highest_since_entry = 0.0
    peak_equity = cfg.start_capital
    max_observed_dd = 0.0
    cooldown_left = 0
    trades = 0
    stop_exits = 0
    halted = False
    impulse_accumulator = 0.0

    for i in range(1, len(closes)):
        price = closes[i]
        prev_price = closes[i - 1]
        equity = cash + btc * price
        peak_equity = max(peak_equity, equity)

        drawdown = (peak_equity - equity) / peak_equity if peak_equity > 0 else 0.0
        max_observed_dd = max(max_observed_dd, drawdown)

        if None not in (ema_f[i], ema_s[i]) and ema_s[i] != 0.0:
            rel_spread = (ema_f[i] - ema_s[i]) / abs(ema_s[i])
            bar_return = (price - prev_price) / prev_price if prev_price != 0.0 else 0.0
            impulse_accumulator += (rel_spread + bar_return) * cfg.boost_factor

        if drawdown >= cfg.max_drawdown:
            if btc > 0.0:
                cash += (btc * price) * (1.0 - cfg.fee_rate)
                btc = 0.0
                trades += 1
            halted = True
            break

        if btc > 0.0:
            highest_since_entry = max(highest_since_entry, price)
            hard_stop = entry_price * (1.0 - cfg.stop_loss_pct)
            trail_stop = highest_since_entry * (1.0 - cfg.trailing_stop_pct)
            active_stop = max(hard_stop, trail_stop)

            if cfg.breakeven_trigger_pct > 0.0:
                if highest_since_entry >= entry_price * (1.0 + cfg.breakeven_trigger_pct):
                    active_stop = max(active_stop, entry_price)

            if price <= active_stop:
                cash += (btc * price) * (1.0 - cfg.fee_rate)
                btc = 0.0
                trades += 1
                stop_exits += 1
                if cash < entry_capital:
                    cooldown_left = cfg.cooldown_bars
                continue

        if cooldown_left > 0:
            cooldown_left -= 1
            continue

        if btc == 0.0 and entry_signal_triggered(i, price, ema_f, ema_s, cfg):
            allocation = position_allocation(cash, price, cfg)
            if allocation > 0.0:
                entry_capital = cash + btc * price
                entry_price = price
                highest_since_entry = price
                btc += (allocation * (1.0 - cfg.fee_rate)) / price
                cash -= allocation
                trades += 1

        elif (
            btc > 0.0
            and None not in (ema_f[i], ema_s[i], ema_f[i - 1], ema_s[i - 1])
            and ema_f[i - 1] >= ema_s[i - 1]
            and ema_f[i] < ema_s[i]
        ):
            cash += (btc * price) * (1.0 - cfg.fee_rate)
            btc = 0.0
            trades += 1
            if cash < entry_capital:
                cooldown_left = cfg.cooldown_bars

    final_equity = cash + btc * closes[-1]
    return {
        "fast": fast,
        "slow": slow,
        "entry_mode": cfg.entry_mode,
        "boost_factor": cfg.boost_factor,
        "impulse_score": round(impulse_accumulator, 4),
        "final_eur": round(final_equity, 2),
        "return_pct": round(((final_equity - cfg.start_capital) / cfg.start_capital) * 100, 2),
        "max_dd_pct": round(max_observed_dd * 100, 2),
        "trades": trades,
        "stop_exits": stop_exits,
        "halted_by_guardrail": halted,
    }


def parameter_sweep(closes: list[float], cfg: GuardrailConfig) -> list[dict]:
    results = []
    fast_grid = (3, 5, 7, 9, 12, 15)
    slow_grid = (14, 18, 21, 26, 35, 50)
    for fast in fast_grid:
        for slow in slow_grid:
            if fast >= slow:
                continue
            results.append(simulate_with_guardrails(closes, fast, slow, cfg))
    return sorted(
        results,
        key=lambda r: (r["final_eur"], r["impulse_score"], -r["max_dd_pct"]),
        reverse=True,
    )


def walk_forward_check(closes: list[float], cfg: GuardrailConfig, train_ratio: float = 0.7) -> dict:
    if len(closes) < 25:
        return {"status": "INSUFFICIENT_DATA", "points": len(closes)}
    split = max(15, min(len(closes) - 5, int(len(closes) * train_ratio)))
    train_closes = closes[:split]
    test_closes = closes[split:]

    train_best = parameter_sweep(train_closes, cfg)[0]
    test_eval = simulate_with_guardrails(
        test_closes, train_best["fast"], train_best["slow"], cfg
    )
    return {
        "split_index": split,
        "train_points": len(train_closes),
        "test_points": len(test_closes),
        "train_best": train_best,
        "out_of_sample_eval": test_eval,
    }


def run_self_test() -> dict:
    synthetic_closes = [
        40000.0 + i * 240.0 + (1100.0 if (i % 7) in (0, 1) else -280.0)
        for i in range(90)
    ]
    cfg = GuardrailConfig()
    sweep = parameter_sweep(synthetic_closes, cfg)
    wf = walk_forward_check(synthetic_closes, cfg)
    assert len(sweep) > 0, "Sweep darf nicht leer sein"
    assert sweep[0]["final_eur"] >= sweep[-1]["final_eur"], "Sortierung fehlerhaft"
    return {
        "status": "OK",
        "boost_factor": cfg.boost_factor,
        "entry_mode": cfg.entry_mode,
        "data_points": len(synthetic_closes),
        "combinations_tested": len(sweep),
        "best_result": sweep[0],
        "walk_forward": wf,
    }


def save_history(output_path: Path, days: int, vs_currency: str, cfg: GuardrailConfig, coin_id: str = "bitcoin") -> dict:
    closes = fetch_coin_closes(coin_id=coin_id, days=days, vs_currency=vs_currency)
    sweep = parameter_sweep(closes, cfg)
    wf = walk_forward_check(closes, cfg)
    record = {
        "timestamp_unix": int(time.time()),
        "asset": coin_id,
        "currency": vs_currency,
        "days": days,
        "config": asdict(cfg),
        "latest_close": closes[-1] if closes else None,
        "closes": closes,
        "top_results": sweep[:5],
        "walk_forward": wf,
    }
    output_path.write_text(json.dumps(record, indent=2), encoding="utf-8")
    return {
        "saved_to": str(output_path),
        "asset": coin_id,
        "points": len(closes),
        "combinations_tested": len(sweep),
        "best": sweep[0] if sweep else None,
        "walk_forward": wf,
    }


def verify_history(file_path: Path) -> dict:
    data = json.loads(file_path.read_text(encoding="utf-8"))
    closes = data.get("closes", [])
    cfg_dict = dict(data.get("config", {}))
    valid_fields = GuardrailConfig.__dataclass_fields__.keys()
    cfg = GuardrailConfig(**{k: v for k, v in cfg_dict.items() if k in valid_fields})
    recomputed = parameter_sweep(closes, cfg)[:5]
    stored = data.get("top_results", [])
    return {
        "file": str(file_path),
        "points": len(closes),
        "deterministic_match": recomputed == stored,
        "top_1": recomputed[0] if recomputed else None,
    }


def multi_asset_scan(assets: list[str], days: int, vs_currency: str, cfg: GuardrailConfig) -> list[dict]:
    summary = []
    for coin_id in assets:
        closes = fetch_coin_closes(coin_id=coin_id, days=days, vs_currency=vs_currency)
        sweep = parameter_sweep(closes, cfg)
        best = sweep[0] if sweep else None
        summary.append({
            "asset": coin_id,
            "points": len(closes),
            "best": best,
        })
    return sorted(
        summary,
        key=lambda item: (
            item["best"]["final_eur"] if item["best"] else 0.0,
            item["best"]["impulse_score"] if item["best"] else float("-inf"),
        ),
        reverse=True,
    )


def watch_loop(
    days: int,
    vs_currency: str,
    interval_sec: int,
    cfg: GuardrailConfig,
    log_path: Path | None = None,
    coin_id: str = "bitcoin",
) -> None:
    closes = fetch_coin_closes(coin_id=coin_id, days=days, vs_currency=vs_currency)
    best = parameter_sweep(closes, cfg)[0]
    fast, slow = best["fast"], best["slow"]
    live_series = list(closes)
    print(
        f"[WATCH] {coin_id.upper()} | Punkte: {len(live_series)} | EMA({fast}/{slow}) | "
        f"Mode: {cfg.entry_mode} | Boost: {cfg.boost_factor} | Impulse: {best['impulse_score']} | "
        f"Final: {best['final_eur']} | Intervall: {interval_sec}s | DRY-RUN"
    )

    while True:
        spot = fetch_coin_spot(coin_id=coin_id, vs_currency=vs_currency)
        live_series.append(spot)
        if len(live_series) > 500:
            live_series = live_series[-500:]

        ema_f = compute_ema(live_series, fast)[-1]
        ema_s = compute_ema(live_series, slow)[-1]
        above_fast = (ema_f is not None) and (spot >= ema_f)
        bull_cross = (ema_f is not None and ema_s is not None) and (ema_f > ema_s)

        boosted_spread = (
            round(((ema_f - ema_s) / abs(ema_s)) * cfg.boost_factor, 4)
            if (ema_f is not None and ema_s is not None and ema_s != 0.0)
            else None
        )

        if bull_cross and above_fast:
            state = "SIGNAL_LONG_READY"
        elif bull_cross:
            state = "EMA_BULL_WAIT_SPOT"
        else:
            state = "BEARISH/FLAT"

        f_str = f"{ema_f:,.2f}" if ema_f is not None else "N/A"
        s_str = f"{ema_s:,.2f}" if ema_s is not None else "N/A"
        b_str = f"{boosted_spread:+.4f}" if boosted_spread is not None else "N/A"
        ts = int(time.time())
        print(
            f"[{time.strftime('%H:%M:%S')}] {coin_id.upper()} Spot: {spot:,.2f} {vs_currency.upper()} | "
            f"EMA{fast}: {f_str} | EMA{slow}: {s_str} | Boosted: {b_str} | Status: {state}"
        )

        if log_path is not None:
            entry = {
                "timestamp_unix": ts,
                "asset": coin_id,
                "currency": vs_currency,
                "spot": spot,
                "fast": fast,
                "slow": slow,
                "boost_factor": cfg.boost_factor,
                "boosted_spread": boosted_spread,
                "ema_fast": ema_f,
                "ema_slow": ema_s,
                "status": state,
            }
            with log_path.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps(entry) + "\n")

        time.sleep(interval_sec)


def main() -> None:
    parser = argparse.ArgumentParser(description="Fox Crypto Backtest & Guardrail Runner")
    parser.add_argument("--test", action="store_true", help="Führt deterministischen Selbsttest aus")
    parser.add_argument("--output", type=Path, help="Lädt Kursdaten und speichert JSON-Historie")
    parser.add_argument("--verify", type=Path, help="Prüft gespeicherte JSON-Historie deterministisch")
    parser.add_argument("--watch", action="store_true", help="Startet Live-Spot-Überwachung (Dry-Run)")
    parser.add_argument("--watch-log", type=Path, help="Optionaler JSONL-Logpfad für --watch")
    parser.add_argument("--interval", type=int, default=30, help="Abfrageintervall in Sekunden für --watch")
    parser.add_argument("--asset", type=str, default="bitcoin", help="CoinGecko-ID (z. B. bitcoin, ethereum, solana)")
    parser.add_argument("--assets", type=str, help="Kommagetrennte CoinGecko-IDs für Multi-Asset-Scan")
    parser.add_argument("--days", type=int, default=90)
    parser.add_argument("--currency", type=str, default="eur")
    parser.add_argument("--capital", type=float, default=10_000.0)
    parser.add_argument("--risk", type=float, default=0.02)
    parser.add_argument("--max-alloc", type=float, default=1.0)
    parser.add_argument("--drawdown", type=float, default=0.05)
    parser.add_argument("--stop-loss", type=float, default=0.03)
    parser.add_argument("--trailing-stop", type=float, default=0.04)
    parser.add_argument("--breakeven-pct", type=float, default=0.03)
    parser.add_argument("--cooldown", type=int, default=2)
    parser.add_argument("--fee", type=float, default=0.001)
    parser.add_argument("--boost", type=float, default=800.0, help="Verstärkungsfaktor für Impuls-Scoring")
    parser.add_argument("--entry-mode", choices=("cross", "cross_or_rebound"), default="cross_or_rebound")
    parser.add_argument("--no-spot-filter", action="store_true")
    args = parser.parse_args()

    cfg = GuardrailConfig(
        start_capital=args.capital,
        risk_fraction=args.risk,
        max_allocation=args.max_alloc,
        max_drawdown=args.drawdown,
        stop_loss_pct=args.stop_loss,
        trailing_stop_pct=args.trailing_stop,
        breakeven_trigger_pct=args.breakeven_pct,
        cooldown_bars=args.cooldown,
        fee_rate=args.fee,
        require_spot_above_fast=not args.no_spot_filter,
        boost_factor=args.boost,
        entry_mode=args.entry_mode,
    )

    if args.test:
        print(json.dumps(run_self_test(), indent=2))
        return

    if args.output:
        print(json.dumps(save_history(args.output, args.days, args.currency, cfg, coin_id=args.asset), indent=2))
        return

    if args.verify:
        print(json.dumps(verify_history(args.verify), indent=2))
        return

    if args.assets:
        asset_list = [a.strip() for a in args.assets.split(",") if a.strip()]
        print(json.dumps(multi_asset_scan(asset_list, args.days, args.currency, cfg), indent=2))
        return

    if args.watch:
        watch_loop(args.days, args.currency, args.interval, cfg, log_path=args.watch_log, coin_id=args.asset)
        return

    closes = fetch_coin_closes(coin_id=args.asset, days=args.days, vs_currency=args.currency)
    for row in parameter_sweep(closes, cfg)[:5]:
        print(row)


if __name__ == "__main__":
    main()
