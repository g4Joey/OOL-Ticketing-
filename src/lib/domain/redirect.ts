/**
 * Guard for `?redirect=` style parameters. Only same-origin, absolute-path
 * redirects are allowed; anything that a browser could interpret as another
 * origin (`//host`, `/\host`, schemes, encoded slashes) falls back.
 */
export function safeRedirectPath(input: string | null | undefined, fallback = "/"): string {
  if (typeof input !== "string" || input.length === 0 || input.length > 2048) return fallback;
  if (!input.startsWith("/")) return fallback;
  if (input.startsWith("//") || input.startsWith("/\\")) return fallback;
  // Control characters / whitespace (browsers strip tabs+newlines => "//").
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\s\\]/.test(input)) return fallback;

  let decoded = input;
  try {
    decoded = decodeURIComponent(input);
  } catch {
    return fallback;
  }
  if (decoded.startsWith("//") || decoded.startsWith("/\\")) return fallback;

  try {
    const base = "https://vibepass.invalid";
    const url = new URL(input, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
