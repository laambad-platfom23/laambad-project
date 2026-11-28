import { cn } from "@/lib/utils";

/** The navy band at the top of /diplomas and /learning-paths. */
export function ProgramHero({
  eyebrow,
  title,
  text,
  icon: Icon,
  chips,
}: {
  eyebrow: string;
  title: string;
  text: string;
  icon: React.ComponentType<{ className?: string }>;
  chips: string[];
}) {
  return (
    <section className="relative overflow-hidden bg-[#0B1F3A] text-white dark:bg-[#061528]">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:48px_48px]"
        aria-hidden
      />
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-white/10" aria-hidden />
      <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border border-[#E84A27]/30" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
        <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#FF8A66]">
          <Icon className="h-4 w-4" /> {eyebrow}
        </p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">{text}</p>
        {chips.length ? (
          <div className="mt-6 flex flex-wrap gap-2.5">
            {chips.map((c) => (
              <span key={c} className={cn("rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-sm font-semibold backdrop-blur-sm")}>
                {c}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
