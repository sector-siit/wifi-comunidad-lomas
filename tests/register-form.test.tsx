// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { RegisterForm } from "@/app/guest/s/[sitioid]/register-form";
import { ConfirmationScreen } from "@/components/confirmation-screen";
import { MESSAGES } from "@/lib/messages";
import { registerSchema, type RegisterState } from "@/lib/validations";

const registerUser = vi.hoisted(() => vi.fn());
vi.mock("@/actions/register", () => ({ registerUser }));

const CONTEXT = {
  sitioid: "ofvq74xp",
  deviceMac: "d2:5e:22:c7:52:d3",
  apMac: "f4:e2:c6:23:5a:3c",
  unifiTimestamp: "1776968986",
  redirectUrl: "javascript:alert(1)",
  ssid: "Comunidad WiFi",
};

const TYPED = {
  Nombre: "María",
  Apellido: "González",
  Documento: "30123456",
  Celular: "1123456789",
  "Correo electrónico": "maria@example.com",
};

// jsdom no implementa <dialog>: se reproduce lo mínimo (atributo open y evento close).
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

beforeEach(() => {
  registerUser.mockReset(); // sin devolver el mock: Vitest lo tomaría como limpieza
});
afterEach(cleanup);

const field = (label: string) =>
  screen.getByLabelText<HTMLInputElement>(new RegExp(`^${label}`));
const termsCheckbox = () =>
  screen.getByRole<HTMLInputElement>("checkbox");
const submitButton = () =>
  screen.getByRole<HTMLButtonElement>("button", { name: /Conectarse|Conectando/ });

function fill() {
  for (const [label, value] of Object.entries(TYPED)) {
    fireEvent.change(field(label), { target: { value } });
  }
  fireEvent.click(termsCheckbox());
}

function expectFilled(container: HTMLElement) {
  for (const [label, value] of Object.entries(TYPED)) {
    expect(field(label).value).toBe(value);
  }
  expect(termsCheckbox().checked).toBe(true);
  for (const [name, value] of Object.entries(CONTEXT)) {
    expect(container.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value).toBe(value);
  }
}

const send = () => act(async () => void fireEvent.click(submitButton()));

describe("envío del formulario", () => {
  it("envía los datos y el contexto a la action", async () => {
    registerUser.mockResolvedValue({ status: "failed" });
    render(<RegisterForm {...CONTEXT} />);
    fill();

    await send();

    const sent = Object.fromEntries(registerUser.mock.calls[0][1] as FormData);
    expect(sent).toMatchObject({ ...CONTEXT, nombre: "María", terms: "true", tipoDocumento: "dni" });
  });

  it.each<[RegisterState["status"], string]>([
    ["failed", MESSAGES.failed],
    ["unavailable", MESSAGES.unavailable.message],
    ["context", MESSAGES.reconnect.message],
  ])("ante %s muestra el aviso y no borra lo escrito", async (status, message) => {
    registerUser.mockResolvedValue({ status });
    const { container } = render(<RegisterForm {...CONTEXT} />);
    fill();

    await send();

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain(message);
    expect(document.activeElement).toBe(alert);
    expectFilled(container);
    expect(submitButton().disabled).toBe(false);
  });

  it("si no se puede llamar a la action no desmonta el formulario", async () => {
    registerUser.mockRejectedValue(new Error("Failed to fetch"));
    const { container } = render(<RegisterForm {...CONTEXT} />);
    fill();

    await send();

    expect(screen.getByRole("alert").textContent).toBe(MESSAGES.network);
    expectFilled(container);
  });

  it("muestra los errores por campo sin borrar lo escrito", async () => {
    registerUser.mockResolvedValue({
      status: "invalid",
      errors: { documento: ["El documento debe tener 7 u 8 dígitos"] },
    });
    const { container } = render(<RegisterForm {...CONTEXT} />);
    fill();

    await send();

    expect(screen.getByText("El documento debe tener 7 u 8 dígitos")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expectFilled(container);
  });

  it("evita el doble envío y muestra el estado de carga", async () => {
    let finish!: (state: RegisterState) => void;
    registerUser.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { container } = render(<RegisterForm {...CONTEXT} />);
    fill();
    const form = container.querySelector("form")!;

    // Dos envíos dentro del mismo tick, antes de que el botón se deshabilite.
    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });

    expect(submitButton().disabled).toBe(true);
    expect(submitButton().textContent).toBe("Conectando…");

    await act(async () => void fireEvent.submit(form));
    await act(async () => finish({ status: "failed" }));

    expect(registerUser).toHaveBeenCalledTimes(1);

    // Terminado el primero se puede reintentar.
    registerUser.mockResolvedValue({ status: "failed" });
    await send();
    expect(registerUser).toHaveBeenCalledTimes(2);
  });

  it("la confirmación es el resultado de la action y no navega", async () => {
    registerUser.mockResolvedValue({ status: "success", minutes: 60 });
    const startUrl = window.location.href;
    const { container } = render(<RegisterForm {...CONTEXT} />);
    fill();

    await send();

    expect(container.querySelector("form")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("¡Ya estás conectado!");
    expect(window.location.href).toBe(startUrl);
  });
});

describe("pantalla de confirmación", () => {
  it("tiene solo los textos acordados, sin enlaces ni botones", () => {
    render(<ConfirmationScreen minutes={60} />);

    const main = screen.getByRole("main");
    expect([...main.querySelectorAll("h1, p")].map((node) => node.textContent)).toEqual([
      "¡Ya estás conectado!",
      "Comunidad WiFi",
      "Tu dispositivo fue autorizado correctamente. Ya podés comenzar a navegar.",
      "Acceso habilitado por 60 minutos.",
    ]);
    expect(main.textContent).toBe(
      [...main.querySelectorAll("h1, p")].map((node) => node.textContent).join("")
    );
    expect(document.querySelectorAll("a, button, script")).toHaveLength(0);
    // Logos del encabezado y del pie, más el ícono.
    expect(document.querySelectorAll("header img, footer img")).toHaveLength(2);
    expect(main.querySelectorAll("img")).toHaveLength(1);
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
  });

  it("usa los minutos configurados", () => {
    render(<ConfirmationScreen minutes={90} />);

    expect(screen.getByText("Acceso habilitado por 90 minutos.")).toBeTruthy();
  });
});

describe("modal de términos", () => {
  const trigger = () => screen.getByRole("button", { name: "términos y condiciones" });
  const dialog = () => document.querySelector("dialog")!;

  it("se abre sin navegar ni enviar, con foco en Cerrar y título accesible", () => {
    render(<RegisterForm {...CONTEXT} />);
    expect(dialog().open).toBe(false);
    expect(trigger().getAttribute("type")).toBe("button");
    expect(document.querySelector('a[href*="terminos"]')).toBeNull();

    fireEvent.click(trigger());

    expect(dialog().open).toBe(true);
    const title = document.getElementById(dialog().getAttribute("aria-labelledby")!);
    expect(title?.textContent).toContain("TÉRMINOS Y CONDICIONES");
    expect(document.activeElement).toBe(
      within(dialog()).getByRole("button", { name: "Cerrar" })
    );
    expect(within(dialog()).getAllByRole("listitem")).toHaveLength(11);
    expect(registerUser).not.toHaveBeenCalled();
  });

  it.each([
    ["el botón Cerrar", () => fireEvent.click(within(dialog()).getByRole("button", { name: "Cerrar" }))],
    ["Escape", () => fireEvent.keyDown(dialog(), { key: "Escape" })],
  ])("se cierra con %s, devuelve el foco y conserva todo", (_how, closeDialog) => {
    const { container } = render(<RegisterForm {...CONTEXT} />);
    fill();

    fireEvent.click(trigger());
    closeDialog();

    expect(dialog().open).toBe(false);
    expect(document.activeElement).toBe(trigger());
    expectFilled(container);
  });
});

describe("textos del formulario", () => {
  it("cada campo tiene su ejemplo y los ejemplos pasan la validación", () => {
    render(<RegisterForm {...CONTEXT} />);
    const example = (label: string) => field(label).placeholder.replace("Ej.: ", "");
    const values = {
      nombre: example("Nombre"),
      apellido: example("Apellido"),
      documento: example("Documento"),
      celular: example("Celular"),
      email: example("Correo electrónico"),
    };

    expect(new Set(Object.values(values)).size).toBe(5);
    expect(registerSchema.safeParse({ ...values, terms: true }).success).toBe(true);
  });

  it("marca los obligatorios con asterisco y deja el correo opcional", () => {
    const { container } = render(<RegisterForm {...CONTEXT} />);
    const labels = [...container.querySelectorAll("label")].map((label) => label.textContent?.trim());

    expect(labels).toEqual([
      "Nombre *",
      "Apellido *",
      "Documento *",
      "Celular *",
      "Correo electrónico (Opcional)",
      "Acepto los",
      "de uso del servicio *",
    ]);
    expect(field("Correo electrónico").required).toBe(false);
    expect(container.textContent).toContain("Wi-Fi público");
  });
});
