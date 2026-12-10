import Link from "next/link";
import HomeExperience from "@/components/home/HomeExperience";
import ContactSection from "@/components/ContactSection";
import Reveal from "@/components/Reveal";
import { FLOORS, availableCount, formatINR, isPenthouse } from "@/lib/building";

const FEATURES = [
  { title: "Cantilevered living", body: "Each home sits in its own concrete frame that steps out over the street, with a deep balcony, glass railing and planters." },
  { title: "Wood and stone", body: "Warm oak floors, wood slat screens and marble bathrooms set against raw, board-marked concrete." },
  { title: "Two homes a floor", body: "Only ten residences in total. Every home is a corner home, with light on three sides." },
  { title: "Planted podium", body: "A recessed glass lobby on a landscaped podium, with palms and gardens between the street and your front door." },
];

export default function Home() {
  return (
    <>
      <HomeExperience />

      <section id="about" className="relative mx-auto max-w-7xl scroll-mt-24 px-5 py-28 sm:px-8">
        <Reveal>
          <p className="eyebrow">About Monolith</p>
          <h2 className="font-display mt-3 max-w-3xl text-4xl leading-tight text-white sm:text-6xl">
            Five storeys of quiet concrete, warm wood and light.
          </h2>
          <p className="mt-6 max-w-2xl text-white/60">
            Monolith is a boutique residence of ten one-bedroom homes, two on every floor, crowned by a pair of penthouses.
            Explore the building above, open any floor plan, step inside each room in 3D and book a private viewing or a
            short stay.
          </p>
        </Reveal>
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i * 100}>
              <div className="glass h-full rounded-2xl p-6">
                <p className="font-display text-2xl text-white">{f.title}</p>
                <p className="mt-3 text-sm leading-relaxed text-white/60">{f.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-28 sm:px-8">
        <Reveal>
          <p className="eyebrow">The floors</p>
          <h2 className="font-display mt-3 text-4xl text-white sm:text-5xl">Choose your level</h2>
        </Reveal>
        <div className="mt-10 divide-y divide-white/10 border-y border-white/10">
          {[...FLOORS].reverse().map((f, i) => {
            const gold = f.apartments.some(isPenthouse);
            return (
              <Reveal key={f.level} delay={i * 60}>
                <Link
                  href={`/floors/${f.level}`}
                  className="group flex flex-wrap items-center justify-between gap-4 py-6 transition hover:bg-white/[0.03] sm:px-4"
                >
                  <span className="flex items-baseline gap-6">
                    <span className={`font-display text-5xl ${gold ? "text-gold" : "text-white/80"}`}>L{f.level}</span>
                    <span>
                      <span className="block text-white">{f.name}</span>
                      <span className="block text-sm text-white/50">{f.tagline}</span>
                    </span>
                  </span>
                  <span className="flex items-center gap-6 text-sm text-white/60">
                    <span>{availableCount(f)} of {f.apartments.length} available</span>
                    <span>from {formatINR(f.apartments[0].nightlyRate)} / night</span>
                    <span className="text-glow transition group-hover:translate-x-1">→</span>
                  </span>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      <ContactSection />
    </>
  );
}
