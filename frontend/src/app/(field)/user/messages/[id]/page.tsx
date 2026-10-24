import { redirect } from "next/navigation";

export default async function FieldThreadPage({ params }: PageProps<"/user/messages/[id]">) {
  const { id } = await params;
  redirect(`/user/messages?thread=${encodeURIComponent(id)}`);
}
