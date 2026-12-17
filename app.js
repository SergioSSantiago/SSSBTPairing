import { pageLang, translate } from "./i18n.js";
import {
  formatMac,
  hex,
  isEmptyReport,
  macFromDeviceReport,
  macFromMasterReport,
  masterReportBluez,
  parseMac,
  sameMac,
  toBytes,
} from "./mac.js";

const SONY = 0x054c;
const DS3 = 0x0268;
const PSP_REGISTER = 0x03b4;
const lang = pageLang();

const logEl = document.querySelector("#log");
const session = sessionId();
const events = [];
let ds3 = null;
let ds3Mac = null;
let psp = null;

const $ = (id) => document.querySelector(id);
const t = (key, vars) => translate(lang, key, vars);

function sessionId() {
  const key = "sssbtpairing-session";
  const saved = sessionStorage.getItem(key);
  if (saved) return saved;
  const created = Math.random().toString(36).slice(2, 10);
  sessionStorage.setItem(key, created);
  return created;
}

function log(event, detail, level = "info") {
  const item = { t: new Date().toISOString(), level, event, detail };
  events.push(item);
  const line = `${item.t} ${level} ${event} ${detail === undefined ? "" : JSON.stringify(detail)}`;
  logEl.textContent += `${line}\n`;
  logEl.scrollTop = logEl.scrollHeight;
}

function setText(id, text, ok) {
  const node = $(id);
  node.textContent = text;
  node.classList.toggle("ok", ok === true);
  node.classList.toggle("bad", ok === false);
}

function refreshPairButton() {
  $("#pair").disabled = !(ds3 && ds3.opened && psp && psp.opened && parseMac($("#psp-mac").value));
}

function requireSecure() {
  const hid = "hid" in navigator;
  log("browser", { hid, secure: window.isSecureContext, lang, agent: navigator.userAgent });
  if (!window.isSecureContext || !hid) setText("#ds3-state", t("needHttps"), false);
}

async function readFeature(device, reportId) {
  const view = await device.receiveFeatureReport(reportId);
  const bytes = toBytes(view);
  log("feature-read", { reportId: `0x${reportId.toString(16)}`, hex: hex(bytes), length: bytes.length });
  return bytes;
}

function summarizeCollection(collection) {
  const reports = (list) => (list || []).map((report) => report.reportId);
  return {
    usagePage: collection.usagePage,
    usage: collection.usage,
    input: reports(collection.inputReports),
    output: reports(collection.outputReports),
    feature: reports(collection.featureReports),
  };
}

async function connectDs3() {
  const devices = await navigator.hid.requestDevice({
    filters: [{ vendorId: SONY, productId: DS3 }],
  });
  const device = devices[0];
  if (!device) {
    log("ds3-cancel", {});
    return;
  }
  if (!device.opened) await device.open();
  ds3 = device;
  setText("#ds3-state", device.productName || t("ds3Fallback"), true);
  log("ds3-open", {
    product: device.productName,
    vendorId: device.vendorId,
    productId: device.productId,
    collections: device.collections.map(summarizeCollection),
  });
  try {
    const f2 = await readFeature(device, 0xf2);
    const found = macFromDeviceReport(f2);
    ds3Mac = found ? new Uint8Array(found) : null;
    setText("#ds3-mac", ds3Mac ? formatMac(ds3Mac) : t("addressUnknown"), Boolean(ds3Mac));
    log("ds3-address", { mac: ds3Mac ? formatMac(ds3Mac) : null });
  } catch (error) {
    log("ds3-address-error", { name: error.name, message: error.message }, "error");
  }
  try {
    const master = macFromMasterReport(await readFeature(device, 0xf5));
    setText("#ds3-master", master ? formatMac(master) : t("addressUnknown"), Boolean(master));
    log("ds3-master", { mac: master ? formatMac(master) : null });
  } catch (error) {
    log("ds3-master-error", { name: error.name, message: error.message }, "error");
  }
  refreshPairButton();
}

async function connectPsp() {
  const devices = await navigator.hid.requestDevice({
    filters: [
      { vendorId: SONY, productId: PSP_REGISTER },
      { vendorId: SONY },
    ],
  });
  const device = devices[0];
  if (!device) {
    log("psp-cancel", {});
    return;
  }
  if (!device.opened) await device.open();
  setText("#psp-id", `054C:${device.productId.toString(16).padStart(4, "0")}`, true);
  log("psp-open", {
    product: device.productName,
    vendorId: device.vendorId,
    productId: device.productId,
    collections: device.collections.map(summarizeCollection),
  });
  if (device.productId !== PSP_REGISTER) {
    setText("#psp-state", t("pickedController"), false);
    log("psp-unexpected", { productId: device.productId });
    return;
  }
  psp = device;
  setText("#psp-state", device.productName || t("pspOpen"), true);
  try {
    const found = macFromDeviceReport(await readFeature(device, 0xf2));
    if (found) {
      $("#psp-mac").value = formatMac(found);
      log("psp-address", { mac: formatMac(found) });
    } else {
      setText("#psp-state", t("addressUnknown"), false);
    }
  } catch (error) {
    log("psp-address-error", { name: error.name, message: error.message }, "error");
    setText("#psp-state", error.message || error.name, false);
  }
  try {
    const master = await readFeature(device, 0xf5);
    const current = macFromMasterReport(master);
    log("psp-master", { mac: current ? formatMac(current) : null, empty: isEmptyReport(master) });
  } catch (error) {
    log("psp-master-error", { name: error.name, message: error.message }, "error");
  }
  refreshPairButton();
}

async function pair() {
  const mac = parseMac($("#psp-mac").value);
  if (!mac) {
    setText("#pair-result", t("pairNeedMac"), false);
    return;
  }
  if (!ds3 || !ds3.opened) {
    setText("#pair-result", t("pairNeedDs3"), false);
    return;
  }
  if (!psp || !psp.opened || psp.productId !== PSP_REGISTER) {
    setText("#pair-result", t("pairNeedPsp"), false);
    return;
  }
  if (!ds3Mac) {
    setText("#pair-result", t("pairNeedControllerMac"), false);
    return;
  }
  setText("#pair-result", t("pairWorking"), true);
  const before = macFromMasterReport(await readFeature(ds3, 0xf5));
  if (!sameMac(before, mac)) {
    const payload = masterReportBluez(mac);
    log("ds3-write-try", { layout: "01-mac", hex: hex(payload), mac: formatMac(mac) });
    await ds3.sendFeatureReport(0xf5, payload);
    const stored = macFromMasterReport(await readFeature(ds3, 0xf5));
    const ok = sameMac(stored, mac);
    log("ds3-write-result", { ok, stored: stored ? formatMac(stored) : null });
    setText("#ds3-master", stored ? formatMac(stored) : t("addressUnknown"), ok);
    if (!ok) {
      setText("#pair-result", t("controllerMismatch", { stored: stored ? formatMac(stored) : "?" }), false);
      return;
    }
  } else {
    log("ds3-write-result", { ok: true, unchanged: true, stored: formatMac(mac) });
  }
  const outgoing = masterReportBluez(ds3Mac);
  log("psp-write-try", { layout: "01-mac", hex: hex(outgoing), mac: formatMac(ds3Mac) });
  try {
    await psp.sendFeatureReport(0xf5, outgoing);
  } catch (error) {
    log("psp-write-closed", { name: error.name, message: error.message, mac: formatMac(ds3Mac) });
    setText("#pair-result", t("pspReleased"), true);
    pairingSucceeded();
    return;
  }
  try {
    const back = await readFeature(psp, 0xf5);
    const stored = macFromMasterReport(back);
    const ok = sameMac(stored, ds3Mac);
    log("psp-write-result", { ok, stored: stored ? formatMac(stored) : null, empty: isEmptyReport(back) });
    setText("#pair-result", ok ? t("pspSaved", { mac: formatMac(ds3Mac) }) : t("pspReturned", { stored: stored ? formatMac(stored) : hex(back) }), ok);
    if (ok) pairingSucceeded();
  } catch (error) {
    log("psp-write-closed", { name: error.name, message: error.message, mac: formatMac(ds3Mac) });
    setText("#pair-result", t("pspReleased"), true);
    pairingSucceeded();
  }
}

function pairingSucceeded() {
  const confirm = $("#confirm-pair");
  confirm.hidden = false;
  confirm.disabled = false;
  count("paired");
}

function showStats(stats) {
  if (!stats) return;
  $("#stat-visits").textContent = String(stats.visits);
  $("#stat-paired").textContent = String(stats.paired);
  $("#stat-confirmed").textContent = String(stats.confirmed);
}

async function count(event) {
  try {
    const response = await fetch("/api/stats", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ event }),
    });
    if (!response.ok) return false;
    showStats(await response.json());
    return true;
  } catch {
    return false;
  }
}

async function loadStats() {
  try {
    const response = await fetch("/api/stats", { cache: "no-store" });
    if (response.ok) showStats(await response.json());
  } catch {
    /* The numbers appear on the next successful read. */
  }
  if (!sessionStorage.getItem("sssbtpairing-visit")) {
    sessionStorage.setItem("sssbtpairing-visit", "1");
    await count("visit");
  }
}

function guard(button, action) {
  $(button).addEventListener("click", async () => {
    $(button).disabled = true;
    try {
      await action();
    } catch (error) {
      log(`${button.slice(1)}-error`, { name: error.name, message: error.message }, "error");
      const target = button === "#connect-ds3" ? "#ds3-state" : button === "#connect-psp" ? "#psp-state" : "#pair-result";
      setText(target, error.message || error.name, false);
    } finally {
      if (button === "#pair") refreshPairButton();
      else $(button).disabled = false;
    }
  });
}

guard("#connect-ds3", connectDs3);
guard("#connect-psp", connectPsp);
guard("#pair", pair);
$("#psp-mac").addEventListener("input", refreshPairButton);

$("#confirm-pair").addEventListener("click", async () => {
  const button = $("#confirm-pair");
  button.disabled = true;
  if (await count("confirmed")) {
    setText("#pair-result", t("confirmedThanks"), true);
    return;
  }
  button.disabled = false;
});

$("#copy-log").addEventListener("click", async () => {
  await navigator.clipboard.writeText(logEl.textContent);
  setText("#send-state", "ok", true);
});

$("#send-log").addEventListener("click", async () => {
  const response = await fetch("/api/log", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ session, event: "batch", detail: events }),
  });
  setText("#send-state", response.ok ? "ok" : String(response.status), response.ok);
});

requireSecure();
loadStats();
log("ready", { session, lang });
