import { ReconnectScreen } from "@/components/status-screens";

// Sin contexto de UniFi no hay dispositivo que autorizar.
export default function HomePage() {
  return <ReconnectScreen />;
}
