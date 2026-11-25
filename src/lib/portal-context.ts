import { isValidSiteId } from "@/lib/safe-return-path";

// Límites según las columnas actuales. La migración usa VARCHAR(191) en ambas;
// create-table.sql usa 500 para redirectUrl y 100 para ssid. Se toma el menor.
export const MAX_URL_LENGTH = 191;
export const MAX_SSID_LENGTH = 100;
// unifiTimestamp es BIGINT: 18 dígitos entran siempre.
const TIMESTAMP_PATTERN = /^\d{1,18}$/;

const DEFAULT_SSID = "Comunidad WiFi";
const DEFAULT_URL = "/";

const MAC_PATTERNS = [
  /^[0-9a-f]{2}([:-])(?:[0-9a-f]{2}\1){4}[0-9a-f]{2}$/i, // aa:bb:cc:dd:ee:ff / AA-BB-...
  /^[0-9a-f]{4}\.[0-9a-f]{4}\.[0-9a-f]{4}$/i, // aabb.ccdd.eeff
  /^[0-9a-f]{12}$/i, // aabbccddeeff
];

/** Devuelve la MAC como aa:bb:cc:dd:ee:ff (formato del documento) o null. */
export function normalizeMac(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const mac = value.trim();
  if (!MAC_PATTERNS.some((pattern) => pattern.test(mac))) return null;
  return mac.replace(/[^0-9a-f]/gi, "").toLowerCase().match(/.{2}/g)!.join(":");
}

// Corta por caracteres (no por unidades UTF-16) para no partir pares sustitutos.
const truncate = (value: string, max: number) =>
  Array.from(value).slice(0, max).join("");

const text = (value: unknown) => (typeof value === "string" ? value : "");

export type PortalContext = {
  sitioid: string;
  deviceMac: string;
  apMac: string;
  unifiTimestamp: string;
  redirectUrl: string;
  ssid: string;
};

export type RawPortalContext = Partial<Record<keyof PortalContext, unknown>>;

export type PortalContextResult =
  | { ok: true; context: PortalContext }
  | { ok: false; invalid: "sitioid" | "deviceMac" };

/**
 * Solo el sitio y la MAC del cliente son obligatorios: son los únicos datos del
 * contexto que requiere la autorización. El resto es informativo y nunca bloquea:
 * si falta o no es válido se descarta o se recorta.
 */
export function parsePortalContext(raw: RawPortalContext): PortalContextResult {
  if (!isValidSiteId(raw.sitioid)) return { ok: false, invalid: "sitioid" };

  const deviceMac = normalizeMac(raw.deviceMac);
  if (!deviceMac) return { ok: false, invalid: "deviceMac" };

  const timestamp = text(raw.unifiTimestamp);

  return {
    ok: true,
    context: {
      sitioid: raw.sitioid,
      deviceMac,
      apMac: normalizeMac(raw.apMac) ?? "",
      unifiTimestamp: TIMESTAMP_PATTERN.test(timestamp) ? timestamp : "",
      redirectUrl: truncate(text(raw.redirectUrl), MAX_URL_LENGTH) || DEFAULT_URL,
      ssid: truncate(text(raw.ssid), MAX_SSID_LENGTH) || DEFAULT_SSID,
    },
  };
}
