import { useEffect, useRef } from "react";
import Image from "next/image";
import { ScreenLayout } from "@/components/screen-layout";
import checkmarkIcon from "@/../public/images/checkmark.svg";

/** Solo se muestra como resultado de una autorización exitosa; no redirige. */
export function ConfirmationScreen({ minutes }: { minutes: number }) {
  const titleRef = useRef<HTMLHeadingElement>(null);

  // Reemplaza al formulario: lleva el foco (y el scroll) al resultado.
  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  return (
    <ScreenLayout>
      <div className="flex flex-col items-center gap-1.5">
        <Image
          src={checkmarkIcon}
          alt=""
          width={72}
          height={71}
          className="shrink-0"
        />
        <h1
          ref={titleRef}
          tabIndex={-1}
          className="text-center text-primary font-bold text-title focus:outline-none"
        >
          ¡Ya estás conectado!
        </h1>
      </div>

      <p className="w-full text-primary font-bold text-2xl leading-[normal]">
        Comunidad WiFi
      </p>

      <p className="w-full text-primary font-normal text-2xl leading-[normal]">
        Tu dispositivo fue autorizado correctamente. Ya podés comenzar a navegar.
      </p>

      <p className="w-full text-primary font-normal text-2xl leading-[normal]">
        {`Acceso habilitado por ${minutes} minutos.`}
      </p>
    </ScreenLayout>
  );
}
