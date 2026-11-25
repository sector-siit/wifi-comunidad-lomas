// Textos de las pantallas y avisos sin diseño (pendientes de validación).
export const MESSAGES = {
  reconnect: {
    title: "Volvé a conectarte",
    message:
      "No pudimos identificar tu conexión. Desconectate de la red Comunidad WiFi, volvé a conectarte y abrí nuevamente el portal.",
  },
  unavailable: {
    title: "Servicio no disponible",
    message:
      "En este momento no podemos habilitar tu conexión. Intentá nuevamente en unos minutos.",
  },
  loading: "Verificando el servicio…",
  failed:
    "No pudimos completar la autorización. Intentá nuevamente en unos minutos.",
  network:
    "No pudimos comunicarnos con el portal. Verificá que sigas conectado a la red Comunidad WiFi e intentá nuevamente.",
} as const;
