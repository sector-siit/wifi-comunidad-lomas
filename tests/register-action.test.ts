import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { registerUser } from "@/actions/register";
import type { RegisterState } from "@/lib/validations";

const mocks = vi.hoisted(() => ({
  calls: [] as string[],
  create: vi.fn(),
  updateMany: vi.fn(),
  checkUnifiStatus: vi.fn(),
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
  checkUnifiStatus: mocks.checkUnifiStatus,
  authorizeDevice: mocks.authorizeDevice,
}));

const MAC = "d2:5e:22:c7:52:d3";
const PERSONAL = {
  nombre: "Ximena",
  apellido: "Quiroga",
  documento: "30111222",
  celular: "1199887766",
  email: "ximena.q@example.com",
};

function formData(overrides: Record<string, string> = {}) {
  const data = new FormData();
  const values = {
    ...PERSONAL,
    tipoDocumento: "dni",
    terms: "true",
    sitioid: "demo",
    apMac: "f4:e2:c6:23:5a:3c",
    deviceMac: MAC,
    ssid: "Comunidad WiFi",
    redirectUrl: "http://connectivitycheck.gstatic.com/generate_204",
    unifiTimestamp: "1776968986",
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const submit = (overrides?: Record<string, string>) =>
  registerUser({ status: "idle" }, formData(overrides));

// Error al estilo Prisma: el mensaje y las propiedades traen los datos del registro.
const databaseError = () =>
  Object.assign(
    new Error(`Invalid create(): ${Object.values(PERSONAL).join(" ")}`),
    { name: "PrismaClientKnownRequestError", code: "P2000", meta: PERSONAL }
  );

let logs: string[];

const logEntries = () => logs.map((line) => JSON.parse(line));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.calls.length = 0;
  logs = [];
  const step =
    (name: string, value: unknown) =>
    async () => {
      mocks.calls.push(name);
      return value;
    };
  mocks.checkUnifiStatus.mockImplementation(step("estado", { ok: true }));
  mocks.create.mockImplementation(step("guardar", { id: 1 }));
  mocks.authorizeDevice.mockImplementation(step("autorizar", { ok: true, minutes: 60 }));
  mocks.updateMany.mockImplementation(step("actualizar", { count: 1 }));

  for (const method of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logs.push(args.map(String).join(" "));
    });
  }
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("orden de las operaciones", () => {
  it("estado, guardar, autorizar y actualizar", async () => {
    expect(await submit()).toStrictEqual({ status: "success", minutes: 60 });
    expect(mocks.calls).toEqual(["estado", "guardar", "autorizar", "actualizar"]);
    expect(mocks.authorizeDevice).toHaveBeenCalledWith("demo", MAC);
  });

  it("informa los minutos enviados a UniFi", async () => {
    mocks.authorizeDevice.mockResolvedValue({ ok: true, minutes: 90 });

    expect(await submit()).toStrictEqual({ status: "success", minutes: 90 });
  });

  it("usa la MAC normalizada para guardar, autorizar y actualizar", async () => {
    await submit({ deviceMac: "D2-5E-22-C7-52-D3" });

    expect(mocks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ deviceMac: MAC }),
    });
    expect(mocks.authorizeDevice).toHaveBeenCalledWith("demo", MAC);
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { deviceMac: MAC, sitioid: "demo", authorized: false },
      data: { authorized: true },
    });
  });
});

describe("contexto y validación", () => {
  it.each<Record<string, string>>([
    { sitioid: "" },
    { sitioid: "../x" },
    { deviceMac: "" },
    { deviceMac: "no-es-mac" },
    { deviceMac: "", nombre: "" },
  ])("contexto no válido %j: pide reconectar sin llamar a UniFi", async (overrides) => {
    expect(await submit(overrides)).toStrictEqual({ status: "context" });
    expect(mocks.calls).toEqual([]);
    expect(logEntries()).toEqual([
      expect.objectContaining({ operacion: "contexto", resultado: "error" }),
    ]);
  });

  it("un formulario vacío por completo es un problema de contexto", async () => {
    expect(await registerUser({ status: "idle" }, new FormData())).toStrictEqual({
      status: "context",
    });
  });

  it("devuelve errores por campo sin llamar a UniFi ni a la base", async () => {
    const state = await submit({ nombre: "1", documento: "12", terms: "" });

    expect(state.status).toBe("invalid");
    expect(Object.keys((state as Extract<RegisterState, { status: "invalid" }>).errors))
      .toEqual(["nombre", "documento", "terms"]);
    expect(mocks.calls).toEqual([]);
  });

  it("el correo sigue siendo opcional", async () => {
    expect((await submit({ email: "" })).status).toBe("success");
    expect(mocks.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ email: null }),
    });
  });

  it("una url larga y un t no numérico no impiden conectarse", async () => {
    const state = await submit({
      redirectUrl: `http://example.com/${"a".repeat(3000)}`,
      unifiTimestamp: "no-numero",
      apMac: "",
    });

    expect(state.status).toBe("success");
    const { data } = mocks.create.mock.calls[0][0];
    expect(data.redirectUrl).toHaveLength(191);
    expect(data.unifiTimestamp).toBeNull();
    expect(data.apMac).toBe("");
  });

  it.each(["</script><script>alert(1)</script>", "javascript:alert(1)"])(
    "conserva la url original en la base y no la devuelve: %s",
    async (url) => {
      const state = await submit({ redirectUrl: url });

      expect(state).toStrictEqual({ status: "success", minutes: 60 });
      expect(mocks.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ redirectUrl: url }),
      });
    }
  );
});

describe("fallos", () => {
  it("indisponibilidad: no guarda ni autoriza", async () => {
    mocks.checkUnifiStatus.mockResolvedValue({
      ok: false,
      kind: "rc",
      detail: "rc=error api.err.Secreto",
    });

    expect(await submit()).toStrictEqual({ status: "unavailable" });
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.authorizeDevice).not.toHaveBeenCalled();
    expect(logEntries()).toEqual([
      expect.objectContaining({
        operacion: "estado",
        resultado: "error",
        error: "rc: rc=error api.err.Secreto",
      }),
    ]);
  });

  it("si falla la base antes, no autoriza", async () => {
    mocks.create.mockRejectedValue(databaseError());

    expect(await submit()).toStrictEqual({ status: "failed" });
    expect(mocks.authorizeDevice).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
    expect(logEntries().at(-1)).toMatchObject({
      operacion: "registro",
      resultado: "error",
      error: "PrismaClientKnownRequestError P2000",
    });
  });

  it.each(["timeout", "network", "http", "invalid_json", "invalid_shape", "rc", "mac_mismatch", "config"])(
    "autorización fallida (%s): no informa éxito ni el detalle",
    async (kind) => {
      mocks.authorizeDevice.mockResolvedValue({
        ok: false,
        kind,
        detail: "api.err.NoSiteContext",
      });

      expect(await submit()).toStrictEqual({ status: "failed" });
      expect(mocks.updateMany).not.toHaveBeenCalled();
      expect(logEntries().at(-1)).toMatchObject({
        operacion: "autorizacion",
        resultado: "error",
        error: `${kind}: api.err.NoSiteContext`,
      });
    }
  );

  it("si falla la base después de autorizar, muestra éxito y registra la inconsistencia", async () => {
    mocks.updateMany.mockRejectedValue(databaseError());

    expect(await submit()).toStrictEqual({ status: "success", minutes: 60 });
    expect(logEntries().at(-1)).toMatchObject({
      operacion: "actualizacion",
      resultado: "inconsistencia",
      sitio: "demo",
      mac: MAC,
      error: "autorizado en UniFi sin marcar en la base: PrismaClientKnownRequestError P2000",
    });
  });
});

describe("logs", () => {
  it.each([
    ["éxito", () => {}],
    ["base caída antes", () => mocks.create.mockRejectedValue(databaseError())],
    ["base caída después", () => mocks.updateMany.mockRejectedValue(databaseError())],
    [
      "error sin nombre ni código",
      () => mocks.create.mockRejectedValue(JSON.stringify(PERSONAL)),
    ],
  ])("sin datos personales y con los campos requeridos: %s", async (_case, arrange) => {
    arrange();

    await submit();

    const output = logs.join("\n");
    for (const value of Object.values(PERSONAL)) expect(output).not.toContain(value);
    expect(logs.length).toBeGreaterThan(0);
    for (const entry of logEntries()) {
      expect(Object.keys(entry)).toEqual([
        "fecha",
        "operacion",
        "resultado",
        "sitio",
        "mac",
        "error",
      ]);
      expect(Number.isNaN(Date.parse(entry.fecha))).toBe(false);
      expect(entry).toMatchObject({ sitio: "demo", mac: MAC });
    }
  });
});
