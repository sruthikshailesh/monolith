import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ApartmentExplorer from "@/components/apartment/ApartmentExplorer";
import ContactSection from "@/components/ContactSection";
import { StatusDot } from "@/components/home/HomeExperience";
import { FLOORS, formatArea, formatINR, getApartment, isPenthouse } from "@/lib/building";

export function generateStaticParams() {
  return FLOORS.flatMap((f) => f.apartments.map((a) => ({ floor: String(f.level), apartment: a.id })));
}

export async function generateMetadata({ params }: PageProps<"/floors/[floor]/[apartment]">): Promise<Metadata> {
  const { floor, apartment } = await params;
  const a = getApartment(floor, apartment);
  return { title: a ? `${a.id} · ${a.type}` : "Apartment" };
}

// The page body reads URL params, so it streams inside Suspense; the shared App Shell stays instant.
export default function ApartmentPage({ params }: PageProps<"/floors/[floor]/[apartment]">) {
  return (
    <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
      <ApartmentPageContent params={params} />
    </Suspense>
  );
}

async function ApartmentPageContent({ params }: { params: PageProps<"/floors/[floor]/[apartment]">["params"] }) {
  const { floor, apartment: id } = await params;
  const apartment = getApartment(floor, id);
  if (!apartment) notFound();
  const available = apartment.status === "available";
  const facts: [string, string | number][] = [
    ["Type", apartment.type],
    ["Area", formatArea(apartment.areaSqft)],
    ["Bedrooms", apartment.bedrooms],
    ["Bathrooms", apartment.bathrooms],
    ["Balconies", apartment.balconies],
    ["Aspect", apartment.aspect],
    ["Per night", formatINR(apartment.nightlyRate)],
  ];

  return (
    <>
      <div className="mx-auto max-w-7xl px-5 pb-20 pt-28 sm:px-8">
        <nav className="text-sm text-white/50" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-white">
            Monolith
          </Link>{" "}
          /{" "}
          <Link href={`/floors/${apartment.floor}`} className="hover:text-white">
            Level {apartment.floor}
          </Link>{" "}
          / <span className="text-white/80">{apartment.id}</span>
        </nav>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
          <div className="animate-rise">
            <p className={`eyebrow flex items-center gap-2 ${isPenthouse(apartment) ? "!text-gold" : ""}`}>
              <StatusDot available={available} gold={isPenthouse(apartment)} />
              {available ? "Available" : "Sold"} · Level {apartment.floor}
            </p>
            <h1 className="font-display mt-2 text-5xl text-white sm:text-6xl">
              {apartment.id} <span className="text-white/50">{apartment.type}</span>
            </h1>
          </div>
          <Link
            href="#contact"
            className="rounded-full border border-glow/50 bg-glow/10 px-6 py-3 text-sm text-glow transition hover:bg-glow hover:text-graphite-950"
          >
            Book a viewing
          </Link>
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-4 lg:grid-cols-7">
          {facts.map(([k, v]) => (
            <div key={k} className="bg-graphite-900 p-4">
              <dt className="text-[11px] uppercase tracking-[0.18em] text-white/40">{k}</dt>
              <dd className="mt-1 text-white">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <p className={`eyebrow ${isPenthouse(apartment) ? "!text-gold" : ""}`}>{apartment.tier.name} tier · Level {apartment.floor} design</p>
          <p className="mt-2 text-white/80">{apartment.tier.summary}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {apartment.tier.highlights.map((h) => (
              <li key={h} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
                {h}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-10">
          <ApartmentExplorer apartment={apartment} />
        </div>
      </div>
      <ContactSection apartment={apartment.id} />
    </>
  );
}
