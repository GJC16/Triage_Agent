const BASE = process.env.N8N_BASE_URL ?? "http://localhost:5678";
const PREFIX = process.env.N8N_WEBHOOK_PREFIX ?? "webhook";

export async function POST(req: Request) {
  const body = await req.json();
  try {
    const r = await fetch(`${BASE}/${PREFIX}/book`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const text = await r.text();
    return new Response(text, {
      status: r.status, // passes the 409 through
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    return Response.json({ error: "n8n_unreachable" }, { status: 502 });
  }
}