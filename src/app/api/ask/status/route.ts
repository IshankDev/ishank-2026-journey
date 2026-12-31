export async function GET() {
  const available = Boolean(process.env.GEMINI_API_KEY?.trim());
  return Response.json(
    { available },
    { headers: { "Cache-Control": "no-store" } },
  );
}
