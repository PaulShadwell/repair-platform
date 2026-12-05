#!/usr/bin/env bash
# Install the print agent as a systemd *user* service on a Linux POS laptop.
# Run once after pairing (node agent.mjs pair ...), as the user who is logged in at the counter.
#   ./install-systemd.sh            install + start
#   ./install-systemd.sh --remove   stop + uninstall
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
NODE_BIN="${NODE_BIN:-$(command -v node || true)}"
UNIT_DIR="${HOME}/.config/systemd/user"
UNIT="repair-print-agent.service"

if [[ "${1:-}" == "--remove" ]]; then
  systemctl --user disable --now "${UNIT}" 2>/dev/null || true
  rm -f "${UNIT_DIR}/${UNIT}"
  systemctl --user daemon-reload
  echo "Removed ${UNIT}"
  exit 0
fi

if [[ -z "${NODE_BIN}" ]]; then
  echo "node was not found in PATH. Install Node.js 20+ first (e.g. sudo apt install nodejs)."
  exit 1
fi
if [[ ! -f "${HOME}/.repair-platform-print-agent.json" ]]; then
  echo "Not paired yet. Run: node ${SCRIPT_DIR}/agent.mjs pair --api https://<tenant>.rctrepairs.ch --code <PAIRCODE> --printer <cups-printer>"
  exit 1
fi

mkdir -p "${UNIT_DIR}"
cat > "${UNIT_DIR}/${UNIT}" <<EOF
[Unit]
Description=Repair Platform print agent
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=${NODE_BIN} ${SCRIPT_DIR}/agent.mjs run
WorkingDirectory=${SCRIPT_DIR}
Restart=always
RestartSec=5

[Install]
WantedBy=default.target
EOF

systemctl --user daemon-reload
systemctl --user enable --now "${UNIT}"
# Keep the agent running even before the user logs in to the desktop (needs sudo once).
if command -v loginctl >/dev/null 2>&1; then
  loginctl enable-linger "${USER}" 2>/dev/null || sudo loginctl enable-linger "${USER}" || true
fi

echo "Installed. Status:  systemctl --user status ${UNIT}"
echo "Logs:               journalctl --user -u ${UNIT} -f"
