import type { ComponentType } from "react";
import { describe, expect, it } from "vitest";
import BienvenidaPage from "@/app/bienvenida/page";
import { renderHtml } from "./render";

// La página ya no declara props; se le pasan igual para comprobar que las ignora.
const Page = BienvenidaPage as ComponentType<{
  searchParams: Promise<{ url?: string | string[] }>;
}>;

const render = (url?: string | string[]) =>
  renderHtml(<Page searchParams={Promise.resolve({ url })} />);

describe("/bienvenida", () => {
  it.each([
    "</script><script>alert(1)</script>",
    "javascript:alert(1)",
    "https://evil.example/phishing",
  ])("ignora el parámetro url: %s", async (payload) => {
    const html = await render(payload);

    expect(html).toBe(await render(undefined));
    expect(html).not.toContain("alert(1)");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("evil.example");
  });

  it("no incluye scripts, redirección automática ni enlaces para continuar", async () => {
    const html = await render("javascript:alert(1)");

    expect(html).not.toContain("<script");
    expect(html).not.toContain("setTimeout");
    expect(html).not.toContain("window.location");
    expect(html).not.toContain('http-equiv="refresh"');
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("Continuar navegando");
    expect(html).not.toMatch(/redirigido automaticamente/i);
    expect(html).toContain("Listo, ya podes navegar");
    expect(html).toContain("Podes cerrar esta ventana");
  });
});
