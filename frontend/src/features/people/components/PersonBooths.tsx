import Link from "next/link";
import { ConfirmButton } from "@/components/shared/ConfirmButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Booth = { id: number; number: number; village: string; is_contact: boolean; visible: boolean };

type Props = {
  personName: string;
  booths: Booth[];
  canManage: boolean;
  busy: boolean;
  onMakeContact: (boothId: number) => void;
  onRemove: (boothId: number) => void;
};

export function PersonBooths({ personName, booths, canManage, busy, onMakeContact, onRemove }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Booths covered</CardTitle>
      </CardHeader>
      <CardContent className="px-2">
        {booths.length === 0 ? (
          <p className="px-3 py-4 text-sm text-data-red">Not assigned to any booth yet.</p>
        ) : (
          <ul className="flex flex-col">
            {booths.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 rounded-item px-3 py-3 transition-colors hover:bg-surface-soft">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                    {b.visible ? (
                      <Link href={`/booths/${b.id}`} className="hover:underline">
                        Booth {b.number}
                      </Link>
                    ) : (
                      <span>Booth {b.number}</span>
                    )}
                    {b.is_contact && (
                      <span className="rounded-pill bg-tint-sky px-2 py-0.5 text-xs font-medium text-data-blue">Contact</span>
                    )}
                  </div>
                  <p className="truncate text-xs text-ink-muted">{b.village}</p>
                </div>
                {canManage && b.visible && (
                  <div className="flex gap-2">
                    {!b.is_contact && (
                      <ConfirmButton
                        title={`Make ${personName} the contact for Booth ${b.number}?`}
                        description="The booth's current point of contact will be replaced."
                        confirmLabel="Make contact"
                        onConfirm={() => onMakeContact(b.id)}
                        disabled={busy}
                      >
                        Make contact
                      </ConfirmButton>
                    )}
                    <ConfirmButton
                      title={`Remove Booth ${b.number} from ${personName}?`}
                      description="It disappears from their phone straight away."
                      confirmLabel="Remove"
                      destructive
                      onConfirm={() => onRemove(b.id)}
                      disabled={busy}
                      variant="ghost"
                    >
                      Remove
                    </ConfirmButton>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
