// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { FoxEngine } from "./fox-core.mjs";

const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), "fox-")), "fox-state.json");

test("Befehle status, feed, check_release, set_release_ready, unbekannt", () => {
  const e = new FoxEngine({}, { stateFile: tmp() });
  assert.equal(e.runCommand("status").state.name, "Fox");
  e.updateState({ energy: 10 });
  assert.equal(e.runCommand("feed", { amount: 30 }).state.energy, 40);
  assert.equal(e.runCommand("check_release").ready, false);
  e.runCommand("set_release_ready", { ready: true });
  assert.equal(e.runCommand("check_release").ready, true);
  assert.equal(e.runCommand("nope").ok, false);
});

test("tick senkt Energie, Zustand wird gespeichert und neu geladen", () => {
  const f = tmp();
  const e = new FoxEngine({}, { stateFile: f });
  e.tick();
  assert.equal(e.state.energy, 78);
  assert.equal(new FoxEngine({}, { stateFile: f }).state.energy, 78);
});
