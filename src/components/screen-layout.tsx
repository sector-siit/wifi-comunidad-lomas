import { Header } from "@/components/header";
import { Footer } from "@/components/footer";

/** Pantalla completa con encabezado y pie institucionales. */
export function ScreenLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />

      <main className="flex-1 flex flex-col items-center px-6 py-10 max-w-form mx-auto w-full gap-field">
        {children}
      </main>

      <Footer />
    </div>
  );
}
