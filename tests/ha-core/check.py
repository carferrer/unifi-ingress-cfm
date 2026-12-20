"""Exercise the installed add-on via a running Home Assistant Core HTTP server."""

import asyncio
import sys

import aiohttp

CORE = "http://127.0.0.1:8123"
PREFIX = "/api/hassio_ingress/Test_Upper-lower123"
BASE = CORE + PREFIX


async def check_core(client):
    for attempt in range(90):
        try:
            async with client.ws_connect(CORE + "/api/websocket") as ws:
                hello = await ws.receive_json(timeout=10)
                assert hello["type"] == "auth_required", hello
                assert hello["ha_version"] == sys.argv[1], hello
                print("Home Assistant Core", hello["ha_version"], flush=True)
                break
        except aiohttp.ClientConnectorError:
            if attempt == 89:
                raise
            await asyncio.sleep(1)
    async with client.get(CORE + "/api/") as response:
        assert response.status == 401, response.status
    # Core opens the API during bootstrap, before custom integrations load.
    # A missing route (404) is never a successful access-control check.
    for attempt in range(60):
        async with client.get(CORE + "/api/hassio_ingress/InvalidToken/") as response:
            if response.status != 404 or attempt == 59:
                assert response.status == 403, (response.status, await response.text())
                break
        await asyncio.sleep(1)


async def main():
    async with aiohttp.ClientSession(
        timeout=aiohttp.ClientTimeout(total=15), cookie_jar=aiohttp.DummyCookieJar()
    ) as client:
        await check_core(client)
        await check_addon(client)


async def check_addon(client):
    async with client.get(BASE + "/") as response:
        assert response.status == 200, response.status
        html = await response.text()
        assert f'<base href="{PREFIX}/">' in html
        assert f'src="{PREFIX}/__ingress_bridge.js"' in html
        assert f'src="{PREFIX}/swai.ci.js"' in html
    async with client.get(BASE + "/swai.ci.js") as response:
        assert response.status == 200, response.status
        assert "window.__unifiIngress.location.href" in await response.text()
    async with client.post(BASE + "/__unifi_autologin") as response:
        assert response.status == 204, response.status
        cookies = response.cookies
        for name in ("unifi_ingress_TOKEN", "__unifi_bridge_csrf"):
            assert cookies[name]["path"] == PREFIX + "/"
            assert cookies[name]["httponly"] and cookies[name]["secure"]
    scoped = "; ".join(c.output(header="", attrs=[]).strip() for c in cookies.values())
    async with client.get(BASE + "/api/self", headers={
        "Cookie": scoped + "; hass_session=unrelated",
    }) as response:
        assert response.status == 200, response.status
        assert await response.json() == {"user": "ci-user"}
    async with client.ws_connect(BASE + "/events", origin=CORE) as ws:
        await ws.send_str("hello")
        assert await ws.receive_str(timeout=10) == "console:hello"
    async with client.get("http://172.30.32.3:8099/", headers={"X-Ingress-Path": PREFIX}) as direct:
        assert direct.status == 403, direct.status
    print("Core Ingress passed: assets, login, cookie isolation, CSRF, WebSocket and direct denial")


asyncio.run(main())
