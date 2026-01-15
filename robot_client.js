// robot_client.js
// Connects as robot_001, logs drive commands, enforces deadman stop, sends telemetry.

const WebSocket = require("ws");

const path = require("path");
const config = require(path.join(__dirname, "config.json"));
const SERVER = config.server;
const ROBOT_ID = config.robotId;
const ROBOT_TOKEN = config.token;

// Deadman timeout: if no drive cmd within this window, stop
const DEADMAN_MS = 1200;

let ws;
let lastCmdAt = 0;
let current = { linear: 0, angular: 0 };

function connect() {
  ws = new WebSocket(SERVER);

  ws.on("open", () => {
    console.log("WS connected");
    ws.send(JSON.stringify({
      type: "hello",
      role: "robot",
      robotId: ROBOT_ID,
      token: ROBOT_TOKEN
    }));
  });

  ws.on("message", (data) => {
    let msg;
    try { msg = JSON.parse(data.toString("utf8")); } catch { return; }

    if (msg.type === "hello_ok") {
      console.log("Authenticated as robot:", msg.robotId);
      return;
    }

    if (msg.type === "drive") {
      // Validate/clamp
      const linear = clampNumber(msg.linear, -1, 1);
      const angular = clampNumber(msg.angular, -1, 1);

      lastCmdAt = Date.now();
      current = { linear, angular };

      console.log(`DRIVE from=${msg.from || "?"} linear=${linear.toFixed(2)} angular=${angular.toFixed(2)}`);
      return;
    }

    if (msg.type === "stop") {
      lastCmdAt = Date.now();
      current = { linear: 0, angular: 0 };
      console.log("STOP");
      return;
    }

    if (msg.type === "ping") {
      safeSend({ type: "pong", ts: Date.now() });
      return;
    }
  });

  ws.on("close", () => {
    console.log("WS closed, reconnecting in 1s...");
    setTimeout(connect, 1000);
  });

  ws.on("error", (err) => {
    console.log("WS error:", err.message);
  });
}

function safeSend(obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
  }
}

function clampNumber(v, min, max) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(min, Math.min(max, n));
}

// Deadman enforcement loop
setInterval(() => {
  const now = Date.now();
  if (now - lastCmdAt > DEADMAN_MS) {
    if (current.linear !== 0 || current.angular !== 0) {
      current = { linear: 0, angular: 0 };
      console.log("DEADMAN STOP (no recent commands)");
    }
  }
}, 50);

// Telemetry loop
setInterval(() => {
  safeSend({
    type: "telemetry",
    ts: Date.now(),
    cmd: current,
    // Example “fake” telemetry for now:
    battery: 12.0,
    note: "simulated telemetry"
  });
}, 500);

connect();
