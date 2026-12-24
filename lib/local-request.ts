// This guard complements binding the server to loopback. It is not user authentication.
export function isLocalRequest(headers: Headers) {
  const host = headers.get("host") ?? "";
  const origin = headers.get("origin");
  const site = headers.get("sec-fetch-site");
  const type = headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  return (
    /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host) &&
    (origin === "http://" + host || origin === "https://" + host) &&
    (!site || site === "same-origin") &&
    type === "application/json"
  );
}
