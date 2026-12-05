const httpAuthority = /^(?:[a-z\d.-]+|\[[a-f\d:.]+\])(?::\d{1,5})?$/i;

export function isSameOriginRequest(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site" || site === "same-site") return false;
  const origin = request.headers.get("origin");
  if (origin === null) return true;
  const url = new URL(request.url);
  // Next may normalize 127.0.0.1 to localhost internally. Host retains the
  // browser-facing authority. Never accept credentials, paths or forwarded hosts.
  const host = request.headers.get("host") ?? url.host;
  const parts = /^(https?):\/\/(.+)$/i.exec(origin);
  if (!parts || !httpAuthority.test(host) || !httpAuthority.test(parts[2])) return false;
  try {
    return new URL(origin).origin === new URL(url.protocol + "//" + host).origin;
  } catch {
    return false;
  }
}
