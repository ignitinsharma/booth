import { Check, Copy } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type Props = { personName: string; password: string | null; copied: boolean; onCopy: () => void; onClose: () => void };

/** Shows a freshly generated temporary password once. */
export function TempPasswordDialog({ personName, password, copied, onCopy, onClose }: Props) {
  return (
    <AlertDialog open={!!password} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>New password for {personName}</AlertDialogTitle>
          <AlertDialogDescription>Share it with them now. It is shown only once.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-center gap-2 rounded-item bg-surface-soft px-4 py-3">
          <code className="flex-1 text-lg font-medium tracking-wide text-ink">{password}</code>
          <Button variant="outline" size="sm" onClick={onCopy}>
            {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <AlertDialogFooter>
          <AlertDialogAction onClick={onClose}>Done</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
