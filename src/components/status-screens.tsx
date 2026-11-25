import { ScreenLayout } from "@/components/screen-layout";
import { MESSAGES } from "@/lib/messages";

function Notice({ title, message }: { title: string; message: string }) {
  return (
    <ScreenLayout>
      <h1 className="text-center text-primary font-bold text-title">{title}</h1>
      <p className="text-center text-primary font-normal text-2xl max-w-lg">
        {message}
      </p>
    </ScreenLayout>
  );
}

export function ReconnectScreen() {
  return <Notice {...MESSAGES.reconnect} />;
}

export function UnavailableScreen() {
  return <Notice {...MESSAGES.unavailable} />;
}

export function LoadingScreen() {
  return (
    <ScreenLayout>
      <div role="status" className="flex flex-col items-center gap-field py-10">
        <span
          aria-hidden="true"
          className="h-12 w-12 rounded-full border-4 border-primary-400 border-t-transparent animate-spin"
        />
        <p className="text-center text-primary font-bold text-2xl">
          {MESSAGES.loading}
        </p>
      </div>
    </ScreenLayout>
  );
}
