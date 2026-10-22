import Image from "next/image";

type Props = { title: string; description: string };

/** Shared heading block for the auth forms. The brand mark only appears when the hero is hidden. */
export function AuthFormHeader({ title, description }: Props) {
  return (
    <header className="flex flex-col gap-2">
      <div className="mb-2 flex items-center gap-2 lg:hidden">
        <Image src="/icon.svg" alt="" width={32} height={32} className="rounded-lg" loading="eager" />
        <span className="text-sm font-semibold text-text">BoothOps</span>
      </div>
      <h1 className="text-2xl font-bold leading-snug tracking-tight text-text md:text-[28px]">{title}</h1>
      <p className="text-sm leading-relaxed text-text-subtle">{description}</p>
    </header>
  );
}
