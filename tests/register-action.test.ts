import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerUser } from "@/actions/register";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  updateMany: vi.fn(),
  authorizeDevice: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    wifiComunidadRegistro: {
      create: mocks.create,
      updateMany: mocks.updateMany,
    },
  },
}));

vi.mock("@/lib/unifi", () => ({
  authorizeDevice: mocks.authorizeDevice,
}));

function formData(overrides: Record<string, string> = {}) {
  const data = new FormData();
  const values = {
    nombre: "Ana",
    apellido: "Perez",
    documento: "30111222",
    tipoDocumento: "dni",
    celular: "1122334455",
    email: "",
    terms: "true",
    sitioid: "demo",
    apMac: "f4:e2:c6:23:5a:3c",
    deviceMac: "d2:5e:22:c7:52:d3",
    ssid: "Comunidad WiFi",
    redirectUrl: "http://connectivitycheck.gstatic.com/generate_204",
    unifiTimestamp: "1776968986",
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("registerUser", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.authorizeDevice.mockResolvedValue({ meta: { rc: "ok" }, data: [] });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("devuelve éxito sin redirectUrl", async () => {
    const state = await registerUser({ success: false }, formData());

    expect(state).toStrictEqual({
      success: true,
      message: "Conexión autorizada exitosamente",
    });
    expect(mocks.authorizeDevice).toHaveBeenCalledWith("demo", "d2:5e:22:c7:52:d3");
    expect(mocks.updateMany).toHaveBeenCalledOnce();
  });

  it.each([
    "http://connectivitycheck.gstatic.com/generate_204",
    "</script><script>alert(1)</script>",
    "javascript:alert(1)",
  ])("conserva la url original en la base: %s", async (url) => {
    const state = await registerUser(
      { success: false },
      formData({ redirectUrl: url })
    );

    expect(state.success).toBe(true);
    expect(state).not.toHaveProperty("redirectUrl");
    expect(mocks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ redirectUrl: url }),
    });
  });

  it('guarda "/" cuando no llega url', async () => {
    await registerUser({ success: false }, formData({ redirectUrl: "" }));

    expect(mocks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ redirectUrl: "/" }),
    });
  });

  it("no informa éxito si UniFi rechaza la autorización", async () => {
    mocks.authorizeDevice.mockResolvedValue({
      meta: { rc: "error", msg: "api.err.Invalid" },
      data: [],
    });

    const state = await registerUser({ success: false }, formData());

    expect(state.success).toBe(false);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("no informa éxito si UniFi no responde", async () => {
    mocks.authorizeDevice.mockRejectedValue(new Error("timeout"));

    const state = await registerUser({ success: false }, formData());

    expect(state.success).toBe(false);
  });

  it("no autoriza si falla la base", async () => {
    mocks.create.mockRejectedValue(new Error("db"));

    const state = await registerUser({ success: false }, formData());

    expect(state.success).toBe(false);
    expect(mocks.authorizeDevice).not.toHaveBeenCalled();
  });
});
