import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/unifi-auth/route";
import { authorizeDevice, checkUnifiStatus } from "@/lib/unifi";
import { startServer, type FakeController } from "./http-server";

const post = (body: string) =>
  POST(
    new Request("http://localhost:3000/api/unifi-auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    })
  );

const authBody = JSON.stringify({
  auth: { sitioid: "demo", macid: "aa:bb:cc:dd:ee:ff", tiempo: "60" },
});
const statusBody = JSON.stringify({ status: "" });

describe("mock UniFi /api/unifi-auth", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each([undefined, "", "false", "0", "1", "TRUE", "yes", " true "])(
    "responde 404 con ENABLE_UNIFI_MOCK=%j",
    async (value) => {
      vi.stubEnv("ENABLE_UNIFI_MOCK", value);

      for (const body of [authBody, statusBody, "no es json"]) {
        const response = await post(body);

        expect(response.status).toBe(404);
        expect(await response.text()).toBe("");
      }
      expect(console.log).not.toHaveBeenCalled();
    }
  );

  it.each(["development", "test", "production"])(
    "no se habilita solo por NODE_ENV=%s",
    async (nodeEnv) => {
      vi.stubEnv("NODE_ENV", nodeEnv);
      vi.stubEnv("ENABLE_UNIFI_MOCK", undefined);

      expect((await post(authBody)).status).toBe(404);
    }
  );

  it('funciona con ENABLE_UNIFI_MOCK="true", incluso con NODE_ENV=production', async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ENABLE_UNIFI_MOCK", "true");

    const auth = await post(authBody);
    expect(auth.status).toBe(200);
    expect(await auth.json()).toMatchObject({
      meta: { rc: "ok" },
      data: [{ mac: "aa:bb:cc:dd:ee:ff", site_id: "mock_site_demo" }],
    });

    const status = await post(statusBody);
    expect(status.status).toBe(200);
    expect(await status.json()).toEqual({ meta: { rc: "ok" }, data: [] });

    expect((await post(JSON.stringify({ auth: {} }))).status).toBe(400);
  });
});

describe("escenarios del mock", () => {
  let server: FakeController;

  beforeAll(async () => {
    // Sirve el route handler real por HTTP para ejercitarlo con el cliente del portal.
    server = await startServer(async (_request, body, response) => {
      const result = await post(body);
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(await result.text());
    });
  });

  afterAll(() => server.close());

  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("ENABLE_UNIFI_MOCK", "true");
    vi.stubEnv("UNIFI_API_URL", server.url);
    vi.stubEnv("UNIFI_TIMEOUT_MS", "150");
    vi.stubEnv("UNIFI_MOCK_DELAY_MS", "400");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  const MAC = "d2:5e:22:c7:52:d3";

  it.each([
    [undefined, "ok", "ok"],
    ["ok", "ok", "ok"],
    ["rc_error", "rc", "rc"],
    ["http_400", "http", "http"],
    ["http_500", "http", "http"],
    ["timeout", "timeout", "timeout"],
    ["not_json", "invalid_json", "invalid_json"],
    ["empty_data", "ok", "mac_mismatch"],
    ["other_mac", "ok", "mac_mismatch"],
    ["no-existe", "http", "http"],
  ])("%s: estado=%s, autorización=%s", async (scenario, status, auth) => {
    vi.stubEnv("UNIFI_MOCK_STATUS_SCENARIO", scenario);
    vi.stubEnv("UNIFI_MOCK_AUTH_SCENARIO", scenario);
    const outcome = (result: { ok: boolean; kind?: string }) =>
      result.ok ? "ok" : result.kind;

    expect(outcome(await checkUnifiStatus())).toBe(status);
    expect(outcome(await authorizeDevice("ofvq74xp", MAC))).toBe(auth);
  });

  it("el escenario de autorización no afecta a la consulta de estado", async () => {
    vi.stubEnv("UNIFI_MOCK_AUTH_SCENARIO", "rc_error");

    expect((await checkUnifiStatus()).ok).toBe(true);
    expect((await authorizeDevice("ofvq74xp", MAC)).ok).toBe(false);
  });

  it("other_mac devuelve siempre una MAC distinta de la pedida", async () => {
    vi.stubEnv("UNIFI_MOCK_AUTH_SCENARIO", "other_mac");

    expect((await authorizeDevice("demo", "00:11:22:33:44:55")).ok).toBe(false);
  });
});
