#!/usr/bin/env node
import fs from "node:fs";

const targetUrl = process.argv[2];
const outputPath = process.argv[3] || "doldol-chrome-installability.json";
const output = {
  targetUrl: targetUrl || null,
  capturedAt: new Date().toISOString(),
  cdpAvailable: false,
  errors: [],
  page: null,
  manifest: null,
  installabilityErrors: null
};

function save() {
  fs.writeFileSync(outputPath, JSON.stringify(output, null, 2) + "\n");
}

function timeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(label + " timed out")), ms))
  ]);
}

async function main() {
  if (!targetUrl) throw new Error("Usage: node diagnose-android-pwa-install.mjs <page-url> [output.json]");

  const targetsResponse = await timeout(fetch("http://127.0.0.1:9222/json"), 8000, "Chrome DevTools target discovery");
  if (!targetsResponse.ok) throw new Error("Chrome DevTools target discovery returned HTTP " + targetsResponse.status);
  const targets = await targetsResponse.json();
  const parsedTarget = new URL(targetUrl);
  const target = targets.find(item =>
    item.type === "page" &&
    typeof item.url === "string" &&
    item.url.startsWith(parsedTarget.origin + parsedTarget.pathname)
  ) || targets.find(item => item.type === "page" && item.url?.startsWith(parsedTarget.origin));

  if (!target?.webSocketDebuggerUrl) {
    output.errors.push("No matching Chrome page target was exposed through the Android DevTools socket.");
    output.targets = targets.map(item => ({ type: item.type, url: item.url }));
    return;
  }

  output.cdpAvailable = true;
  output.page = { url: target.url, title: target.title };
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  let nextId = 0;
  const pending = new Map();

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(method + " timed out"));
    }, 10000);
    pending.set(id, { resolve, reject, timer, method });
    socket.send(JSON.stringify({ id, method, params }));
  });

  socket.addEventListener("message", event => {
    let message;
    try { message = JSON.parse(String(event.data)); } catch { return; }
    if (!message.id || !pending.has(message.id)) return;
    const request = pending.get(message.id);
    pending.delete(message.id);
    clearTimeout(request.timer);
    if (message.error) request.reject(new Error(request.method + ": " + message.error.message));
    else request.resolve(message.result || {});
  });

  await timeout(new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", () => reject(new Error("Chrome DevTools WebSocket connection failed")), { once: true });
  }), 8000, "Chrome DevTools WebSocket connection");

  try {
    await send("Page.enable");
    await send("Runtime.enable");

    try {
      output.manifest = await send("Page.getAppManifest");
    } catch (error) {
      output.errors.push(String(error));
    }

    try {
      output.installabilityErrors = await send("Page.getInstallabilityErrors");
    } catch (error) {
      output.errors.push(String(error));
    }

    try {
      const result = await send("Runtime.evaluate", {
        awaitPromise: true,
        returnByValue: true,
        expression: `(async () => {
          const manifestLink = document.querySelector('link[rel="manifest"]');
          const result = {
            href: location.href,
            secureContext: window.isSecureContext,
            manifestHref: manifestLink ? manifestLink.href : null,
            serviceWorkerSupported: "serviceWorker" in navigator,
            serviceWorkerControlled: !!navigator.serviceWorker?.controller,
            beforeInstallPromptSeen: !!window.__doriPwaInstallDiagnostics?.beforeInstallPromptSeen,
            installerDiagnostics: window.__doriPwaInstallDiagnostics || null,
            installApiSupported: typeof Navigator.prototype.install === "function"
          };
          try {
            const manifestResponse = manifestLink
              ? await fetch(manifestLink.href, { cache: "no-store" })
              : null;
            result.manifestHttpStatus = manifestResponse?.status ?? null;
            result.manifestContentType = manifestResponse?.headers.get("content-type") ?? null;
            result.manifest = manifestResponse?.ok ? await manifestResponse.json() : null;
          } catch (error) {
            result.manifestFetchError = String(error);
          }
          try {
            const registrations = await navigator.serviceWorker.getRegistrations();
            result.serviceWorkerRegistrations = registrations.map(registration => ({
              scope: registration.scope,
              activeState: registration.active?.state ?? null,
              activeScriptUrl: registration.active?.scriptURL ?? null,
              waitingState: registration.waiting?.state ?? null,
              installingState: registration.installing?.state ?? null
            }));
          } catch (error) {
            result.serviceWorkerError = String(error);
          }
          if (result.manifest && manifestLink) {
            const base = manifestLink.href;
            result.startUrl = new URL(result.manifest.start_url || ".", base).href;
            result.scopeUrl = new URL(result.manifest.scope || ".", base).href;
            try {
              const startResponse = await fetch(result.startUrl, { cache: "no-store" });
              result.startUrlHttpStatus = startResponse.status;
              result.startUrlContentType = startResponse.headers.get("content-type");
            } catch (error) {
              result.startUrlFetchError = String(error);
            }
            result.icons = [];
            for (const icon of result.manifest.icons || []) {
              const iconUrl = new URL(icon.src, base).href;
              const item = { url: iconUrl, sizes: icon.sizes, type: icon.type, purpose: icon.purpose || "any" };
              try {
                const response = await fetch(iconUrl, { cache: "no-store" });
                item.httpStatus = response.status;
                item.contentType = response.headers.get("content-type");
                if (response.ok) {
                  const bitmap = await createImageBitmap(await response.blob());
                  item.width = bitmap.width;
                  item.height = bitmap.height;
                  bitmap.close();
                }
              } catch (error) {
                item.error = String(error);
              }
              result.icons.push(item);
            }
          }
          return result;
        })()`
      });
      output.pageDiagnostics = result.result?.value ?? result.result ?? null;
      if (result.exceptionDetails) output.errors.push("Runtime.evaluate: " + result.exceptionDetails.text);
    } catch (error) {
      output.errors.push(String(error));
    }
  } finally {
    socket.close();
  }
}

main()
  .catch(error => output.errors.push(String(error)))
  .finally(() => {
    save();
    console.log(JSON.stringify(output, null, 2));
  });
