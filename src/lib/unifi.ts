import "server-only";
import { z } from "zod";
import { describeError } from "@/lib/log";
import { normalizeMac } from "@/lib/portal-context";

const DEFAULT_AUTH_MINUTES = 60;
const DEFAULT_TIMEOUT_MS = 5000;
const POSITIVE_INTEGER = /^[1-9]\d{0,6}$/;

export type UnifiErrorKind =
  | "config"
  | "timeout"
  | "network"
  | "http"
  | "invalid_json"
  | "invalid_shape"
  | "rc"
  | "mac_mismatch";

/** `detail` es solo para el log: nunca debe llegar al usuario. */
export type UnifiFailure = { ok: false; kind: UnifiErrorKind; detail: string };

export type UnifiStatusResult = { ok: true } | UnifiFailure;
export type UnifiAuthResult = { ok: true; minutes: number } | UnifiFailure;

type UnifiConfig = { url: string; authMinutes: number; timeoutMs: number };

const metaSchema = z.object({
  meta: z.object({
    rc: z.string(),
    msg: z.string().optional().catch(undefined),
  }),
});

const dataSchema = z.object({
  data: z.array(z.object({ mac: z.string().optional() })),
});

const failure = (kind: UnifiErrorKind, detail: string): UnifiFailure => ({
  ok: false,
  kind,
  detail: detail.slice(0, 200),
});

function readPositiveInteger(name: string, fallback: number): number | null {
  const value = process.env[name]?.trim();
  if (!value) return fallback;
  return POSITIVE_INTEGER.test(value) ? Number(value) : null;
}

// Se lee en cada uso (no al importar) para que el build no dependa de estas variables.
function readConfig(): { ok: true; config: UnifiConfig } | UnifiFailure {
  const url = process.env.UNIFI_API_URL?.trim();
  if (!url) return failure("config", "UNIFI_API_URL no está definida");
  if (!URL.canParse(url) || !/^https?:$/.test(new URL(url).protocol)) {
    return failure("config", "UNIFI_API_URL no es una URL http(s) válida");
  }

  const authMinutes = readPositiveInteger("UNIFI_AUTH_DURATION", DEFAULT_AUTH_MINUTES);
  if (authMinutes === null) {
    return failure("config", "UNIFI_AUTH_DURATION debe ser un entero positivo");
  }

  const timeoutMs = readPositiveInteger("UNIFI_TIMEOUT_MS", DEFAULT_TIMEOUT_MS);
  if (timeoutMs === null) {
    return failure("config", "UNIFI_TIMEOUT_MS debe ser un entero positivo");
  }

  return { ok: true, config: { url, authMinutes, timeoutMs } };
}

function transportFailure(error: unknown, timeoutMs: number): UnifiFailure {
  if ((error as { name?: unknown } | null)?.name === "TimeoutError") {
    return failure("timeout", `sin respuesta en ${timeoutMs} ms`);
  }
  // No se usa el mensaje: podría incluir la URL del controlador.
  const cause = (error as { cause?: unknown } | null)?.cause;
  return failure("network", describeError(cause ?? error));
}

/** POST al controlador. Nunca lanza: todo error se devuelve clasificado. */
async function callUnifi(
  config: UnifiConfig,
  body: unknown
): Promise<{ ok: true; payload: unknown } | UnifiFailure> {
  let status: number;
  let raw: string;

  try {
    const response = await fetch(config.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      // Cubre la conexión y también la lectura del cuerpo.
      signal: AbortSignal.timeout(config.timeoutMs),
    });
    status = response.status;
    raw = await response.text();
  } catch (error) {
    return transportFailure(error, config.timeoutMs);
  }

  let payload: unknown;
  let isJson = true;
  try {
    payload = JSON.parse(raw);
  } catch {
    isJson = false;
  }

  const meta = metaSchema.safeParse(payload);

  if (status < 200 || status >= 300) {
    const msg = meta.success ? (meta.data.meta.msg ?? "") : "";
    return failure("http", `HTTP ${status} ${msg}`.trim());
  }
  if (!isJson) return failure("invalid_json", "la respuesta no es JSON");
  if (!meta.success) return failure("invalid_shape", "falta meta.rc");
  if (meta.data.meta.rc !== "ok") {
    return failure("rc", `rc=${meta.data.meta.rc} ${meta.data.meta.msg ?? ""}`.trim());
  }

  return { ok: true, payload };
}

/** Consulta de estado. También falla si la configuración no es válida. */
export async function checkUnifiStatus(): Promise<UnifiStatusResult> {
  const settings = readConfig();
  if (!settings.ok) return settings;

  const result = await callUnifi(settings.config, { status: "" });
  return result.ok ? { ok: true } : result;
}

/**
 * Autoriza el dispositivo. Solo es exitosa si meta.rc es "ok" y data incluye la MAC
 * pedida. El site_id de la respuesta es otro identificador y no se compara.
 * Devuelve los minutos efectivamente enviados.
 */
export async function authorizeDevice(
  sitioid: string,
  macid: string
): Promise<UnifiAuthResult> {
  const settings = readConfig();
  if (!settings.ok) return settings;
  const { config } = settings;

  const result = await callUnifi(config, {
    auth: { sitioid, macid, tiempo: String(config.authMinutes) },
  });
  if (!result.ok) return result;

  const parsed = dataSchema.safeParse(result.payload);
  if (!parsed.success) return failure("invalid_shape", "data no tiene la forma esperada");

  const requested = normalizeMac(macid);
  const confirmed = parsed.data.data.some(
    (item) => requested !== null && normalizeMac(item.mac) === requested
  );
  if (!confirmed) {
    return failure("mac_mismatch", "data no incluye la MAC solicitada");
  }

  return { ok: true, minutes: config.authMinutes };
}
