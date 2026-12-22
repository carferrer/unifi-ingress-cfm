"""Disposable Supervisor and HTTPS console. No access to a physical UniFi device."""

import asyncio
import json
from pathlib import Path
import ssl

from aiohttp import ClientSession, DummyCookieJar, web

OPTIONS = json.loads(Path("/data/options.json").read_text())
PREFIX = "/api/hassio_ingress/Test_Upper-lower123"
ADDON = "http://172.30.32.3:8099"


async def supervisor(request):
    # Bashio prints the ping result during startup. Real Supervisor returns empty data.
    if request.path == "/supervisor/ping":
        return web.json_response({"result": "ok", "data": {}})
    info = {
        "name": "UniFi CI", "description": "Fixture", "version": "0.1.0",
        "version_latest": "0.1.0", "update_available": False, "timezone": "UTC",
        "operating_system": "CI", "arch": "amd64", "machine": "CI",
        "homeassistant": "CI", "supervisor": "CI", "options": OPTIONS,
    }
    data = OPTIONS if request.path == "/addons/self/options/config" else info
    return web.json_response({"result": "ok", "data": data})


async def ingress(request):
    if (request.match_info["token"] != "Test_Upper-lower123"
            or request.headers.get("X-Ingress-Path") != PREFIX
            or request.headers.get("X-Forwarded-Prefix") != PREFIX
            or request.headers.get("X-Hass-Source") != "core.ingress"):
        raise web.HTTPForbidden()
    target = ADDON + "/" + request.raw_path.split("/", 3)[3]
    headers = request.headers.copy()
    for key in ("Content-Length", "Transfer-Encoding", "Connection", "Upgrade",
                "Sec-WebSocket-Key", "Sec-WebSocket-Version", "Sec-WebSocket-Extensions"):
        headers.popall(key, None)
    async with ClientSession(cookie_jar=DummyCookieJar()) as client:
        if request.headers.get("Upgrade", "").lower() == "websocket":
            async with client.ws_connect(target, headers=headers) as upstream:
                ws = web.WebSocketResponse()
                await ws.prepare(request)
                async with asyncio.timeout(15):
                    await upstream.send_str(await ws.receive_str())
                    await ws.send_str(await upstream.receive_str())
                return ws
        async with client.request(request.method, target, headers=headers,
                                  data=await request.read(), allow_redirects=False) as reply:
            outgoing = reply.headers.copy()
            for key in ("Content-Length", "Transfer-Encoding", "Connection", "Content-Encoding"):
                outgoing.popall(key, None)
            return web.Response(status=reply.status, headers=outgoing, body=await reply.read())


async def console(request):
    if request.path == "/":
        return web.Response(text='<html><head></head><body><script src="/swai.ci.js"></script></body></html>',
                            content_type="text/html")
    if request.path == "/swai.ci.js":
        return web.Response(text="window.location.href;", content_type="application/javascript")
    if request.path == "/api/auth/login" and request.method == "POST":
        if await request.json() != {"username": "ci-user", "password": "ci-pass", "remember": True}:
            raise web.HTTPUnauthorized()
        return web.Response(status=204, headers={
            "Set-Cookie": "TOKEN=ci-token; Path=/; Secure; HttpOnly",
            "X-CSRF-Token": "ci-csrf",
        })
    if request.path == "/api/self":
        if (request.headers.get("Cookie") != "TOKEN=ci-token"
                or request.headers.get("X-CSRF-Token") != "ci-csrf"
                or "Authorization" in request.headers):
            raise web.HTTPForbidden()
        return web.json_response({"user": "ci-user"})
    if request.path == "/events":
        ws = web.WebSocketResponse()
        await ws.prepare(request)
        await ws.send_str("console:" + await ws.receive_str(timeout=10))
        return ws
    raise web.HTTPNotFound()


async def main():
    tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.load_cert_chain("/certs/cert.pem", "/certs/key.pem")
    for port, route, handler in [
        (8443, "/{path:.*}", console),
        (8080, "/ingress/{token}/{path:.*}", ingress),
        (80, "/{path:.*}", supervisor),
    ]:
        app = web.Application()
        app.router.add_route("*", route, handler)
        runner = web.AppRunner(app)
        await runner.setup()
        await web.TCPSite(runner, "0.0.0.0", port, ssl_context=tls if port == 8443 else None).start()
    await asyncio.Event().wait()


asyncio.run(main())
