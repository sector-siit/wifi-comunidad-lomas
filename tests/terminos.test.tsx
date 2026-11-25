import { describe, expect, it } from "vitest";
import TerminosPage from "@/app/terminos-y-condiciones/page";
import { renderHtml } from "./render";

async function backHref(from?: string | string[]) {
  const page = await TerminosPage({
    searchParams: Promise.resolve({ from }),
  });
  const html = await renderHtml(page);
  const hrefs = [...html.matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1]);

  expect(hrefs).toHaveLength(1);
  return hrefs[0];
}

describe("enlace Atras de /terminos-y-condiciones", () => {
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
