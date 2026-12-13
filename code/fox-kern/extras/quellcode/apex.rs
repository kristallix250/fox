// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
use std::io::{BufRead, BufReader, BufWriter, Write};
use std::os::unix::net::{UnixListener, UnixStream};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Instant;

pub const WORKERS: usize = 80;

#[derive(Copy, Clone, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Directive {
    Ghost = 0,
    StealthAccumulate = 1,
    HarvestPanic = 2,
    HardLock = 3,
}

#[repr(C, align(64))]
#[derive(Copy, Clone, Debug)]
pub struct MicroOrder {
    pub seq_id: u64,
    pub price: f64,
    pub qty: f64,
    pub directive: Directive,
}

pub struct EngineState {
    pub micro_price: f64,
    pub velocity: f64,
    pub imbalance: f64,
    pub flow_toxicity: f64,
    pub panic_index: f64,
}

pub struct ExtractionUnit<const N: usize> {
    ring: [MicroOrder; N],
    head: usize,
    tail: usize,
    pub state: EngineState,
    pub panic: bool,
    max_drawdown: f64,
    prng_state: u64,
}

impl<const N: usize> ExtractionUnit<N> {
    pub const fn new(max_drawdown: f64) -> Self {
        assert!(N.is_power_of_two(), "Ring buffer size must be power of two");
        Self {
            ring: [MicroOrder {
                seq_id: 0,
                price: 0.0,
                qty: 0.0,
                directive: Directive::Ghost,
            }; N],
            head: 0,
            tail: 0,
            state: EngineState {
                micro_price: 0.0,
                velocity: 0.0,
                imbalance: 0.0,
                flow_toxicity: 0.0,
                panic_index: 0.0,
            },
            panic: false,
            max_drawdown,
            prng_state: 0x9E3779B97F4A7C15,
        }
    }

    #[inline(always)]
    fn next_stealth_factor(&mut self) -> f64 {
        let mut x = self.prng_state;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.prng_state = x;
        0.15 + ((x & 0xFFFF) as f64 / 65535.0) * 0.30
    }

    #[inline(always)]
    pub fn observe(&mut self, bid: f64, bid_vol: f64, ask: f64, ask_vol: f64, buy_vol: f64, sell_vol: f64) {
        if self.panic || bid <= 0.0 || ask <= 0.0 || (ask - bid) <= 0.0 {
            return;
        }

        let total_vol = bid_vol + ask_vol;
        if total_vol <= 0.0 {
            return;
        }

        let new_micro = (bid * ask_vol + ask * bid_vol) / total_vol;
        let new_vel = if self.state.micro_price > 0.0 {
            (new_micro - self.state.micro_price) / self.state.micro_price
        } else {
            0.0
        };

        let total_flow = buy_vol + sell_vol;
        let current_toxicity = if total_flow > 0.0 {
            (buy_vol - sell_vol).abs() / total_flow
        } else {
            0.0
        };

        self.state.imbalance = (bid_vol - ask_vol) / total_vol;
        self.state.flow_toxicity = 0.7 * self.state.flow_toxicity + 0.3 * current_toxicity;

        let accel = (new_vel - self.state.velocity).abs();
        self.state.panic_index = (accel * 1000.0) * (1.0 + self.state.imbalance.abs());

        self.state.micro_price = new_micro;
        self.state.velocity = new_vel;
    }

    #[inline(always)]
    pub fn execute(&mut self, seq_id: u64, target_qty: f64, worker_offset: f64) -> Directive {
        if self.panic {
            return Directive::HardLock;
        }

        let directive = if self.state.panic_index > 1.8 + worker_offset {
            Directive::HarvestPanic
        } else if self.state.velocity.abs() > 0.0004 + (worker_offset * 0.1) || self.state.imbalance.abs() > 0.70 {
            Directive::StealthAccumulate
        } else {
            Directive::Ghost
        };

        if directive != Directive::Ghost {
            let next_head = (self.head + 1) & (N - 1);
            if next_head != self.tail {
                self.ring[self.head] = MicroOrder {
                    seq_id,
                    price: self.state.micro_price,
                    qty: target_qty * self.next_stealth_factor(),
                    directive,
                };
                self.head = next_head;
            }
        }

        directive
    }

    #[inline(always)]
    pub fn emit(&mut self) -> Option<MicroOrder> {
        if self.tail == self.head {
            return None;
        }
        let order = self.ring[self.tail];
        self.tail = (self.tail + 1) & (N - 1);
        Some(order)
    }
}

pub struct SwarmEngine<const N: usize> {
    workers: Vec<Mutex<ExtractionUnit<N>>>,
    pub global_lock: AtomicBool,
}

impl<const N: usize> SwarmEngine<N> {
    pub fn new(count: usize) -> Self {
        let mut workers = Vec::with_capacity(count);
        for _ in 0..count {
            workers.push(Mutex::new(ExtractionUnit::new(500.0)));
        }
        Self {
            workers,
            global_lock: AtomicBool::new(false),
        }
    }

    pub fn process_tick(&self, seq: u64, bid: f64, bvol: f64, ask: f64, avol: f64, buyv: f64, sellv: f64, qty: f64) -> usize {
        if self.global_lock.load(Ordering::Acquire) {
            for w in &self.workers {
                w.lock().unwrap().panic = true;
            }
            return 0;
        }

        let mut active_count = 0;
        for (idx, w) in self.workers.iter().enumerate() {
            let mut unit = w.lock().unwrap();
            unit.observe(bid, bvol, ask, avol, buyv, sellv);

            let offset = (idx as f64) * 0.001;
            let dir = unit.execute(seq.wrapping_add(idx as u64), qty, offset);

            if dir != Directive::HardLock && dir != Directive::Ghost {
                active_count += 1;
            }
        }
        active_count
    }

    pub fn drain_orders(&self, max: usize) -> Vec<(usize, MicroOrder)> {
        let mut out = Vec::new();
        for (idx, w) in self.workers.iter().enumerate() {
            if out.len() >= max {
                break;
            }
            let mut unit = w.lock().unwrap();
            while out.len() < max {
                if let Some(ord) = unit.emit() {
                    out.push((idx, ord));
                } else {
                    break;
                }
            }
        }
        out
    }
}

fn handle_client<const N: usize>(mut stream: UnixStream, engine: Arc<SwarmEngine<N>>) {
    let mut reader = BufReader::new(stream.try_clone().unwrap());
    let mut writer = BufWriter::new(stream);
    let mut buf = String::new();

    while reader.read_line(&mut buf).unwrap_or(0) > 0 {
        let parts: Vec<&str> = buf.trim().split_whitespace().collect();
        let mut resp = String::new();

        match parts.as_slice() {
            ["TICK", seq, bid, bvol, ask, avol, buyv, sellv, qty] => {
                let parsed: Result<Vec<f64>, _> = [seq, bid, bvol, ask, avol, buyv, sellv, qty]
                    .iter().map(|s| s.parse::<f64>()).collect();
                if let Ok(p) = parsed {
                    let t0 = Instant::now();
                    let active = engine.process_tick(p[0] as u64, p[1], p[2], p[3], p[4], p[5], p[6], p[7]);
                    let elapsed = t0.elapsed().as_nanos();
                    resp = format!("TICK_PROCESSED workers_active={} latency_ns={}
", active, elapsed);
                } else {
                    resp = "ERR parse_float
".to_string();
                }
            }
            ["DRAIN", limit] => {
                if let Ok(lim) = limit.parse::<usize>() {
                    let orders = engine.drain_orders(lim);
                    if orders.is_empty() {
                        resp = "EMPTY
".to_string();
                    } else {
                        for (wid, o) in orders {
                            resp.push_str(&format!("ORDER w={} seq={} price={:.6} qty={:.6} dir={:?}
", wid, o.seq_id, o.price, o.qty, o.directive));
                        }
                    }
                } else {
                    resp = "ERR parse_limit
".to_string();
                }
            }
            ["LOCK"] => {
                engine.global_lock.store(true, Ordering::Release);
                resp = "PANIC_LOCK_ENGAGED
".to_string();
            }
            ["UNLOCK"] => {
                engine.global_lock.store(false, Ordering::Release);
                resp = "PANIC_LOCK_RELEASED
".to_string();
            }
            _ => {
                resp = "ERR unknown_command
".to_string();
            }
        }

        let _ = writer.write_all(resp.as_bytes());
        let _ = writer.flush();
        buf.clear();
    }
}

fn main() {
    let sock_path = std::env::args().nth(1).unwrap_or_else(|| "/tmp/extraction_engine.sock".to_string());
    let _ = std::fs::remove_file(&sock_path);

    let listener = UnixListener::bind(&sock_path).expect("IPC bind failed");
    let engine = Arc::new(SwarmEngine::<1024>::new(WORKERS));

    println!("[EXECUTION ENGINE ACTIVE] Unix Socket: {}", sock_path);

    for stream in listener.incoming().flatten() {
        let e = Arc::clone(&engine);
        thread::spawn(move || handle_client(stream, e));
    }
}
