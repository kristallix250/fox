// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import fs from "node:fs";
import path from "node:path";
import { EventEmitter } from "node:events";

const DEFAULT_STATE_FILE = path.resolve(process.cwd(), "fox-state.json");

export class FoxEngine extends EventEmitter {
  constructor(initialState = {}, options = {}) {
    super();
    this.stateFile = options.stateFile || DEFAULT_STATE_FILE;

    const baseState = {
      name: "Fox",
      mood: "focused",
      energy: 80,
      perfectionism: 95,
      releaseReady: false,
      lastAction: null,
      ...initialState,
    };

    this.state = this.loadState(baseState);
  }

  loadState(fallback) {
    try {
      if (fs.existsSync(this.stateFile)) {
        const raw = fs.readFileSync(this.stateFile, "utf8");
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return { ...fallback, ...parsed };
        }
      }
    } catch {
      // Bei defekter oder unlesbarer Datei sauber auf fallback zurückfallen
    }
    return fallback;
  }

  saveState() {
    const tmpFile = `${this.stateFile}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(this.state, null, 2) + "\n", "utf8");
    fs.renameSync(tmpFile, this.stateFile);
  }

  getSnapshot() {
    return { ...this.state, timestamp: Date.now() };
  }

  updateState(patch, reason = "tick") {
    this.state = {
      ...this.state,
      ...patch,
      lastAction: reason,
    };
    this.saveState();
    this.emit("state:changed", this.getSnapshot());
  }

  tick() {
    const nextEnergy = Math.max(0, this.state.energy - 2);
    const nextMood =
      nextEnergy < 20 ? "tired" : this.state.perfectionism > 85 ? "sharp" : "focused";

    this.updateState({ energy: nextEnergy, mood: nextMood }, "heartbeat_tick");
  }

  feed(amount = 25) {
    const nextEnergy = Math.min(100, this.state.energy + amount);
    this.updateState({ energy: nextEnergy, mood: "focused" }, "fed");
  }

  runCommand(cmd, payload = {}) {
    this.emit("command:received", { cmd, payload });

    switch (cmd) {
      case "status":
        return { ok: true, state: this.getSnapshot() };
      case "feed":
        this.feed(payload.amount ?? 25);
        return { ok: true, state: this.getSnapshot() };
      case "check_release":
        return {
          ok: true,
          ready: this.state.releaseReady,
          state: this.getSnapshot(),
        };
      case "set_release_ready":
        this.updateState({ releaseReady: Boolean(payload.ready) }, "release_flag");
        return { ok: true, state: this.getSnapshot() };
      default:
        return { ok: false, error: `Unknown command: ${cmd}` };
    }
  }
}
