// Única forma aceptada: /guest/s/{sitio}. Es una lista de permitidos: al no admitir
// ".", "%", "\\", ":" ni "/" en {sitio}, quedan afuera las URLs externas, los esquemas,
// los segmentos con punto y las variantes codificadas.
const GUEST_PATH = /^\/guest\/s\/[A-Za-z0-9_-]{1,64}$/;

export function safeReturnPath(value: unknown): string {
  return typeof value === "string" && GUEST_PATH.test(value) ? value : "/";
}
