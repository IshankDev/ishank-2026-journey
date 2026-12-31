const ALLOWED_ORIGINS = new Set([
  "https://ishankdev.in",
  "https://www.ishankdev.in",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
]);

export function corsHeaders(request: Request) {
  const origin = request.headers.get("origin") || "";
  const headers = new Headers();
  if (ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
    headers.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
  }
  return headers;
}

export function withAskCors(request: Request, response: Response) {
  const headers = new Headers(response.headers);
  corsHeaders(request).forEach((value, key) => headers.set(key, value));
  return new Response(response.body, { status: response.status, headers });
}

export function askOptions(request: Request) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export function askJson(request: Request, body: unknown, init?: ResponseInit) {
  return withAskCors(request, Response.json(body, init));
}
