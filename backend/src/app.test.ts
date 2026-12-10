import { describe, expect, test } from "bun:test";
import { createApp } from "./app";
import { config } from "./config";
import type { Mail, Mailer } from "./mailer";

function fakeMailer() {
  const sent: Mail[] = [];
  const mailer: Mailer = {
    async send(m) {
      sent.push(m);
    },
    async verify() {
      return true;
    },
  };
  return { sent, mailer };
}

const valid = {
  name: "Asha Rao",
  email: "asha@example.com",
  phone: "+91 98765 43210",
  preferredDate: "2027-01-15",
  apartment: "L2-A",
  message: "Evening <b>please</b>",
};

const post = (app: ReturnType<typeof createApp>, body: unknown) =>
  app.handle(
    new Request("http://localhost/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": Math.random().toString() },
      body: JSON.stringify(body),
    }),
  );

describe("POST /api/bookings", () => {
  test("sends an agency email and a visitor confirmation", async () => {
    const { sent, mailer } = fakeMailer();
    const res = await post(createApp(mailer), valid);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(sent).toHaveLength(2);
    expect(sent[0].replyTo).toBe(valid.email);
    expect(sent[1].to).toBe(valid.email);
    expect(sent[0].html).toContain("&lt;b&gt;please&lt;/b&gt;");
  });

  test("includes the stay summary when present", async () => {
    const { sent, mailer } = fakeMailer();
    const res = await post(createApp(mailer), {
      ...valid,
      stay: { checkIn: "2027-01-10", checkOut: "2027-01-13", nights: 3, guests: 2, nightlyRate: 10250, total: 40000 },
    });
    expect(res.status).toBe(200);
    expect(sent[0].subject).toContain("stay request");
    expect(sent[1].text).toContain("3 nights");
  });

  test("rejects invalid input", async () => {
    const { sent, mailer } = fakeMailer();
    const res = await post(createApp(mailer), { ...valid, email: "nope" });
    expect(res.status).toBe(422);
    expect(sent).toHaveLength(0);
  });

  test("reports mail failures", async () => {
    const mailer: Mailer = {
      async send() {
        throw new Error("smtp down");
      },
      async verify() {
        return false;
      },
    };
    const res = await post(createApp(mailer), valid);
    expect(res.status).toBe(502);
  });

  test("rate limits repeated requests from one IP", async () => {
    const { mailer } = fakeMailer();
    const app = createApp(mailer, { rateLimit: 2 });
    const send = () =>
      app.handle(
        new Request("http://localhost/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": "1.2.3.4" },
          body: JSON.stringify(valid),
        }),
      );
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(200);
    expect((await send()).status).toBe(429);
  });
});

describe("CORS", () => {
  test("parses origins: trims trailing slashes and supports wildcards", async () => {
    const { parseOrigins } = await import("./config");
    const [exact, wild] = parseOrigins("https://monolith-web.vercel.app/ , https://monolith-web-*.vercel.app");
    expect(exact).toBe("https://monolith-web.vercel.app");
    expect(wild).toBeInstanceOf(RegExp);
    expect((wild as RegExp).test("https://monolith-web-git-main-abc123.vercel.app")).toBe(true);
    expect((wild as RegExp).test("https://evil.com/monolith-web-x.vercel.app")).toBe(false);
  });

  test("answers the browser preflight for an allowed origin", async () => {
    const { mailer } = fakeMailer();
    const res = await createApp(mailer).handle(
      new Request("http://localhost/api/bookings", {
        method: "OPTIONS",
        headers: {
          Origin: "https://monolith-web.vercel.app",
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "content-type",
        },
      }),
    );
    expect(res.headers.get("access-control-allow-origin")).toBe("https://monolith-web.vercel.app");
  });
});

describe("HTTPS mail providers", () => {
  const base = { ...config };
  const calls: { url: string; init: RequestInit }[] = [];
  const fakeFetch = (async (url: string, init: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response("{}", { status: 201 });
  }) as unknown as typeof fetch;

  test("brevo posts to the transactional API with the verified sender", async () => {
    const { createMailer } = await import("./mailer");
    const cfg = { ...base, dryRun: false, provider: "brevo" as const, brevoKey: "k", fromEmail: "me@example.com" };
    await createMailer(cfg, fakeFetch).send({ to: "a@b.co", subject: "Hi", html: "<p>x</p>", text: "x", replyTo: "c@d.co" });
    const last = calls.at(-1)!;
    expect(last.url).toBe("https://api.brevo.com/v3/smtp/email");
    const body = JSON.parse(String(last.init.body));
    expect(body.sender.email).toBe("me@example.com");
    expect(body.to[0].email).toBe("a@b.co");
    expect(body.replyTo.email).toBe("c@d.co");
  });

  test("resend reports API errors clearly", async () => {
    const { createMailer } = await import("./mailer");
    const failing = (async () => new Response('{"message":"domain not verified"}', { status: 403 })) as unknown as typeof fetch;
    const cfg = { ...base, dryRun: false, provider: "resend" as const, resendKey: "k", fromEmail: "me@example.com" };
    await expect(createMailer(cfg, failing).send({ to: "a@b.co", subject: "Hi", html: "", text: "" })).rejects.toThrow(/Resend send failed: HTTP 403/);
  });
});
