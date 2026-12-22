const { responseCookie } = require("./cookies.cjs");

function createAutoLogin({ target, agent, username, password, request, log = console.log, now = Date.now }) {
    let blockedUntil = 0;
    let lastMessage;
    let lastLoggedAt = 0;
    // Only fixed messages and validated HTTP codes. Never log request/response data or error text.
    function report(message) {
        const time = now();
        if (message === lastMessage && time - lastLoggedAt < 300000) return;
        lastMessage = message;
        lastLoggedAt = time;
        log("[UniFi Ingress] Autologin - " + message);
    }
    function pause(reason) {
        blockedUntil = now() + 120000;
        report(reason + ". Pausa de 2 minutos.");
    }

    return (res, prefix) => {
        if (!username || !password) { res.writeHead(404); res.end(); return; }
        if (now() < blockedUntil) { res.writeHead(429); res.end("Login temporarily paused"); return; }
        const body = JSON.stringify({ username, password, remember: true });
        const upstream = request({
            hostname: target.hostname, port: target.port || 443, path: "/api/auth/login",
            method: "POST", agent, headers: {
                host: target.host, origin: target.origin, referer: target.origin + "/login",
                "content-type": "application/json", "content-length": Buffer.byteLength(body),
            },
        }, response => {
            const cookies = response.headers["set-cookie"] || [];
            const status = response.statusCode;
            const accepted = status === 200 || status === 204;
            if (!accepted || !cookies.length) {
                if (accepted) pause("UniFi respondió sin cookie de sesión");
                else if (status === 429) pause("UniFi limitó los intentos (HTTP 429)");
                else if (Number.isInteger(status) && status >= 100 && status <= 599) {
                    pause("UniFi no aceptó el inicio (HTTP " + status + ")");
                } else pause("Respuesta inesperada de UniFi");
                res.writeHead(response.statusCode === 429 ? 429 : 401);
                response.resume(); res.end("UniFi login was rejected"); return;
            }
            const scoped = cookies.map(cookie => responseCookie(cookie, prefix));
            const csrf = response.headers["x-csrf-token"];
            if (typeof csrf === "string" && csrf) {
                scoped.push("__unifi_bridge_csrf=" + encodeURIComponent(csrf) +
                    "; Path=" + prefix + "/; HttpOnly; Secure; SameSite=Strict");
            }
            response.resume();
            report("UniFi aceptó el inicio y devolvió una cookie de sesión.");
            res.writeHead(204, { "set-cookie": scoped, "cache-control": "no-store" });
            res.end();
        });
        upstream.on("error", error => {
            if (res.headersSent) return;
            if (error.code === "UNIFI_PIN_MISMATCH") pause("La huella del certificado de UniFi no coincide");
            else if (error.code === "ETIMEDOUT") pause("Tiempo de espera agotado");
            else pause("Error de conexión con UniFi");
            res.writeHead(502);
            res.end("UniFi login unavailable");
        });
        upstream.setTimeout(15000, () => {
            upstream.destroy(Object.assign(new Error("Login timeout"), { code: "ETIMEDOUT" }));
        });
        upstream.end(body);
    };
}
module.exports = { createAutoLogin };
