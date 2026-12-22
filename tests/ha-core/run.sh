#!/usr/bin/env bash
# Run only on a disposable CI runner. No ports are published.
set -euo pipefail
ha_core_version=2026.12.3
image="ghcr.io/home-assistant/home-assistant:$ha_core_version"
fixtures="$PWD/tests/ha-core"
scratch="$(mktemp -d)"
cleanup() {
  if [ "$?" -ne 0 ]; then
    # Never dump the add-on log when its privacy check fails.
    for container in ha-core-ci supervisor; do
      docker logs --tail 120 "$container" || true
    done
  fi
  docker rm -f ha-core-ci unifi-ci-app supervisor >/dev/null || true
  docker network rm ingress-test >/dev/null || true
}
trap cleanup EXIT
mkdir "$scratch/certs" "$scratch/data"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=supervisor \
  -keyout "$scratch/certs/key.pem" -out "$scratch/certs/cert.pem" 2>/dev/null
pin=$(openssl x509 -in "$scratch/certs/cert.pem" -noout -fingerprint -sha256 | cut -d= -f2)
cat > "$scratch/data/options.json" <<EOF
{"router_url":"https://supervisor:8443","certificate_fingerprint":"$pin","local_username":"ci-user","local_password":"ci-pass"}
EOF
docker network create --internal --subnet 172.30.32.0/24 ingress-test
docker run -d --name supervisor --network ingress-test --ip 172.30.32.2 \
  -v "$fixtures:/checks:ro" -v "$scratch/data:/data:ro" -v "$scratch/certs:/certs:ro" \
  --entrypoint python "$image" /checks/fixture.py
docker exec supervisor python -c '
import socket, time
for _ in range(60):
    try:
        socket.create_connection(("127.0.0.1", 80), timeout=1).close()
        break
    except OSError:
        time.sleep(0.5)
else:
    raise TimeoutError("Supervisor fixture did not start")
'
docker run -d --name unifi-ci-app --network ingress-test --ip 172.30.32.3 \
  -v "$scratch/data:/data" -e SUPERVISOR_TOKEN=ci-fixture-only unifi-ci
docker run -d --name ha-core-ci --network ingress-test --ip 172.30.32.5 \
  -v "$fixtures/configuration.yaml:/config/configuration.yaml:ro" \
  -v "$fixtures/custom_components:/config/custom_components:ro" \
  -v "$fixtures:/checks:ro" \
  --entrypoint python "$image" -m homeassistant --config /config --skip-pip
docker exec ha-core-ci python /checks/check.py "$ha_core_version"
# Check what Home Assistant would display without echoing any log content.
app_logs="$(docker logs unifi-ci-app 2>&1)"
grep -Fq 'Autologin - habilitado.' <<< "$app_logs"
grep -Fq 'Autologin - UniFi aceptó' <<< "$app_logs"
if grep -Eq 'ci-user|ci-pass|ci-token|ci-csrf|Test_Upper-lower123|ci-fixture-only' <<< "$app_logs"; then
  # Only synthetic CI data. Redact even these markers before reporting the source.
  grep -E 'ci-user|ci-pass|ci-token|ci-csrf|Test_Upper-lower123|ci-fixture-only' <<< "$app_logs" \
    | sed -E 's/ci-user/[USER]/g;s/ci-pass/[PASSWORD]/g;s/ci-token/[COOKIE]/g;s/ci-csrf/[CSRF]/g;s/Test_Upper-lower123/[PATH]/g;s/ci-fixture-only/[SUPERVISOR]/g' >&2
  echo "Unexpected private fixture data in add-on logs" >&2
  exit 1
fi
