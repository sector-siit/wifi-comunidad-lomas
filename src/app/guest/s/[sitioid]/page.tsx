import { connection } from "next/server";
import { ReconnectScreen, UnavailableScreen } from "@/components/status-screens";
import { logOperation } from "@/lib/log";
import { parsePortalContext } from "@/lib/portal-context";
import { checkUnifiStatus } from "@/lib/unifi";
import { RegisterForm } from "./register-form";

type Param = string | string[] | undefined;

export default async function GuestPage({
  params,
  searchParams,
}: {
  params: Promise<{ sitioid: string }>;
  searchParams: Promise<{
    ap?: Param;
    id?: Param;
    t?: Param;
    url?: Param;
    ssid?: Param;
  }>;
}) {
  // El estado de UniFi se consulta en cada ingreso: la página nunca se prerenderiza.
  await connection();

  const { sitioid } = await params;
  const query = await searchParams;

  // Los parámetros repetidos llegan como array y se tratan como no válidos.
  const parsed = parsePortalContext({
    sitioid,
    deviceMac: query.id,
    apMac: query.ap,
    unifiTimestamp: query.t,
    redirectUrl: query.url,
    ssid: query.ssid,
  });

  if (!parsed.ok) {
    logOperation({
      operacion: "contexto",
      resultado: "error",
      error: `${parsed.invalid} ausente o inválido`,
    });
    return <ReconnectScreen />;
  }

  const { context } = parsed;
  const status = await checkUnifiStatus();

  logOperation({
    operacion: "estado",
    resultado: status.ok ? "ok" : "error",
    sitio: context.sitioid,
    mac: context.deviceMac,
    error: status.ok ? undefined : `${status.kind}: ${status.detail}`,
  });

  if (!status.ok) return <UnavailableScreen />;

  return <RegisterForm {...context} />;
}
