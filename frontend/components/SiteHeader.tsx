import Link from "next/link";

export default function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/5 bg-graphite-950/70 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
        <Link href="/" className="font-display text-base !font-medium tracking-[0.5em] text-white/90 hover:text-white">
          MONOLITH
        </Link>
        <nav className="flex items-center gap-1 text-sm sm:gap-6">
          <Link href="/#about" className="px-2 text-white/60 transition hover:text-white">
            About
          </Link>
          <Link href="/floors/1" className="hidden px-2 text-white/60 transition hover:text-white sm:inline">
            Floors
          </Link>
          <Link href="/#contact" className="px-2 text-white/60 transition hover:text-white">
            Contact
          </Link>
          <Link
            href="/#contact"
            className="rounded-full border border-glow/50 bg-glow/10 px-4 py-2 text-glow transition hover:bg-glow hover:text-graphite-950"
          >
            Book a viewing
          </Link>
        </nav>
      </div>
    </header>
  );
}
