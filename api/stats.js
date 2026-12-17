import { get, put, BlobPreconditionFailedError } from "@vercel/blob";
import { applyStat, readStats } from "../stats.js";

const PATH = "stats.json";

function allow(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const host = new URL(origin).hostname;
    return host === "sssbtpairing.vercel.app" || host === "localhost" || host === "127.0.0.1" || (host.startsWith("sssbtpairing") && host.endsWith(".vercel.app"));
  } catch {
    return false;
  }
}

async function load() {
  const result = await get(PATH, { access: "private", useCache: false });
  if (!result || result.statusCode !== 200) return { stats: readStats(null), etag: null };
  const text = await new Response(result.stream).text();
  return { stats: readStats(JSON.parse(text)), etag: result.blob.etag };
}

async function save(stats, etag) {
  await put(PATH, JSON.stringify(stats), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 0,
    ...(etag ? { ifMatch: etag } : {}),
  });
}

async function increment(event) {
  if (!applyStat(readStats(null), event)) return null;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const current = await load();
    const next = applyStat(current.stats, event);
    try {
      await save(next, current.etag);
      return next;
    } catch (error) {
      if (!(error instanceof BlobPreconditionFailedError)) throw error;
    }
  }
  throw new Error("The counter is busy");
}

function jsonValue(value) {
  if (typeof value === "string") return value ? JSON.parse(value) : null;
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    const text = Buffer.from(value).toString("utf8");
    return text ? JSON.parse(text) : null;
  }
  if (value && typeof value === "object") return value;
  return null;
}

function eventName(req) {
  try {
    const body = jsonValue(req.body);
    return body && typeof body.event === "string" ? body.event.trim() : "";
  } catch {
    return "";
  }
}

export default async function handler(req, res) {
  if (!allow(req)) {
    res.status(403).json({ ok: false });
    return;
  }
  try {
    if (req.method === "GET") {
      const current = await load();
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json(current.stats);
      return;
    }
    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      res.status(405).json({ ok: false });
      return;
    }
    const event = eventName(req);
    const next = await increment(event);
    if (!next) {
      res.status(400).json({ ok: false });
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json(next);
  } catch (error) {
    console.error(JSON.stringify({ source: "sssbtpairing", event: "stats-error", message: error.message }));
    res.status(500).json({ ok: false });
  }
}
