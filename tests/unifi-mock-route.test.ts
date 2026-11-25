import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/unifi-auth/route";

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
