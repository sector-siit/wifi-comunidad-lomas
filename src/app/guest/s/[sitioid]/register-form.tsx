"use client";

import { startTransition, useActionState, useEffect, useState, useRef } from "react";
import { registerUser } from "@/actions/register";
import type { RegisterState } from "@/lib/validations";
import Image from "next/image";
import { ConfirmationScreen } from "@/components/confirmation-screen";
import { Footer } from "@/components/footer";
import { TermsModal } from "@/components/terms-modal";
import { MESSAGES } from "@/lib/messages";
import type { PortalContext } from "@/lib/portal-context";
import logoForm from "@/../public/images/logo-form.png";
import iconInfo from "@/../public/images/icon-info.svg";
import iconChevron from "@/../public/images/icon-chevron-right.svg";

const DOCUMENT_MAX_LENGTH = 8;

const sanitizeDocumentInput = (value: string) =>
  value.replace(/\D/g, "").slice(0, DOCUMENT_MAX_LENGTH);

const sanitizeCelularInput = (value: string) =>
  value.replace(/\D/g, "").slice(0, 10);

const sanitizeTextoInput = (value: string) =>
  value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]/g, "");

const BANNER_MESSAGES: Partial<Record<RegisterState["status"], string>> = {
  context: `${MESSAGES.reconnect.title}. ${MESSAGES.reconnect.message}`,
  unavailable: `${MESSAGES.unavailable.title}. ${MESSAGES.unavailable.message}`,
  failed: MESSAGES.failed,
  network: MESSAGES.network,
};

// Si la llamada falla (p. ej. se cae el Wi-Fi) no se deja que el error desmonte
// el formulario: se perdería lo escrito.
async function submitRegistration(
  previous: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  try {
    return await registerUser(previous, formData);
  } catch {
    return { status: "network" };
  }
}

export function RegisterForm({
  sitioid,
  apMac,
  deviceMac,
  unifiTimestamp,
  redirectUrl,
  ssid,
}: PortalContext) {
  const [state, formAction, pending] = useActionState(submitRegistration, {
    status: "idle",
  });
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [celular, setCelular] = useState("");
  const sendingRef = useRef(false);
  const bannerRef = useRef<HTMLDivElement>(null);

  const errors = state.status === "invalid" ? state.errors : undefined;
  const banner = BANNER_MESSAGES[state.status];

  useEffect(() => {
    if (!pending) sendingRef.current = false;
  }, [pending]);

  // El aviso queda arriba y el botón abajo: se lleva el foco para que se vea.
  useEffect(() => {
    bannerRef.current?.focus();
  }, [state]);

  // Se envía a mano porque <form action> vacía los campos al terminar la action.
  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    // El botón se deshabilita recién en el siguiente render; la ref bloquea ya.
    if (pending || sendingRef.current) return;
    sendingRef.current = true;
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  };

  if (state.status === "success") {
    return <ConfirmationScreen minutes={state.minutes} />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-page">
      <div className="w-full max-w-form shadow-card relative overflow-hidden">
        <div className="absolute inset-0 bg-card bg-cover bg-center blur-sm" />
        <div className="absolute inset-0" />
        <div className="relative z-10 px-4 pt-12 pb-12">
          <div className="bg-white rounded-t-2xl px-4 py-8 flex flex-col items-center gap-6">
            <Image
              src={logoForm}
              alt="Plazas y Parques Conectados"
              width={359}
              height={100}
              className="h-auto w-full max-w-form-logo"
              priority
            />

            <div className="flex flex-col items-center gap-1.5">
              <h1 className="text-center text-primary font-bold text-title">
                Conectate gratis en tu plaza
              </h1>
              <p className="text-center text-primary font-normal text-2xl leading-[normal]">
                Wi-Fi público para estudiar, trabajar o comunicarte
              </p>
            </div>

            {banner && (
              <div
                ref={bannerRef}
                role="alert"
                tabIndex={-1}
                className="self-stretch p-3 bg-error/10 border border-error/30 rounded text-error text-base"
              >
                {banner}
              </div>
            )}

            <form
              action={formAction}
              onSubmit={handleSubmit}
              className="self-stretch flex flex-col gap-4"
            >
              <input type="hidden" name="sitioid" value={sitioid} />
              <input type="hidden" name="apMac" value={apMac} />
              <input type="hidden" name="deviceMac" value={deviceMac} />
              <input type="hidden" name="ssid" value={ssid} />
              <input type="hidden" name="redirectUrl" value={redirectUrl} />
              <input type="hidden" name="unifiTimestamp" value={unifiTimestamp} />

              <div>
                <label htmlFor="nombre" className="block font-bold text-primary mb-1 text-base leading-[normal]">
                  Nombre *
                </label>
                <input
                  type="text"
                  id="nombre"
                  name="nombre"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(sanitizeTextoInput(e.target.value))}
                  className="w-full h-12 px-4 text-base text-primary placeholder-primary-400 bg-white border border-primary-400 rounded focus:outline-none focus:ring-1 focus:ring-primary-400"
                  placeholder="Ej.: María"
                />
                {errors?.nombre && (
                  <p className="mt-1 text-base text-error">{errors.nombre[0]}</p>
                )}
              </div>

              <div>
                <label htmlFor="apellido" className="block font-bold text-primary mb-1 text-base leading-[normal]">
                  Apellido *
                </label>
                <input
                  type="text"
                  id="apellido"
                  name="apellido"
                  required
                  value={apellido}
                  onChange={(e) => setApellido(sanitizeTextoInput(e.target.value))}
                  className="w-full h-12 px-4 text-base text-primary placeholder-primary-400 bg-white border border-primary-400 rounded focus:outline-none focus:ring-1 focus:ring-primary-400"
                  placeholder="Ej.: González"
                />
                {errors?.apellido && (
                  <p className="mt-1 text-base text-error">{errors.apellido[0]}</p>
                )}
              </div>

              <DocumentTypeInput
                label="Documento"
                documentNumberName="documento"
                placeholder="Ej.: 30123456"
                error={errors?.documento?.[0]}
              />

              <div>
                <label htmlFor="celular" className="block font-bold text-primary mb-1 text-base leading-[normal]">
                  Celular *
                </label>
                <input
                  type="tel"
                  id="celular"
                  name="celular"
                  required
                  value={celular}
                  onChange={(e) => setCelular(sanitizeCelularInput(e.target.value))}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={10}
                  className="w-full h-12 px-4 text-base text-primary placeholder-primary-400 bg-white border border-primary-400 rounded focus:outline-none focus:ring-1 focus:ring-primary-400"
                  placeholder="Ej.: 1123456789"
                />
                {errors?.celular && (
                  <p className="mt-1 text-base text-error">{errors.celular[0]}</p>
                )}
              </div>

              <div>
                <label htmlFor="email" className="block font-bold text-primary mb-1 text-base leading-[normal]">
                  Correo electrónico (Opcional)
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  className="w-full h-12 px-4 text-base text-primary placeholder-primary-400 bg-white border border-primary-400 rounded focus:outline-none focus:ring-1 focus:ring-primary-400"
                  placeholder="Ej.: nombre@ejemplo.com"
                />
                {errors?.email && (
                  <p className="mt-1 text-base text-error">{errors.email[0]}</p>
                )}
              </div>

              <div className="flex items-start gap-2 py-2">
                <input
                  type="checkbox"
                  id="terms"
                  name="terms"
                  value="true"
                  className="size-6 shrink-0 appearance-none bg-[url(/images/icon-checkbox.svg)] bg-contain accent-primary checked:appearance-auto checked:bg-none focus-visible:outline-2 focus-visible:outline-primary"
                />
                <div className="text-base leading-[normal] text-foreground">
                  <label htmlFor="terms">Acepto los</label>{" "}
                  <TermsModal label="términos y condiciones" />{" "}
                  <label htmlFor="terms">de uso del servicio *</label>
                </div>
              </div>
              {errors?.terms && (
                <p className="text-base text-error">{errors.terms[0]}</p>
              )}

              <button
                type="submit"
                disabled={pending}
                aria-busy={pending}
                className="w-full h-12 px-4 bg-primary text-white font-bold text-lg rounded hover:bg-primary-hover focus:outline-none focus:ring-1 focus:ring-primary focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
              >
                {pending ? "Conectando…" : "Conectarse"}
              </button>

              <div className="flex items-start gap-4 p-4 bg-info-bg border border-info rounded-lg">
                <Image src={iconInfo} alt="" width={24} height={24} className="shrink-0" />
                <div className="flex flex-col gap-2">
                  <p className="text-info font-bold text-xl leading-[normal]">
                    Whatsapp de la Comunidad
                  </p>
                  <p className="text-info font-normal text-lg leading-[normal]">
                    Ante cualquier consulta o solicitud escribinos al{" "}
                    <a
                      href="https://wa.me/5491121937726"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-bold hover:opacity-80"
                    >
                      1121937726
                    </a>
                  </p>
                </div>
              </div>
            </form>
          </div>

          <Footer className="rounded-b-2xl" />
        </div>
      </div>
    </div>
  );
}

function DocumentTypeInput({
  label,
  documentNumberName,
  placeholder,
  error,
}: {
  label: string;
  documentNumberName: string;
  placeholder: string;
  error?: string;
}) {
  const [docNumber, setDocNumber] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div>
      <label
        htmlFor={documentNumberName}
        className="block font-bold text-primary mb-1 text-base leading-[normal]"
      >
        {label} *
      </label>

      <input type="hidden" name="tipoDocumento" value="dni" />

      <div ref={dropdownRef} className="relative flex h-12 border border-primary-400 rounded">
        <div className="relative h-full">
          <button
            type="button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center justify-between gap-2 px-4 w-[129px] h-full bg-primary text-white hover:bg-primary-600 focus:outline-none focus:ring-1 focus:ring-primary-400 rounded-l"
          >
            <span className="text-base font-normal">DNI</span>
            <Image
              src={iconChevron}
              alt=""
              width={24}
              height={24}
              className={`transition-transform duration-200 ${isDropdownOpen ? "-rotate-90" : "rotate-90"}`}
            />
          </button>

          {isDropdownOpen && (
            <div className="absolute top-full left-0 z-50 w-full bg-white border border-gray-200 rounded shadow-lg mt-1 min-w-max">
              <button
                type="button"
                onClick={() => setIsDropdownOpen(false)}
                className="w-full px-3 py-2 text-left text-sm text-gray-900 hover:bg-gray-100"
              >
                DNI
              </button>
            </div>
          )}
        </div>

        <div className="flex-1">
          <input
            type="text"
            id={documentNumberName}
            name={documentNumberName}
            required
            value={docNumber}
            onChange={(e) => setDocNumber(sanitizeDocumentInput(e.target.value))}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={DOCUMENT_MAX_LENGTH}
            placeholder={placeholder}
            className="w-full px-4 h-full text-base text-primary placeholder-primary-400 bg-white rounded-r focus:outline-none focus:ring-1 focus:ring-primary-400"
          />
        </div>
      </div>

      {error && <p className="mt-1 text-base text-error">{error}</p>}
    </div>
  );
}
