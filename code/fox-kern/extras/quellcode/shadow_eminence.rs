// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Instant;

#[derive(Copy, Clone, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum ShadowDirective {
    Ghost = 0,          // Komplett unsichtbar im Markt
    StealthAccumulate = 1, // Lautloses Einsammeln in Mikro-Tranchen
    HarvestPanic = 2,   // Panik-Liquidierungen / Stop-Run abgreifen
    HardLock = 3,       // Unzerstörbarkeits-Protokoll: Sofortiger Freeze
}

#[repr(C, align(64))] // Cache-Line-Alignment gegen False Sharing
#[derive(Copy, Clone, Debug)]
pub struct MicroOrder {
    pub seq_id: u64,
    pub limit_price: f64,
    pub slice_qty: f64,
    pub directive: ShadowDirective,
}

pub struct PsychoTelemetry {
    pub micro_price: f64,
    pub prev_micro_price: f64,
    pub velocity: f64,      // 1. Ableitung: Preisgeschwindigkeit
    pub panic_index: f64,   // 2. Ableitung + Spread-Stress (Retail-Kapitulation)
    pub cumulative_pnl: f64,
    pub peak_pnl: f64,
}

pub struct ShadowEminence<const N: usize> {
    ring: [MicroOrder; N],
    head: usize,
    tail: usize,
    pub telemetry: PsychoTelemetry,
    pub kill_switch: AtomicBool,
    max_drawdown: f64,
    prng_state: u64, // Schneller Xorshift-Generator für lautlose Order-Größen
}

impl<const N: usize> ShadowEminence<N> {
    pub const fn new(max_drawdown: f64) -> Self {
        assert!(N.is_power_of_two(), "Ring-Groesse N muss eine Zweierpotenz sein");
        Self {
            ring: [MicroOrder {
                seq_id: 0,
                limit_price: 0.0,
                slice_qty: 0.0,
                directive: ShadowDirective::Ghost,
            }; N],
            head: 0,
            tail: 0,
            telemetry: PsychoTelemetry {
                micro_price: 0.0,
                prev_micro_price: 0.0,
                velocity: 0.0,
                panic_index: 0.0,
                cumulative_pnl: 0.0,
                peak_pnl: 0.0,
            },
            kill_switch: AtomicBool::new(false),
            max_drawdown,
            prng_state: 0x9E3779B97F4A7C15, // Goldener Schnitt als Seed
        }
    }

    /// Deterministischer Xorshift64 für lautlose, nicht-vorhersagbare Order-Slices
    #[inline(always)]
    fn next_stealth_factor(&mut self) -> f64 {
        let mut x = self.prng_state;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.prng_state = x;
        // Liefert Faktor zwischen 0.15 und 0.45 der Zielgröße
        0.15 + ((x & 0xFFFF) as f64 / 65535.0) * 0.30
    }

    /// Aktualisiert die Psycho-Telemetrie und prüft den Unzerstörbarkeits-Schutz
    #[inline(always)]
    pub fn observe(&mut self, bid: f64, bid_vol: f64, ask: f64, ask_vol: f64, realized_pnl_delta: f64) {
        self.telemetry.cumulative_pnl += realized_pnl_delta;
        if self.telemetry.cumulative_pnl > self.telemetry.peak_pnl {
            self.telemetry.peak_pnl = self.telemetry.cumulative_pnl;
        }

        // Unzerstörbarkeit: Sofortiger Lock bei Drawdown-Überschreitung oder ungültigem Spread
        let drawdown = self.telemetry.peak_pnl - self.telemetry.cumulative_pnl;
        let spread = ask - bid;
        if drawdown >= self.max_drawdown || spread <= 0.0 || (spread / bid) > 0.015 {
            self.kill_switch.store(true, Ordering::Release);
            return;
        }

        let total_vol = bid_vol + ask_vol;
        if total_vol <= 0.0 {
            return;
        }

        let new_micro = (bid * ask_vol + ask * bid_vol) / total_vol;
        let new_vel = if self.telemetry.micro_price > 0.0 {
            (new_micro - self.telemetry.micro_price) / self.telemetry.micro_price
        } else {
            0.0
        };

        // Beschleunigung (Impuls-Spitze) kombiniert mit Buch-Asymmetrie erkennt Panik-Wellen
        let acceleration = (new_vel - self.telemetry.velocity).abs();
        let imbalance = ((bid_vol - ask_vol) / total_vol).abs();
        self.telemetry.panic_index = (acceleration * 1000.0) * (1.0 + imbalance);

        self.telemetry.prev_micro_price = self.telemetry.micro_price;
        self.telemetry.micro_price = new_micro;
        self.telemetry.velocity = new_vel;
    }

    /// Entscheidet und reiht lautlose Mikro-Orders per Bitmask-Indexing ein
    #[inline(always)]
    pub fn execute(&mut self, seq_id: u64, target_qty: f64) -> ShadowDirective {
        if self.kill_switch.load(Ordering::Acquire) {
            return ShadowDirective::HardLock;
        }

        let directive = if self.telemetry.panic_index > 1.8 {
            // Marktteilnehmer kapitulieren -> Liquidität genau am Extrempunkt stellen
            ShadowDirective::HarvestPanic
        } else if self.telemetry.velocity.abs() > 0.0004 {
            // Stiller Trendaufbau -> Unsichtbar mitschwimmen
            ShadowDirective::StealthAccumulate
        } else {
            ShadowDirective::Ghost
        };

        if directive != ShadowDirective::Ghost {
            let mask = N - 1;
            let next_head = (self.head + 1) & mask;
            if next_head != self.tail {
                let stealth_qty = target_qty * self.next_stealth_factor();
                self.ring[self.head] = MicroOrder {
                    seq_id,
                    limit_price: self.telemetry.micro_price,
                    slice_qty: stealth_qty,
                    directive,
                };
                self.head = next_head;
            }
        }

        directive
    }

    #[inline(always)]
    pub fn pop(&mut self) -> Option<MicroOrder> {
        if self.tail == self.head {
            return None;
        }
        let order = self.ring[self.tail];
        self.tail = (self.tail + 1) & (N - 1);
        Some(order)
    }
}

fn main() {
    let mut engine: ShadowEminence<1024> = ShadowEminence::new(500.0);

    // Tick 1: Ruhiger Marktaufbau
    engine.observe(100.00, 400.0, 100.02, 380.0, 0.0);
    let _ = engine.execute(1, 100.0);

    // Tick 2: Plötzlicher Stop-Loss-Abverkauf (Panik-Index schießt hoch)
    let t0 = Instant::now();
    engine.observe(99.65, 1200.0, 99.70, 80.0, 12.5);
    let dir = engine.execute(2, 100.0);
    let dt = t0.elapsed().as_nanos();

    println!(
        "Status: {:?} | Panic-Index: {:.3} | Micro-Price: {:.4} | Zeit: {} ns",
        dir, engine.telemetry.panic_index, engine.telemetry.micro_price, dt
    );

    while let Some(ord) = engine.pop() {
        println!("Stealth-Slice -> {:?}", ord);
    }
}
