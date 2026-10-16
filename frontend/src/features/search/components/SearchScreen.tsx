"use client";
import { CloudOff, Search, SearchX } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListRow } from "@/components/shared/ListRow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { useSearch } from "../hooks/useSearch";

export function SearchScreen() {
  const s = useSearch();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Search" />
      <div className="flex">
        <SearchInput
          key={s.q} // reset the box when the URL changes
          action="/search"
          defaultValue={s.q}
          autoFocus
          placeholder="Booth number, village, name, phone or issue #"
        />
      </div>

      {!s.q ? (
        <EmptyState
          icon={Search}
          title="Find anything in your area"
          message="Try a booth number like 14, a village, a person's name or phone, or an issue like #12."
        />
      ) : s.error ? (
        <EmptyState icon={CloudOff} title="Search failed" message={s.error} />
      ) : s.isLoading ? (
        <div aria-busy aria-label="Searching" className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-56 rounded-lg" />)}
        </div>
      ) : s.nothingFound ? (
        <EmptyState icon={SearchX} title={`Nothing matches “${s.q}”`} message="Check the spelling, or try a booth number or phone." />
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
          {s.sections.map((section) => (
            <Card key={section.title}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {section.title}
                  <span className="rounded-sm bg-neutral-subtle px-1.5 py-0.5 text-xs font-medium tabular-nums text-text-subtle">
                    {section.rows.length}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="px-2">
                {section.rows.length === 0 ? (
                  <p className="px-3 pb-2 text-sm text-text-subtlest">No {section.title.toLowerCase()} found.</p>
                ) : (
                  <ul className="flex flex-col">
                    {section.rows.map(({ key, ...row }) => <ListRow key={key} {...row} />)}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
