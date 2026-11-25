"use server";

import { prisma } from "@/lib/db";
import { describeError, logOperation } from "@/lib/log";
import { parsePortalContext } from "@/lib/portal-context";
import { authorizeDevice, checkUnifiStatus } from "@/lib/unifi";
import { registerSchema, type RegisterState } from "@/lib/validations";

export async function registerUser(
  _prevState: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  const field = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" ? value : "";
  };

  // 1. Validar. El contexto llega en campos ocultos: se revalida igual que al ingresar.
  const parsed = parsePortalContext({
    sitioid: field("sitioid"),
    deviceMac: field("deviceMac"),
    apMac: field("apMac"),
    unifiTimestamp: field("unifiTimestamp"),
    redirectUrl: field("redirectUrl"),
    ssid: field("ssid"),
  });
  if (!parsed.ok) {
    logOperation({
      operacion: "contexto",
      resultado: "error",
      error: `${parsed.invalid} ausente o inválido`,
    });
    return { status: "context" };
  }

  const validated = registerSchema.safeParse({
    nombre: field("nombre"),
    apellido: field("apellido"),
    documento: field("documento"),
    tipoDocumento: field("tipoDocumento"),
    celular: field("celular"),
    email: field("email"),
    terms: formData.get("terms") === "true",
  });
  if (!validated.success) {
    return { status: "invalid", errors: validated.error.flatten().fieldErrors };
  }

  const { context } = parsed;
  const data = validated.data;
  const target = { sitio: context.sitioid, mac: context.deviceMac };

  // 2. Estado del controlador.
  const status = await checkUnifiStatus();
  if (!status.ok) {
    logOperation({
      ...target,
      operacion: "estado",
      resultado: "error",
      error: `${status.kind}: ${status.detail}`,
    });
    return { status: "unavailable" };
  }
  logOperation({ ...target, operacion: "estado", resultado: "ok" });

  // 3. Guardar. Si falla, no se autoriza.
  try {
    await prisma.wifiComunidadRegistro.create({
      data: {
        nombre: data.nombre,
        apellido: data.apellido,
        documento: data.documento,
        tipoDocumento: data.tipoDocumento || "dni",
        celular: data.celular,
        email: data.email || null,
        sitioid: context.sitioid,
        apMac: context.apMac,
        deviceMac: context.deviceMac,
        ssid: context.ssid,
        redirectUrl: context.redirectUrl,
        unifiTimestamp: context.unifiTimestamp
          ? BigInt(context.unifiTimestamp)
          : null,
      },
    });
  } catch (error) {
    logOperation({
      ...target,
      operacion: "registro",
      resultado: "error",
      error: describeError(error),
    });
    return { status: "failed" };
  }

  // 4. Autorizar.
  const authorization = await authorizeDevice(context.sitioid, context.deviceMac);
  if (!authorization.ok) {
    logOperation({
      ...target,
      operacion: "autorizacion",
      resultado: "error",
      error: `${authorization.kind}: ${authorization.detail}`,
    });
    return { status: "failed" };
  }
  logOperation({ ...target, operacion: "autorizacion", resultado: "ok" });

  // 5. Actualizar. El dispositivo ya está autorizado: si esto falla se informa el
  // éxito igual y queda registrada la inconsistencia.
  try {
    await prisma.wifiComunidadRegistro.updateMany({
      where: {
        deviceMac: context.deviceMac,
        sitioid: context.sitioid,
        authorized: false,
      },
      data: {
        authorized: true,
      },
    });
  } catch (error) {
    logOperation({
      ...target,
      operacion: "actualizacion",
      resultado: "inconsistencia",
      error: `autorizado en UniFi sin marcar en la base: ${describeError(error)}`,
    });
  }

  return { status: "success", minutes: authorization.minutes };
}
