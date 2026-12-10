import Link from "next/link";
import { FLOORS } from "@/lib/building";

export default function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-graphite-950">
      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 text-sm text-white/50 sm:grid-cols-3 sm:px-8">
        <div>
          <p className="font-display text-base !font-medium tracking-[0.5em] text-white/80">MONOLITH</p>
          <p className="mt-2">Living above the ordinary.</p>
        </div>
        <div>
          <p className="eyebrow mb-3">Floors</p>
          <ul className="space-y-1">
            {FLOORS.map((f) => (
              <li key={f.level}>
                <Link href={`/floors/${f.level}`} className="hover:text-white">
                  {f.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-3">Visit</p>
          <p>Sales gallery open daily, 10am to 7pm, by appointment.</p>
          <Link href="/#contact" className="mt-2 inline-block text-glow hover:underline">
            Book a viewing
          </Link>
        </div>
      </div>
      <p className="pb-8 text-center text-xs text-white/30">
        © {2026} Monolith Residences. Building visualisation drawn in code with three.js.
      </p>
    </footer>
  );
}
