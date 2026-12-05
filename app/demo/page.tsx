import { permanentRedirect } from "next/navigation";

export default function RemovedDemoRoute() {
  permanentRedirect("/dashboard");
}
