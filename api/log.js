const MAX_BYTES = 200000;

export default function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).json({ ok: false, error: "POST only" });
    return;
  }
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const encoded = JSON.stringify(body);
  if (encoded.length > MAX_BYTES) {
    res.status(413).json({ ok: false, error: "Log is too large" });
    return;
  }
  const entry = {
    source: "sssbtpairing",
    at: new Date().toISOString(),
    session: typeof body.session === "string" ? body.session.slice(0, 64) : "",
    event: typeof body.event === "string" ? body.event.slice(0, 80) : "batch",
    detail: body.detail ?? null,
  };
  console.log(JSON.stringify(entry));
  res.status(200).json({ ok: true });
}
