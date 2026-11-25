import "server-only";

// Registro mínimo de operaciones (el logger estructurado completo queda para más adelante).
// Solo admite datos técnicos: nunca nombre, documento, celular ni correo.
export type LogEntry = {
  operacion: "contexto" | "estado" | "registro" | "autorizacion" | "actualizacion";
  resultado: "ok" | "error" | "inconsistencia";
  sitio?: string;
  mac?: string;
  error?: string;
};

export function logOperation({ operacion, resultado, sitio, mac, error }: LogEntry) {
  const line = JSON.stringify({
    fecha: new Date().toISOString(),
    operacion,
    resultado,
    sitio: sitio ?? null,
    mac: mac ?? null,
    error: error ?? null,
  });

  if (resultado === "ok") console.info(line);
  else console.error(line);
}

const SAFE_TOKEN = /^[A-Za-z0-9_.-]{1,64}$/;

/**
 * Describe un error solo con su nombre y código. El mensaje y las propiedades se
 * omiten a propósito: los errores de Prisma pueden incluir los datos del registro.
 */
export function describeError(error: unknown): string {
  const { name, code } = (error ?? {}) as { name?: unknown; code?: unknown };
  const parts = [name, code].filter(
    (part): part is string => typeof part === "string" && SAFE_TOKEN.test(part)
  );
  return parts.join(" ") || "error desconocido";
}
