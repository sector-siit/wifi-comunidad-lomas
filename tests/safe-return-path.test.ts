import { describe, expect, it } from "vitest";
import { safeReturnPath } from "@/lib/safe-return-path";

describe("safeReturnPath", () => {
  it.each([
    "/guest/s/demo",
    "/guest/s/default",
    "/guest/s/ofvq74xp",
    "/guest/s/Sitio_1-b",
    `/guest/s/${"a".repeat(64)}`,
  ])("acepta la ruta interna %s", (path) => {
    expect(safeReturnPath(path)).toBe(path);
  });

  it.each([
    // URLs externas y protocol-relative
    "https://evil.example",
    "http://evil.example/guest/s/demo",
    "//evil.example",
    "//evil.example/guest/s/demo",
    "///evil.example",
    // Esquemas
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "mailto:a@evil.example",
    // Backslashes
    "\\\\evil.example",
    "/\\evil.example",
    "/guest/s/demo\\..\\..",
    "/guest\\s\\demo",
    // Segmentos con punto
    "/guest/s/.",
    "/guest/s/..",
    "/guest/s/../..",
    "/guest/s/../../terminos-y-condiciones",
    "/guest/../guest/s/demo",
    // Codificaciones que llegan sin decodificar (doble encoding)
    "/guest/s/%2e%2e",
    "/guest/s/%2E%2E%2F%2E%2E",
    "/guest/s/demo%2F..%2F..",
    "/guest/s/demo%5C..",
    "%2F%2Fevil.example",
    "/%2Fevil.example",
    "/guest/s/demo%00",
    // Caracteres de control, espacios y homóglifos
    "/guest/s/demo\n",
    "\n/guest/s/demo",
    "/\t/evil.example",
    " /guest/s/demo",
    "/guest/s/demo ",
    "/guest/s/demo\u0000",
    "/guest/s/demö",
    "/guest/s/demo／..",
    // Formas distintas de /guest/s/{sitio}
    "",
    "/",
    "/bienvenida",
    "/guest/s",
    "/guest/s/",
    "/guest/s/demo/",
    "/guest/s/demo/otra",
    "/guest/s//demo",
    "/guest/s/demo?next=//evil.example",
    "/guest/s/demo#fragmento",
    "/Guest/S/demo",
    "guest/s/demo",
    `/guest/s/${"a".repeat(65)}`,
  ])("rechaza %j", (path) => {
    expect(safeReturnPath(path)).toBe("/");
  });

  it.each([
    undefined,
    null,
    ["/guest/s/demo"],
    ["/guest/s/demo", "https://evil.example"],
    42,
    {},
  ])("rechaza valores que no son string: %j", (value) => {
    expect(safeReturnPath(value)).toBe("/");
  });
});
