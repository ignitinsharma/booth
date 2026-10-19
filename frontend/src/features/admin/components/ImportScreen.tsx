"use client";
import { PageHeader } from "@/components/layout/PageHeader";
import { ImportBody } from "./ImportBody";

export function ImportScreen() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Hundreds of booths should never be typed by hand" title="Import booths & people" />
      <ImportBody />
    </div>
  );
}
