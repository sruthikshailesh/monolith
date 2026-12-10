import BookingForm from "./BookingForm";
import Reveal from "./Reveal";

export default function ContactSection({ apartment = "" }: { apartment?: string }) {
  return (
    <section id="contact" className="scroll-mt-20 border-t border-white/10 bg-graphite-900">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <p className="eyebrow">Contact</p>
          <h2 className="font-display mt-3 text-4xl text-white sm:text-5xl">Book a viewing</h2>
          <p className="mt-5 max-w-md text-white/60">
            Walk the show apartment with our sales team, or ask us anything about Monolith. Tell us when suits you and we will
            confirm by email.
          </p>
          <dl className="mt-8 space-y-4 text-sm">
            <div>
              <dt className="eyebrow">Sales gallery</dt>
              <dd className="mt-1 text-white/80">Open daily, 10am to 7pm</dd>
            </div>
            <div>
              <dt className="eyebrow">Response time</dt>
              <dd className="mt-1 text-white/80">Within one working day</dd>
            </div>
          </dl>
        </Reveal>
        <Reveal delay={120}>
          <div className="glass rounded-3xl p-6 sm:p-8">
            <BookingForm defaultApartment={apartment} />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
