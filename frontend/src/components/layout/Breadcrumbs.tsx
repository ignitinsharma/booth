"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { adminNav, mainNav } from "@/config/nav";

const SECTIONS = [...mainNav, ...adminNav].sort((a, b) => b.href.length - a.href.length);

/** "BoothOps › Section" from the URL; the section is a link once you are deeper than it (e.g. a booth's page). */
export function Breadcrumbs() {
  const pathname = usePathname();
  if (pathname.startsWith("/user")) return null;
  const section = SECTIONS.find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`));
  const deeper = !!section && pathname !== section.href;
  return (
    <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-1 text-sm text-text-subtle">
      <Link href="/dashboard" className="rounded-sm hover:text-text hover:underline">BoothOps</Link>
      {section && section.href !== "/dashboard" && (
        <>
          <ChevronRight size={14} strokeWidth={1.75} className="text-text-subtlest" aria-hidden />
          {deeper ? (
            <Link href={section.href} className="rounded-sm hover:text-text hover:underline">{section.label}</Link>
          ) : (
            <span aria-current="page">{section.label}</span>
          )}
        </>
      )}
    </nav>
  );
}
