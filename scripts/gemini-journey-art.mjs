#!/usr/bin/env node
/**
 * Generate journey stills from the committed portrait using Gemini image models.
 * Requires GEMINI_API_KEY. Writes PNGs into public/journey/.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const portraitPath = join(root, "public", "portrait.png");
const outDir = join(root, "public", "journey");

const MODELS = [
  "gemini-nano-banana-3",
  "gemini-3.1-flash-image",
  "gemini-2.5-flash-image",
];

const SHOTS = [
  {
    file: "hero.png",
    prompt:
      "Keep this exact illustrated character: same face, round glasses, beard, hair, and black hoodie. Place him on a desert highway at dusk, cream-gold sky, a long dark road running to the horizon. Cinematic wide shot, same ink-and-color comic illustration style as the reference. No text, no logos, no watermarks, no extra people.",
  },
  {
    file: "foundation.png",
    prompt:
      "Keep this exact illustrated character: same face, round glasses, beard, hair, and black hoodie. Place him on open desert flats beside a small stone survey station and a rust-red road. Warm sand and olive tones. Same comic illustration style as the reference. No text, no logos, no extra people.",
  },
  {
    file: "ai.png",
    prompt:
      "Keep this exact illustrated character: same face, round glasses, beard, hair, and black hoodie. Place him on a green ridge near a tall signal mast with a warm lamp, a rust-red road winding uphill. Same comic illustration style as the reference. No text, no logos, no extra people.",
  },
  {
    file: "enterprise.png",
    prompt:
      "Keep this exact illustrated character: same face, round glasses, beard, hair, and black hoodie. Place him at a cut-stone gateway on a high road, warm stone and rust colors. Same comic illustration style as the reference. No text, no logos, no extra people.",
  },
  {
    file: "leadership.png",
    prompt:
      "Keep this exact illustrated character: same face, round glasses, beard, hair, and black hoodie. Place him at a high ridge camp with a small stone platform and cool blue-gray sky. Same comic illustration style as the reference. No text, no logos, no extra people.",
  },
  {
    file: "learning.png",
    prompt:
      "Keep this exact illustrated character: same face, round glasses, beard, hair, and black hoodie. Place him at a far mountain pass beside a pale observatory dome, cool mist and a rust-red road. Same comic illustration style as the reference. No text, no logos, no extra people.",
  },
];

function extractImage(payload) {
  const parts = payload?.candidates?.[0]?.content?.parts || [];
  for (const part of parts) {
    const inline = part.inlineData || part.inline_data;
    if (inline?.data) return inline.data;
  }
  const interactionImage = payload?.output_image?.data || payload?.outputs?.find?.((item) => item.type === "image")?.data;
  return interactionImage || null;
}

async function generate(model, key, prompt, imageB64) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            { inlineData: { mimeType: "image/png", data: imageB64 } },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ["TEXT", "IMAGE"],
        imageConfig: { aspectRatio: "16:9", imageSize: "1K" },
      },
    }),
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(`${model}: ${payload?.error?.message || res.statusText}`);
  }
  const data = extractImage(payload);
  if (!data) throw new Error(`${model}: no image in response`);
  return data;
}

async function generateWithFallback(key, prompt, imageB64) {
  let lastError;
  for (const model of MODELS) {
    try {
      console.log(`Trying ${model}…`);
      const data = await generate(model, key, prompt, imageB64);
      return { data, model };
    } catch (error) {
      lastError = error;
      console.warn(String(error.message || error));
    }
  }
  throw lastError;
}

async function main() {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    console.error("GEMINI_API_KEY is not set.");
    process.exit(1);
  }
  await mkdir(outDir, { recursive: true });
  const imageB64 = (await readFile(portraitPath)).toString("base64");
  const only = process.argv[2];
  const shots = only ? SHOTS.filter((shot) => shot.file === only || shot.file === `${only}.png`) : SHOTS;
  for (const shot of shots) {
    console.log(`Generating ${shot.file}`);
    const { data, model } = await generateWithFallback(key, shot.prompt, imageB64);
    await writeFile(join(outDir, shot.file), Buffer.from(data, "base64"));
    console.log(`Wrote public/journey/${shot.file} with ${model}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
