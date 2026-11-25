import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GuestPage from "@/app/guest/s/[sitioid]/page";
import NotFound from "@/app/not-found";
import HomePage from "@/app/page";
import { MESSAGES } from "@/lib/messages";
import { renderHtml } from "./render";

const mocks = vi.hoisted(() => ({
  connection: vi.fn(),
  checkUnifiStatus: vi.fn(),
}));

vi.mock("next/server", () => ({ connection: mocks.connection }));
vi.mock("@/lib/unifi", () => ({ checkUnifiStatus: mocks.checkUnifiStatus }));
vi.mock("@/actions/register", () => ({ registerUser: vi.fn() }));

const query = {
  ap: "F4-E2-C6-23-5A-3C",
  id: "D2:5E:22:C7:52:D3",
  t: "1776968986",
  url: "http://connectivitycheck.gstatic.com/generate_204",
  ssid: "Comunidad WiFi",
};

const render = async (
  searchParams: Record<string, string | string[]> = query,
  sitioid = "ofvq74xp"
) =>
  renderHtml(
    await GuestPage({
      params: Promise.resolve({ sitioid }),
      searchParams: Promise.resolve(searchParams),
    })
  );

const hidden = (html: string, name: string) =>
  html.match(new RegExp(`name="${name}" value="([^"]*)"`))?.[1];

beforeEach(() => {
  vi.resetAllMocks();
  mocks.checkUnifiStatus.mockResolvedValue({ ok: true });
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ingreso al portal", () => {
  it("consulta el estado en cada ingreso y muestra el formulario con el contexto normalizado", async () => {
    const html = await render();
    await render();

    expect(mocks.connection).toHaveBeenCalledTimes(2);
    expect(mocks.checkUnifiStatus).toHaveBeenCalledTimes(2);
    expect(html).toContain("<form");
    expect(hidden(html, "sitioid")).toBe("ofvq74xp");
    expect(hidden(html, "deviceMac")).toBe("d2:5e:22:c7:52:d3");
    expect(hidden(html, "apMac")).toBe("f4:e2:c6:23:5a:3c");
    expect(hidden(html, "unifiTimestamp")).toBe("1776968986");
    expect(hidden(html, "redirectUrl")).toBe(query.url);
  });

  it("si el estado falla informa indisponibilidad, sin formulario ni detalles", async () => {
    mocks.checkUnifiStatus.mockResolvedValue({
      ok: false,
      kind: "rc",
      detail: "rc=error api.err.Secreto",
    });

    const html = await render();

    expect(html).toContain(MESSAGES.unavailable.title);
    expect(html).toContain(MESSAGES.unavailable.message);
    expect(html).not.toContain("<form");
    expect(html).not.toContain("api.err");
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining("api.err.Secreto")
    );
  });

  it.each([
    ["sin parámetros", {}, "demo"],
    ["sin id", { ...query, id: "" }, "ofvq74xp"],
    ["id no válido", { ...query, id: "<script>" }, "ofvq74xp"],
    ["id repetido", { ...query, id: [query.id, query.id] }, "ofvq74xp"],
    ["sitio no válido", query, "%2e%2e"],
  ])("%s: pide reconectarse y no llama a UniFi", async (_case, params, site) => {
    const html = await render(params, site);

    expect(html).toContain(MESSAGES.reconnect.title);
    expect(html).not.toContain("<form");
    expect(mocks.checkUnifiStatus).not.toHaveBeenCalled();
  });

  it.each([
    ["/", HomePage],
    ["ruta desconocida", NotFound],
  ])("%s pide reconectarse y no llama a UniFi", async (_route, Page) => {
    const html = await renderHtml(<Page />);

    expect(html).toContain(MESSAGES.reconnect.title);
    expect(html).not.toContain("<form");
    expect(mocks.checkUnifiStatus).not.toHaveBeenCalled();
  });
});
