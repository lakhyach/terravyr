import TerraSite from "@/components/marketing/TerraSite";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/",
  title: "Terravyr — Supplier Evidence Workflow Prototype",
  description:
    "Terravyr is a portfolio prototype exploring supplier evidence workflows. Demo records are illustrative; it is not a live compliance service.",
});

export default function HomePage() {
  return <TerraSite />;
}
