# Robot Gateway

A Node.js client that connects to a cloud relay server to enable remote robot control across different networks. This gateway acts as a bridge between the relay server and the robot hardware, handling drive commands, telemetry, and safety enforcement.

## Quick Start

1. Install dependencies:
```bash
npm install
```

2. Configure the gateway by creating `config.json`:
```json
{
  "server": "ws://<RELAY_IP>:8080",
  "robotId": "robot_001",
  "token": "robot_secret"
}
```

3. Run the gateway:
```bash
node robot_client.js
```

Or use PM2 for process management:
```bash
pm2 start robot_client.js --name robot-gateway
pm2 save
```

---

# Remote Robot Control – System Overview & Operations Guide

## 1. Architecture (Mental Model)

This system uses a cloud relay so devices on different networks can communicate.

```
[ Phone / Controller (mobile data) ]
              │
              ▼
        Public Relay Server (VPS)
              │
              ▼
[ Robot Gateway (Windows PC) ]
              │
              ▼
        (Future) MCU / Robot
```

### Key Principle

- No device connects directly to another.
- All devices make outbound connections to the relay server.
- This avoids NAT, firewall, and mobile-network issues.

## 2. Components & Where They Run

### Relay Server (VPS – Ubuntu)

- Runs a Node.js WebSocket + HTTP server
- Serves the controller web UI
- Routes messages between controllers and robots
- Managed by systemd

**Location:** `/opt/robot-relay`

**Service:** `robot-relay.service`

### Robot Gateway (Windows PC)

- Node.js client that connects to the relay as a "robot"
- Receives drive commands
- Sends telemetry
- Enforces deadman safety
- Later bridges to MCU (serial / CAN / Wi-Fi)
- Managed by PM2

**Config:**
- `robot_client.js`
- `config.json`

### Controller (Phone / Browser)

- Loads HTML UI from relay server
- Sends joystick commands over WebSocket
- Receives telemetry and status
- No install required

## 3. Configuration Model

### Gateway Configuration (Preferred)

Stored in `config.json` next to the script:

```json
{
  "server": "ws://<RELAY_IP>:8080",
  "robotId": "robot_001",
  "token": "robot_secret"
}
```

No environment variables required once this is in place.

## 4. Normal Operation Commands

### Relay Server (VPS)

**Check status:**

```bash
sudo systemctl status robot-relay
```

**Restart after updates:**

```bash
cd /opt/robot-relay
git pull
npm install
sudo systemctl restart robot-relay
```

**View logs:**

```bash
sudo journalctl -u robot-relay -n 50
```

### Robot Gateway (Windows)

**Check status:**

```bash
pm2 list
```

**Restart after code/config change:**

```bash
pm2 restart robot-gateway
```

**View logs:**

```bash
pm2 logs robot-gateway
```

**Persist across reboot:**

```bash
pm2 save
```

## 5. Update Workflow (Safe & Repeatable)

### Relay Server

1. Edit code locally
2. Commit + push to GitHub
3. On VPS:

```bash
git pull
npm install
sudo systemctl restart robot-relay
```

### Gateway

1. Edit code/config locally
2. Restart:

```bash
pm2 restart robot-gateway
```

## 6. Safety Model

- **Deadman timeout:** Robot stops if commands stop arriving
- **Command validation:** Values are clamped to safe ranges
- **Single robot identity:** Duplicate connections replace older ones
- **Future:** Control lease (exclusive control per controller)

## 7. Networking Notes

**Current:**
- `http://` and `ws://`
- Works everywhere but plaintext

**Next step:**
- `https://` and `wss://` via Caddy
- Required for security and WebRTC video

## 8. Expansion Path

Planned upgrades do not change the core architecture:

- HTTPS + WSS (TLS)
- WebRTC video (separate media channel)
- MCU integration behind the gateway
- Multiple robots
- Multi-controller roles (driver / observer)

## 9. Key Mental Rules (Important)

- Never connect devices directly
- Cloud relay is the meeting point
- Gateway enforces safety locally
- Services should survive reboots
- One robot ID = one active connection

## Status

This setup is production-grade for control and telemetry and ready for secure transport and video.
