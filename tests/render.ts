import type { ReactNode } from "react";
import { prerender } from "react-dom/static.edge";

/** Renderiza a HTML en el servidor, esperando a los Server Components async. */
export async function renderHtml(node: ReactNode): Promise<string> {
  const { prelude } = await prerender(node);
  return new Response(prelude).text();
}
