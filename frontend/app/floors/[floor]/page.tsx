import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import FloorView, { ApartmentCard } from "@/components/floor/FloorView";
import { FLOORS, availableCount, getFloor } from "@/lib/building";

export function generateStaticParams() {
  return FLOORS.map((f) => ({ floor: String(f.level) }));
}

export async function generateMetadata({ params }: PageProps<"/floors/[floor]">): Promise<Metadata> {
  const { floor } = await params;
  const f = getFloor(floor);
  return { title: f ? `Level ${f.level}` : "Floor" };
}

// The page body reads URL params, so it streams inside Suspense; the shared App Shell stays instant.
export default function FloorPage({ params }: PageProps<"/floors/[floor]">) {
  return (
    <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
      <FloorPageContent params={params} />
    </Suspense>
  );
}

async function FloorPageContent({ params }: { params: PageProps<"/floors/[floor]">["params"] }) {
  const { floor: floorParam } = await params;
  const floor = getFloor(floorParam);
  if (!floor) notFound();
  const prev = getFloor(floor.level - 1);
  const next = getFloor(floor.level + 1);

  return (
    <div className="mx-auto max-w-7xl px-5 pb-24 pt-28 sm:px-8">
      <nav className="flex items-center justify-between text-sm text-white/50" aria-label="Breadcrumb">
        <span>
          <Link href="/" className="hover:text-white">
            Monolith
          </Link>{" "}
          / <span className="text-white/80">Level {floor.level}</span>
        </span>
        <Link href="/#residences" className="rounded-full border border-white/15 px-4 py-1.5 text-white/70 transition hover:border-white/40 hover:text-white">
          ← Back to the building
        </Link>
      </nav>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
        <div className="animate-rise">
          <p className="eyebrow">Floor view</p>
          <h1 className="font-display mt-2 text-5xl text-white sm:text-6xl">{floor.name}</h1>
          <p className="mt-3 max-w-xl text-white/60">{floor.tagline}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          {FLOORS.map((f) => (
            <Link
              key={f.level}
              href={`/floors/${f.level}`}
              className={`rounded-full px-4 py-2 transition ${
                f.level === floor.level ? "bg-white text-graphite-950" : "border border-white/15 text-white/70 hover:border-white/40"
              }`}
            >
              L{f.level}
            </Link>
          ))}
        </div>
      </div>
      <p className="mt-6 text-sm text-white/60">
        {floor.apartments.length} apartments · <span className="text-glow">{availableCount(floor)} available</span>
      </p>

      <div className="mt-6">
        <FloorView floor={floor} />
      </div>

      <h2 className="font-display mt-16 text-3xl text-white">Apartments on this floor</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        {floor.apartments.map((a) => (
          <Link
            key={a.id}
            href={`/floors/${floor.level}/${a.id}`}
            className={`block transition hover:-translate-y-1 ${a.status === "sold" ? "opacity-60 hover:opacity-90" : ""}`}
          >
            <ApartmentCard apt={a} />
          </Link>
        ))}
      </div>

      <div className="mt-14 flex justify-between text-sm">
        {prev ? (
          <Link href={`/floors/${prev.level}`} className="text-white/60 hover:text-white">
            ← Level {prev.level}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/floors/${next.level}`} className="text-white/60 hover:text-white">
            Level {next.level} →
          </Link>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}
