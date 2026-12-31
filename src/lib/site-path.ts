export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const ASK_ORIGIN = process.env.NEXT_PUBLIC_ASK_ORIGIN ?? "";

export function assetPath(path: string) {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${BASE_PATH}${normalized}`;
}

export function askUrl(path: string) {
  return `${ASK_ORIGIN}${path}`;
}
