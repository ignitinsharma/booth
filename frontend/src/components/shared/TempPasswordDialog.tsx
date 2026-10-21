import { Check, Copy } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type Props = {
  personName: string;
  password: string | null;
  copied: boolean;
  onCopy: () => void;
  onClose: () => void;
  /** Set for a brand-new person: the dialog then reads as their login details. */
  phone?: string | null;
};

/** Shows a freshly generated temporary password once. */
export function TempPasswordDialog({ personName, password, copied, onCopy, onClose, phone }: Props) {
  return (
    <AlertDialog open={!!password} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{phone ? `Login for ${personName}` : `New password for ${personName}`}</AlertDialogTitle>
          <AlertDialogDescription>
            {phone && <>Phone {phone}. </>}Share the temporary password with them privately. It is shown only once.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-center gap-2 rounded-md bg-neutral-subtle px-4 py-3">
          <code className="flex-1 text-lg font-medium tracking-wide text-text">{password}</code>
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
