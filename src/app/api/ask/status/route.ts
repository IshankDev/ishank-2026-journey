import { askJson, askOptions } from "@/lib/ask-cors";

export async function OPTIONS(request: Request) {
  return askOptions(request);
}

export async function GET(request: Request) {
  const available = Boolean(process.env.GEMINI_API_KEY?.trim());
  return askJson(
    request,
    { available },
    { headers: { "Cache-Control": "no-store" } },
  );
}
