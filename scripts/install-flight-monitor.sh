#!/usr/bin/env bash
set -euo pipefail
project_dir="$(cd "$(dirname "$0")/.." && pwd -P)"
node_path="$(command -v node || true)"
if [[ -z "$node_path" && -x "$HOME/.local/bin/node" ]]; then node_path="$HOME/.local/bin/node"; fi
if [[ -z "$node_path" || ! -x "$node_path" ]]; then
  echo 'Node.js não encontrado no PATH ou em ~/.local/bin/node.' >&2
  exit 1
fi
if [[ "$("$node_path" -p 'Number(process.versions.node.split(".")[0])')" -lt 24 ]]; then
  echo 'Node.js 24 ou superior é necessário.' >&2
  exit 1
fi
if [[ "$project_dir" == *$'\n'* || "$project_dir" == *'%'* || "$project_dir" == *' '* ]]; then
  echo 'Use um caminho de projeto sem espaços ou % para as unidades systemd.' >&2
  exit 1
fi
unit_dir="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
mkdir -p "$unit_dir" "$project_dir/config"
if [[ ! -e "$project_dir/config/flight-monitor.env" ]]; then
  install -m 600 /dev/null "$project_dir/config/flight-monitor.env"
fi
sed -e "s|%h/TripScope|$project_dir|g" -e "s|/usr/bin/node|$node_path|g" "$project_dir/deploy/systemd/tripscope-flight-monitor.service" > "$unit_dir/tripscope-flight-monitor.service"
cp "$project_dir/deploy/systemd/tripscope-flight-monitor.timer" "$unit_dir/tripscope-flight-monitor.timer"
systemctl --user daemon-reload
echo 'Unidades instaladas. Configure o monitor na interface e ative-o quando estiver pronto.'
echo 'Para funcionar após logout, confira: loginctl show-user "$USER" -p Linger'
