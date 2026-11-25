import { describe, expect, it } from "vitest";
import {
  MAX_SSID_LENGTH,
  MAX_URL_LENGTH,
  normalizeMac,
  parsePortalContext,
} from "@/lib/portal-context";

const MAC = "d2:5e:22:c7:52:d3";

// Parámetros del ejemplo del documento (§4), ya decodificados.
const example = {
  sitioid: "ofvq74xp",
  deviceMac: MAC,
  apMac: "f4:e2:c6:23:5a:3c",
  unifiTimestamp: "1776968986",
  redirectUrl: "http://connectivitycheck.gstatic.com/generate_204",
  ssid: "Comunidad WiFi",
};

const parse = (overrides: Record<string, unknown> = {}) => {
  const result = parsePortalContext({ ...example, ...overrides });
  if (!result.ok) throw new Error(`contexto rechazado: ${result.invalid}`);
  return result.context;
};

describe("normalizeMac", () => {
  it.each([
    MAC,
    "D2:5E:22:C7:52:D3",
    "d2-5e-22-c7-52-d3",
    "D2-5E-22-C7-52-D3",
    "d25e.22c7.52d3",
    "D25E22C752D3",
    ` ${MAC} `,
  ])("normaliza %j", (value) => {
    expect(normalizeMac(value)).toBe(MAC);
  });

  it.each([
    "",
    "ap",
    "d2:5e:22:c7:52",
    "d2:5e:22:c7:52:d3:aa",
    "d2:5e-22:c7:52:d3",
    "g2:5e:22:c7:52:d3",
    "d2 5e 22 c7 52 d3",
    "d2%3A5e%3A22%3Ac7%3A52%3Ad3",
    "d25e22c752d3a",
    "d2:5e:22:c7:52:d3\n<script>",
    undefined,
    null,
    [MAC],
    123,
  ])("rechaza %j", (value) => {
    expect(normalizeMac(value)).toBeNull();
  });
});

describe("parsePortalContext", () => {
  it("acepta el ejemplo del documento sin alterarlo", () => {
    expect(parse()).toStrictEqual(example);
  });

  it("normaliza las MAC", () => {
    const context = parse({ deviceMac: "D2-5E-22-C7-52-D3", apMac: "F4E2C6235A3C" });

    expect(context.deviceMac).toBe(MAC);
    expect(context.apMac).toBe("f4:e2:c6:23:5a:3c");
  });

  it.each([undefined, "", "..", "a/b", "%2e", "x".repeat(65), ["demo"]])(
    "rechaza el sitio %j",
    (sitioid) => {
      expect(parsePortalContext({ ...example, sitioid })).toEqual({
        ok: false,
        invalid: "sitioid",
      });
    }
  );

  it.each([undefined, "", "no-es-mac", [MAC, MAC]])(
    "rechaza la MAC de cliente %j",
    (deviceMac) => {
      expect(parsePortalContext({ ...example, deviceMac })).toEqual({
        ok: false,
        invalid: "deviceMac",
      });
    }
  );

  it("solo exige sitio y MAC de cliente", () => {
    expect(parsePortalContext({ sitioid: "demo", deviceMac: MAC })).toStrictEqual({
      ok: true,
      context: {
        sitioid: "demo",
        deviceMac: MAC,
        apMac: "",
        unifiTimestamp: "",
        redirectUrl: "/",
        ssid: "Comunidad WiFi",
      },
    });
  });

  it("descarta un AP no válido sin bloquear", () => {
    expect(parse({ apMac: "x".repeat(500) }).apMac).toBe("");
  });

  it.each(["abc", "-1", "1.5", "1e9", " 12", "9".repeat(19), ["1"]])(
    "descarta t=%j (la columna es BIGINT)",
    (unifiTimestamp) => {
      expect(parse({ unifiTimestamp }).unifiTimestamp).toBe("");
    }
  );

  it("conserva un t de 18 dígitos", () => {
    expect(parse({ unifiTimestamp: "9".repeat(18) }).unifiTimestamp).toHaveLength(18);
  });

  it("recorta una url y un ssid largos sin bloquear la conexión", () => {
    const url = `http://example.com/${"a".repeat(5000)}`;
    const context = parse({ redirectUrl: url, ssid: "s".repeat(500) });

    expect(context.redirectUrl).toBe(url.slice(0, MAX_URL_LENGTH));
    expect(context.ssid).toHaveLength(MAX_SSID_LENGTH);
  });

  it("no parte caracteres de dos unidades al recortar", () => {
    const { redirectUrl } = parse({ redirectUrl: "😀".repeat(300) });

    expect(redirectUrl).toBe("😀".repeat(MAX_URL_LENGTH));
  });

  it("es idempotente: la action obtiene lo mismo que la página", () => {
    const first = parse({ deviceMac: "D25E22C752D3", redirectUrl: "u".repeat(900) });

    expect(parsePortalContext(first)).toStrictEqual({ ok: true, context: first });
  });
});
