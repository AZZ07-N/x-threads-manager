import Link from "next/link";

type Action = { href: string; label: string };

type Props = {
  eyebrow: string;
  title: string;
  body: string;
  primary?: Action;
  secondary?: Action;
  ornament?: string;
};

export function EmptyState({
  eyebrow,
  title,
  body,
  primary,
  secondary,
  ornament = "§",
}: Props) {
  return (
    <section
      className="py-24 max-w-2xl drift relative"
      style={{ animationDelay: "120ms" }}
    >
      <div
        aria-hidden
        className="absolute -top-2 -start-14 font-display italic text-[8rem] leading-none text-vermilion/15 select-none pointer-events-none"
      >
        {ornament}
      </div>
      <div className="eyebrow mb-5">{eyebrow}</div>
      <h3 className="font-display italic text-[2.75rem] md:text-5xl leading-[1.1] mb-6 tracking-tight text-ink-soft">
        {title}
      </h3>
      <p className="text-lg text-ink-muted leading-relaxed max-w-md mb-10">
        {body}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {primary && (
          <Link
            href={primary.href}
            className="inline-flex items-center gap-3 bg-ink text-paper px-5 py-3 text-sm font-medium hover:bg-vermilion transition-colors"
          >
            <span className="font-mono text-paper/55 text-[10px]">+</span>
            {primary.label}
          </Link>
        )}
        {secondary && (
          <Link
            href={secondary.href}
            className="inline-flex items-center gap-2 border border-ink/80 px-5 py-3 text-sm font-medium hover:bg-ink hover:text-paper transition-colors"
          >
            {secondary.label}
          </Link>
        )}
      </div>
    </section>
  );
}
