import { ChoiceGroup } from "@/components/ui/choice-group";
import { CONTACT_OPTIONS } from "@/features/people/hooks/useAssignForm";
import type { Contact } from "@/features/people/types";

type Props = { value: Contact; onChange: (value: Contact) => void };

export function PointOfContactToggle({ value, onChange }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-text">Point of contact</span>
      <ChoiceGroup label="Point of contact" items={CONTACT_OPTIONS} value={value} onChange={onChange} wrap />
    </div>
  );
}
