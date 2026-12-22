const { test } = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { createAutoLogin } = require("./autologin.cjs");

test("auto-login scopes cookies and pauses after rejected credentials", async () => {
    const requests = [];
    const logs = [];
    let time = 0;
    let reply = { statusCode: 200, headers: {
        "set-cookie": ["TOKEN=secret; Path=/; HttpOnly; Secure"],
        "x-csrf-token": "csrf-value",
    }};
    const request = (options, callback) => {
        const upstream = new EventEmitter();
        requests.push(options);
        upstream.setTimeout = (_, callback) => { upstream.timeout = callback; };
        upstream.destroy = error => upstream.emit("error", error);
        upstream.end = body => {
            options.body = body;
            queueMicrotask(() => {
                if (reply === "timeout") upstream.timeout();
                else if (reply instanceof Error) upstream.emit("error", reply);
                else callback({ ...reply, resume() {} });
            });
        };
        return upstream;
    };
    const login = createAutoLogin({
        target: new URL("https://192.0.2.19"), agent: { pinned: true },
        username: "local-admin", password: "test-password", request,
        now: () => time, log: (...args) => logs.push(args),
    });
    const send = () => new Promise(resolve => {
        const res = {
            writeHead(status, headers = {}) { this.status = status; this.headers = headers; },
            end() { resolve(this); },
        };
        login(res, "/api/hassio_ingress/Unifi_Test123");
    });
    const success = await send();
    assert.equal(success.status, 204);
    assert.equal(requests[0].path, "/api/auth/login");
    assert.equal(requests[0].hostname, "192.0.2.19");
    assert.equal(requests[0].agent.pinned, true);
    assert.deepEqual(JSON.parse(requests[0].body), {
        username: "local-admin", password: "test-password", remember: true,
    });
    assert.ok(success.headers["set-cookie"].some(x => x.startsWith("unifi_ingress_TOKEN=secret; Path=/api/hassio_ingress/Unifi_Test123/")));
    assert.ok(success.headers["set-cookie"].some(x => x.startsWith("__unifi_bridge_csrf=csrf-value; Path=/api/hassio_ingress/Unifi_Test123/")));
    assert.equal(success.headers["cache-control"], "no-store");
    const accepted = reply;
    assert.equal(logs.length, 1);
    assert.match(logs[0][0], /Autologin .*aceptó/);
    time = 299999;
    assert.equal((await send()).status, 204);
    assert.equal(logs.length, 1);
    time = 300000;
    assert.equal((await send()).status, 204);
    assert.equal(logs.length, 2);

    reply = { statusCode: 401, headers: {}, statusMessage: "private-message" };
    assert.equal((await send()).status, 401);
    assert.equal((await send()).status, 429);
    assert.equal(requests.length, 4);
    assert.equal(logs.length, 3);
    assert.match(logs.at(-1)[0], /HTTP 401.*Pausa/);
    time += 120000;
    assert.equal((await send()).status, 401);
    assert.equal(logs.length, 3);
    time += 120000;
    reply = accepted;
    assert.equal((await send()).status, 204);
    assert.equal(logs.length, 4);
    assert.match(logs.at(-1)[0], /aceptó/);

    for (const [result, status, pattern] of [
        [{ statusCode: 429, headers: {} }, 429, /HTTP 429/],
        [{ statusCode: 200, headers: {} }, 401, /sin cookie/],
        [new Error("private-error"), 502, /conexión/],
        [Object.assign(new Error("private-pin"), { code: "UNIFI_PIN_MISMATCH" }), 502, /huella/],
        ["timeout", 502, /Tiempo de espera/],
    ]) {
        time += 120000;
        reply = result;
        assert.equal((await send()).status, status);
        assert.match(logs.at(-1)[0], pattern);
    }
    assert.ok(logs.every(args => args.length === 1 && typeof args[0] === "string"));
    assert.doesNotMatch(JSON.stringify(logs), /local-admin|test-password|192\.0\.2\.19|Unifi_Test123|secret|csrf-value|private-|TOKEN=/i);
});

test("auto-login is disabled when credentials are empty", async () => {
    const login = createAutoLogin({
        target: new URL("https://192.0.2.19"), agent: {},
        username: "", password: "", log() { assert.fail("disabled requests must be silent"); }, request() { throw new Error("unexpected request"); },
    });
    let status;
    login({ writeHead(value) { status = value; }, end() {} }, "/api/hassio_ingress/test");
    assert.equal(status, 404);
});
