#!/usr/bin/env bash
# Run on a NEW dedicated Ubuntu 24.04 pilot VM: sudo bash bootstrap.sh
set -euo pipefail
test "$(id -u)" = 0
. /etc/os-release
test "$ID" = ubuntu
apt-get update
apt-get install -y ca-certificates curl iptables-persistent
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
printf '%s\n' "Types: deb" "URIs: https://download.docker.com/linux/ubuntu" "Suites: $VERSION_CODENAME" "Components: stable" "Architectures: $(dpkg --print-architecture)" "Signed-By: /etc/apt/keyrings/docker.asc" > /etc/apt/sources.list.d/docker.sources
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
systemctl enable --now docker
install -d -o 1000 -g 1000 -m 0750 /opt/briefly/infra/oracle/data /opt/briefly/infra/oracle/backups
# OCI images can reject HTTP before Docker forwards traffic. Preserve existing rules.
iptables -C INPUT -p tcp --dport 80 -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport 80 -j ACCEPT
iptables -C INPUT -p tcp --dport 443 -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport 443 -j ACCEPT
netfilter-persistent save
docker version --format '{{.Server.Version}}'
docker compose version
