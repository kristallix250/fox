// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (c) 2026 SÆPHRiX
import fs from "node:fs";
import net from "node:net";
import readline from "node:readline";
import { FoxEngine } from "./fox-core.mjs";

const SOCK_PATH = `${process.env.PREFIX || "/data/data/com.termux/files/usr"}/tmp/fox.sock`;

async function main() {
  if (fs.existsSync(SOCK_PATH)) fs.unlinkSync(SOCK_PATH);

  const fox = new FoxEngine();
  const clients = new Set();

  fox.on("state:changed", (snapshot) => {
    const out = JSON.stringify({ type: "event", event: "state:changed", data: snapshot }) + "\n";
    for (const c of clients) c.write(out);
  });

  const timer = setInterval(() => fox.tick(), 15_000);
  timer.unref();

  const server = net.createServer((socket) => {
    clients.add(socket);
    const rl = readline.createInterface({ input: socket, crlfDelay: Infinity });
    rl.on("line", (line) => {
      if (!line.trim()) return;
      try {
        const msg = JSON.parse(line);
        if (msg.id !== undefined && msg.cmd) {
          socket.write(JSON.stringify({ id: msg.id, ...fox.runCommand(msg.cmd, msg.payload) }) + "\n");
        }
      } catch (err) {
        socket.write(JSON.stringify({ ok: false, error: err.message }) + "\n");
      }
    });
    socket.on("close", () => clients.delete(socket));
    socket.on("error", () => clients.delete(socket));
  });

  server.listen(SOCK_PATH);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
