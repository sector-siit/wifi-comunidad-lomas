import { describe, expect, it } from "vitest";
import TerminosPage from "@/app/terminos-y-condiciones/page";
import { TermsContent } from "@/components/terms-content";
import { renderHtml } from "./render";

async function renderPage(from?: string | string[]) {
  return renderHtml(await TerminosPage({ searchParams: Promise.resolve({ from }) }));
}

async function backHref(from?: string | string[]) {
  const html = await renderPage(from);
  const hrefs = [...html.matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1]);

  expect(hrefs).toHaveLength(1);
  return hrefs[0];
}

describe("enlace Atrás de /terminos-y-condiciones", () => {
  it("vuelve al formulario del sitio", async () => {
    expect(await backHref("/guest/s/ofvq74xp")).toBe("/guest/s/ofvq74xp");
  });

  it.each([
    undefined,
    "https://evil.example",
    "//evil.example",
    "javascript:alert(1)",
    "/\\evil.example",
    "/guest/s/..",
    ["/guest/s/demo", "https://evil.example"],
  ])("usa / cuando from es %j", async (from) => {
    expect(await backHref(from)).toBe("/");
  });
});

describe("texto de los términos", () => {
  it("la página usa el mismo contenido que el modal", async () => {
    expect(await renderPage()).toContain(await renderHtml(<TermsContent />));
  });

  it("conserva las listas con viñetas y no quedan palabras sin tilde", async () => {
    const html = await renderHtml(<TermsContent />);
    const text = html.replace(/<[^>]*>/g, " ");

    expect(html.match(/<ul class="list-disc/g)).toHaveLength(2);
    expect(html.match(/<li>/g)).toHaveLength(11);
    expect(text).not.toMatch(
      /\b(terminos|conexion|informacion|autorizacion|publicos?|publicas|aceptacion|traves|danos|perdidas?|sera|podra|estara|tecnicos|prestacion|administracion|tecnologias|realizara|adoptandose)\b/i
    );
  });
});
