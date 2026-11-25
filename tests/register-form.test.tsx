import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RegisterForm } from "@/app/guest/s/[sitioid]/register-form";
import type { RegisterState } from "@/lib/validations";
import { renderHtml } from "./render";

const mocks = vi.hoisted(() => ({
  state: { success: false } as RegisterState,
}));

// Sin DOM: se fija el estado de la action y los efectos corren durante el render.
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useActionState: () => [mocks.state, () => {}, false],
  useEffect: (effect: () => void) => {
    effect();
  },
}));

vi.mock("@/actions/register", () => ({ registerUser: vi.fn() }));

const FORM_URL = "http://localhost/guest/s/demo";
const location = { href: FORM_URL };

const render = () =>
  renderHtml(
    <RegisterForm
      sitioid="demo"
      apMac="ap"
      deviceMac="mac"
      unifiTimestamp="1"
      redirectUrl="javascript:alert(1)"
      ssid="Comunidad WiFi"
    />
  );

describe("RegisterForm", () => {
  beforeEach(() => {
    location.href = FORM_URL;
    vi.stubGlobal("window", { location });
    vi.stubGlobal("document", {
      addEventListener: () => {},
      removeEventListener: () => {},
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("con success va a /bienvenida sin parámetros", async () => {
    mocks.state = { success: true };

    const html = await render();

    expect(location.href).toBe("/bienvenida");
    expect(html).toContain("Redirigiendo...");
  });

  it("sin success no navega y sigue enviando la url original para guardarla", async () => {
    mocks.state = { success: false, message: "Error" };

    const html = await render();

    expect(location.href).toBe(FORM_URL);
    expect(html).toContain('name="redirectUrl" value="javascript:alert(1)"');
  });
});
