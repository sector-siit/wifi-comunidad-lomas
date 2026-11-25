import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { authorizeDevice, checkUnifiStatus } from "@/lib/unifi";
import { startServer, type FakeController } from "./http-server";

const MAC = "d2:5e:22:c7:52:d3";

type Reply =
  | { status?: number; body: string }
  | { hang: "headers" | "body" };

let reply: Reply;
let requests: Array<{ method?: string; contentType?: string; body: unknown }>;
let controller: FakeController;

const json = (value: unknown, status = 200): Reply => ({
  status,
  body: JSON.stringify(value),
});
const ok = (data: unknown = []) => json({ meta: { rc: "ok" }, data });

beforeAll(async () => {
  controller = await startServer((request, body, response) => {
    requests.push({
      method: request.method,
      contentType: request.headers["content-type"],
      body: JSON.parse(body),
    });
    if ("hang" in reply) {
      if (reply.hang === "body") {
        response.writeHead(200);
        response.write('{"meta":');
      }
      return;
    }
    response.writeHead(reply.status ?? 200);
    response.end(reply.body);
  });
});

afterAll(() => controller.close());

beforeEach(() => {
  requests = [];
  reply = ok();
  vi.stubEnv("UNIFI_API_URL", controller.url);
  vi.stubEnv("UNIFI_AUTH_DURATION", undefined);
  vi.stubEnv("UNIFI_TIMEOUT_MS", undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const operations = [
  ["estado", () => checkUnifiStatus()],
  ["autorización", () => authorizeDevice("ofvq74xp", MAC)],
] as const;

describe("formato de las solicitudes", () => {
  it("consulta el estado como indica el documento, sin caché y con timeout de 5 s", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");

    expect(await checkUnifiStatus()).toEqual({ ok: true });
    expect(requests).toEqual([
      { method: "POST", contentType: "application/json", body: { status: "" } },
    ]);
    expect(timeoutSpy).toHaveBeenCalledWith(5000);
    expect(fetchSpy.mock.calls[0][1]).toMatchObject({ cache: "no-store" });
    expect(fetchSpy.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
  });

  it("autoriza con sitio, MAC y tiempo como cadena (60 por defecto)", async () => {
    reply = ok([{ mac: MAC }]);
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");

    expect(await authorizeDevice("ofvq74xp", MAC)).toEqual({ ok: true, minutes: 60 });
    expect(requests[0].body).toEqual({
      auth: { sitioid: "ofvq74xp", macid: MAC, tiempo: "60" },
    });
    expect(timeoutSpy).toHaveBeenCalledWith(5000);
  });

  it.each([
    ["90", 90],
    ["", 60],
    ["  ", 60],
  ])("UNIFI_AUTH_DURATION=%j envía e informa %i", async (value, minutes) => {
    vi.stubEnv("UNIFI_AUTH_DURATION", value);
    reply = ok([{ mac: MAC }]);

    expect(await authorizeDevice("demo", MAC)).toEqual({ ok: true, minutes });
    expect(requests[0].body).toMatchObject({ auth: { tiempo: String(minutes) } });
  });
});

describe("configuración no válida", () => {
  it.each([
    ["UNIFI_API_URL", undefined],
    ["UNIFI_API_URL", ""],
    ["UNIFI_API_URL", "null"],
    ["UNIFI_API_URL", "172.16.0.74:88"],
    ["UNIFI_API_URL", "ftp://controlador"],
    ["UNIFI_AUTH_DURATION", "0"],
    ["UNIFI_AUTH_DURATION", "-5"],
    ["UNIFI_AUTH_DURATION", "1.5"],
    ["UNIFI_AUTH_DURATION", "60min"],
    ["UNIFI_AUTH_DURATION", "null"],
    ["UNIFI_TIMEOUT_MS", "0"],
    ["UNIFI_TIMEOUT_MS", "abc"],
  ])("%s=%j falla sin llamar a nadie", async (name, value) => {
    vi.stubEnv(name, value);
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    for (const [, call] of operations) {
      expect(await call()).toMatchObject({ ok: false, kind: "config" });
    }
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("importar el módulo sin UNIFI_API_URL no lanza (no rompe el build)", async () => {
    vi.stubEnv("UNIFI_API_URL", undefined);
    vi.resetModules();

    await expect(import("@/lib/unifi")).resolves.toBeDefined();
  });
});

describe.each(operations)("errores en %s", (_name, call) => {
  const expectKind = async (kind: string) => {
    const result = await call();
    expect(result).toMatchObject({ ok: false, kind });
    return result as { detail: string };
  };

  it.each(["headers", "body"] as const)("timeout esperando %s", async (hang) => {
    vi.stubEnv("UNIFI_TIMEOUT_MS", "100");
    reply = { hang };

    await expectKind("timeout");
  });

  it("red: conexión rechazada, sin exponer la URL", async () => {
    const closed = await startServer(() => {});
    await closed.close();
    vi.stubEnv("UNIFI_API_URL", closed.url);

    const { detail } = await expectKind("network");
    expect(detail).toContain("ECONNREFUSED");
    expect(detail).not.toContain("127.0.0.1");
  });

  it("HTTP 400 con el cuerpo de error del documento", async () => {
    reply = json({ meta: { rc: "error", msg: "api.err.Invalid", httpcode: 400 }, data: [] }, 400);

    expect((await expectKind("http")).detail).toBe("HTTP 400 api.err.Invalid");
  });

  it("HTTP 500 sin JSON", async () => {
    reply = { status: 500, body: "Internal Server Error" };

    expect((await expectKind("http")).detail).toBe("HTTP 500");
  });

  it("HTTP no OK aunque el cuerpo diga rc ok", async () => {
    reply = json({ meta: { rc: "ok" }, data: [{ mac: MAC }] }, 503);

    await expectKind("http");
  });

  it.each(["<html></html>", "", '{"meta":'])("JSON inválido: %j", async (body) => {
    reply = { body };

    await expectKind("invalid_json");
  });

  it.each([null, [], "ok", {}, { meta: {} }, { meta: { rc: 1 } }, { rc: "ok" }])(
    "forma inesperada: %j",
    async (value) => {
      reply = json(value);

      await expectKind("invalid_shape");
    }
  );

  it("rc distinto de ok", async () => {
    reply = json({ meta: { rc: "error", msg: "api.err.NoSiteContext" }, data: [] });

    expect((await expectKind("rc")).detail).toBe("rc=error api.err.NoSiteContext");
  });
});

describe("verificación de la MAC autorizada", () => {
  const authorize = () => authorizeDevice("ofvq74xp", MAC);

  it("acepta la respuesta de ejemplo: el site_id es otro identificador", async () => {
    reply = ok([
      {
        authorized_by: "api",
        start: 1777410278,
        site_id: "69ea3d8a9192e036e1ffc04f",
        end: 1777413941,
        _id: "69f120e69192e036e1ffc2c1",
        mac: MAC,
      },
    ]);

    expect(await authorize()).toEqual({ ok: true, minutes: 60 });
  });

  it.each(["D2:5E:22:C7:52:D3", "d2-5e-22-c7-52-d3", "d25e22c752d3"])(
    "compara normalizada: %s",
    async (mac) => {
      reply = ok([{ mac }]);

      expect((await authorize()).ok).toBe(true);
    }
  );

  it("la encuentra aunque no sea el primer elemento", async () => {
    reply = ok([{ mac: "00:11:22:33:44:55" }, { mac: MAC }]);

    expect((await authorize()).ok).toBe(true);
  });

  it.each([
    ["data vacío", []],
    ["otra MAC", [{ mac: "00:11:22:33:44:55" }]],
    ["sin mac", [{ authorized_by: "api" }]],
    ["mac no válida", [{ mac: "x" }]],
  ])("falla con %s", async (_case, data) => {
    reply = ok(data);

    expect(await authorize()).toMatchObject({ ok: false, kind: "mac_mismatch" });
  });

  it.each([
    { meta: { rc: "ok" } },
    { meta: { rc: "ok" }, data: {} },
    { meta: { rc: "ok" }, data: [null] },
    { meta: { rc: "ok" }, data: [{ mac: 5 }] },
  ])("falla por forma con %j", async (value) => {
    reply = json(value);

    expect(await authorize()).toMatchObject({ ok: false, kind: "invalid_shape" });
  });
});
