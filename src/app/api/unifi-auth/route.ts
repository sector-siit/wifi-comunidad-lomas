import { NextResponse } from "next/server";

// Escenarios del mock. Se eligen por separado para la consulta de estado
// (UNIFI_MOCK_STATUS_SCENARIO) y la autorización (UNIFI_MOCK_AUTH_SCENARIO).
const SCENARIOS = [
  "ok",
  "rc_error",
  "http_400",
  "http_500",
  "timeout",
  "not_json",
  "empty_data",
  "other_mac",
] as const;

type Scenario = (typeof SCENARIOS)[number];

// Mayor que el timeout por defecto del portal (5 s).
const DEFAULT_DELAY_MS = 10_000;

const errorBody = (msg: string, extra: object = {}) => ({
  meta: { rc: "error", msg, ...extra },
  data: [],
});

function readScenario(variable: string): Scenario | null {
  const value = process.env[variable] || "ok";
  return SCENARIOS.find((scenario) => scenario === value) ?? null;
}

function errorResponse(scenario: Scenario): NextResponse | null {
  switch (scenario) {
    case "rc_error":
      return NextResponse.json(errorBody("api.err.NoSiteContext"));
    case "http_400":
      return NextResponse.json(errorBody("api.err.Invalid", { httpcode: 400 }), {
        status: 400,
      });
    case "http_500":
      return new NextResponse("Internal Server Error", { status: 500 });
    case "not_json":
      return new NextResponse("<html><body>mock</body></html>", {
        headers: { "Content-Type": "text/html" },
      });
    default:
      return null;
  }
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      resolve();
    });
  });

export async function POST(request: Request) {
  // Mock sin autenticación: solo se habilita con opt-in explícito. No se usa NODE_ENV
  // porque vale "production" en las imágenes Docker de todos los ambientes.
  if (process.env.ENABLE_UNIFI_MOCK !== "true") {
    return new NextResponse(null, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const isStatus = typeof body === "object" && body !== null && "status" in body;
  const isAuth = typeof body === "object" && body !== null && "auth" in body;

  if (!isStatus && !isAuth) {
    return NextResponse.json(errorBody("api.err.Invalid"), { status: 400 });
  }

  const variable = isStatus
    ? "UNIFI_MOCK_STATUS_SCENARIO"
    : "UNIFI_MOCK_AUTH_SCENARIO";
  const scenario = readScenario(variable);
  if (!scenario) {
    console.error(`[Mock UniFi] ${variable} no válido. Opciones: ${SCENARIOS.join(", ")}`);
    return NextResponse.json(errorBody("mock.err.UnknownScenario"), { status: 500 });
  }

  if (scenario === "timeout") {
    const delay = Number(process.env.UNIFI_MOCK_DELAY_MS) || DEFAULT_DELAY_MS;
    await wait(delay, request.signal);
  }

  const simulatedError = errorResponse(scenario);
  if (simulatedError) return simulatedError;

  // En la consulta de estado, empty_data y other_mac equivalen a ok.
  if (isStatus) {
    return NextResponse.json({ meta: { rc: "ok" }, data: [] });
  }

  const { sitioid, macid, tiempo } = body.auth ?? {};

  if (!sitioid || !macid) {
    return NextResponse.json(errorBody("api.err.Invalid"), { status: 400 });
  }

  if (scenario === "empty_data") {
    return NextResponse.json({ meta: { rc: "ok" }, data: [] });
  }

  const now = Math.floor(Date.now() / 1000);
  const durationMinutes = tiempo ? parseInt(tiempo, 10) : 60;
  const end = now + durationMinutes * 60;
  const otherMac = macid === "00:11:22:33:44:55" ? "00:11:22:33:44:66" : "00:11:22:33:44:55";

  console.log(`[Mock UniFi] Authorizing device:`);
  console.log(`  Site:     ${sitioid}`);
  console.log(`  MAC:      ${macid}`);
  console.log(`  Duration: ${durationMinutes} min`);
  console.log(`  Valid until: ${new Date(end * 1000).toISOString()}`);

  return NextResponse.json({
    meta: { rc: "ok" },
    data: [
      {
        authorized_by: "api",
        start: now,
        site_id: "mock_site_" + sitioid,
        end,
        _id: "mock_" + Date.now(),
        mac: scenario === "other_mac" ? otherMac : macid,
      },
    ],
  });
}
