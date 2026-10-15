import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConstituencyPicker } from "./ConstituencyPicker";

type Props = {
  name: string | null;
  constituencies: { id: number; name: string }[];
  selected: number[];
  saving: boolean;
  error: string;
  onToggle: (id: number) => void;
  onSave: () => void;
  onClose: () => void;
};

export function ConstituenciesDialog({ name, constituencies, selected, saving, error, onToggle, onSave, onClose }: Props) {
  return (
    <Dialog open={!!name} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Constituencies for {name}</DialogTitle>
          <DialogDescription>They see every booth in the constituencies you pick</DialogDescription>
        </DialogHeader>
        <ConstituencyPicker constituencies={constituencies} selected={selected} onToggle={onToggle} />
        {error && <p role="alert" className="text-sm text-data-red">{error}</p>}
        <DialogFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={onSave} disabled={saving}>
            {saving && <Loader2 className="animate-spin" />}
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
