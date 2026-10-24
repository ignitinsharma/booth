import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Contact } from "@/features/people/types";
import { PointOfContactToggle } from "./PointOfContactToggle";

type Props = {
  personItems: { value: string; label: string }[];
  personId: string;
  onPersonChange: (id: string | null) => void;
  isNew: boolean;
  name: string;
  phone: string;
  existingName?: string;
  existingPhone?: string;
  onNameChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  contact: Contact;
  onContactChange: (value: Contact) => void;
};

export function AssignForm({ personItems, personId, onPersonChange, isNew, name, phone, existingName, existingPhone, onNameChange, onPhoneChange, contact, onContactChange }: Props) {
  return (
    <div className="min-h-0 overflow-y-auto overscroll-contain pr-1">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Label htmlFor="assign-person">Person</Label>
          <Select items={personItems} value={personId} onValueChange={(value) => onPersonChange(value as string | null)}>
            <SelectTrigger id="assign-person" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {personItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="assign-name">Name</Label>
            <Input id="assign-name" value={isNew ? name : existingName ?? ""} onChange={(event) => onNameChange(event.target.value)} placeholder="Harpreet Singh" autoComplete="off" readOnly={!isNew} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="assign-phone">Phone</Label>
            <Input id="assign-phone" type="tel" inputMode="numeric" value={isNew ? phone : existingPhone ?? ""} onChange={(event) => onPhoneChange(event.target.value)} placeholder="98140 12345" autoComplete="off" readOnly={!isNew} />
          </div>
        </div>

        <PointOfContactToggle value={contact} onChange={onContactChange} />
        <p className="text-xs leading-relaxed text-text-subtlest">The booths appear on their phone immediately, each with its own task list and daily update.</p>
      </div>
    </div>
  );
}
