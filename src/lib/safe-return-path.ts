// Identificador corto del sitio UniFi (segmento /s/{sitio}).
const SITE_ID = "[A-Za-z0-9_-]{1,64}";
const SITE_ID_PATTERN = new RegExp(`^${SITE_ID}$`);

// Única forma aceptada: /guest/s/{sitio}. Es una lista de permitidos: al no admitir
// ".", "%", "\\", ":" ni "/" en {sitio}, quedan afuera las URLs externas, los esquemas,
// los segmentos con punto y las variantes codificadas.
const GUEST_PATH = new RegExp(`^/guest/s/${SITE_ID}$`);

export function isValidSiteId(value: unknown): value is string {
  return typeof value === "string" && SITE_ID_PATTERN.test(value);
}

export function safeReturnPath(value: unknown): string {
  return typeof value === "string" && GUEST_PATH.test(value) ? value : "/";
}
