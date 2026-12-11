export function getSiteUrl(path = "/") {
  const siteUrl = new URL(process.env.SITE_URL ?? "https://cakree.com");
  if (siteUrl.protocol !== "https:" && siteUrl.hostname !== "localhost") {
    throw new Error("SITE_URL must use HTTPS outside localhost.");
  }
  return new URL(path, siteUrl).toString();
}

export function escapeJsonLd(value: unknown) {
  const json = JSON.stringify(value);
  if (json === undefined) throw new Error("Structured data could not be serialized.");
  return json.replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

export function jobEmploymentSchemaValue(value: string) {
  const normalized = value.trim().toLowerCase();
  if (normalized === "full-time") return "FULL_TIME";
  if (normalized === "part-time") return "PART_TIME";
  if (normalized === "contract") return "CONTRACTOR";
  if (normalized === "internship") return "INTERN";
  if (normalized === "temporary") return "TEMPORARY";
  return null;
}

export function jobDescriptionHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/\r?\n/g, "<br>");
}
