import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { TermsContent } from "@/components/terms-content";
import { safeReturnPath } from "@/lib/safe-return-path";
import iconBack from "@/../public/images/chevron-left.svg";

export const metadata: Metadata = {
  title: "Términos y Condiciones - WiFi Comunidad",
  description:
    "Términos y condiciones del servicio WiFi comunitario de Lomas de Zamora",
};

export default async function TerminosPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { from } = await searchParams;
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />

      <main className="flex-1 px-6 pt-6 pb-10 max-w-form mx-auto w-full">
        <div className="flex flex-col gap-section">
          <Link
            href={safeReturnPath(from)}
            className="inline-flex items-center gap-2 text-primary font-bold text-lg leading-[normal] hover:text-primary-hover transition-colors"
          >
            <Image src={iconBack} alt="" width={24} height={24} />
            Atrás
          </Link>

          <TermsContent />
        </div>
      </main>

      <Footer />
    </div>
  );
}
