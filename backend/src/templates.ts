import type { Booking } from "./schema";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

function rows(b: Booking): [string, string][] {
  const r: [string, string][] = [
    ["Name", b.name],
    ["Email", b.email],
    ["Phone", b.phone],
    ["Apartment", b.apartment || "Any / not sure yet"],
  ];
  if (b.preferredDate) r.push(["Preferred viewing date", b.preferredDate]);
  if (b.stay) {
    r.push(
      ["Stay", `${b.stay.checkIn} to ${b.stay.checkOut} (${b.stay.nights} night${b.stay.nights === 1 ? "" : "s"})`],
      ["Guests", String(b.stay.guests)],
      ["Rate per night", inr(b.stay.nightlyRate)],
      ["Estimated total", inr(b.stay.total)],
    );
  }
  if (b.message) r.push(["Message", b.message]);
  return r;
}

function layout(title: string, intro: string, table: [string, string][]) {
  const trs = table
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 16px 8px 0;color:#8a857c;font-size:13px;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:8px 0;color:#1d1c1a;font-size:14px;white-space:pre-wrap">${esc(v)}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html><body style="margin:0;background:#f3f0ea;font-family:Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#111316;padding:28px 32px;color:#fff;letter-spacing:6px;font-size:20px">MONOLITH</td></tr>
<tr><td style="padding:32px">
<h1 style="margin:0 0 12px;font-size:22px;color:#1d1c1a;font-weight:600">${esc(title)}</h1>
<p style="margin:0 0 20px;color:#4a4740;font-size:14px;line-height:1.6">${esc(intro)}</p>
<table role="presentation" cellpadding="0" cellspacing="0">${trs}</table>
</td></tr>
<tr><td style="padding:20px 32px;background:#faf8f4;color:#8a857c;font-size:12px">Monolith Residences · Living above the ordinary.</td></tr>
</table></td></tr></table></body></html>`;
}

function text(title: string, intro: string, table: [string, string][]) {
  return `${title}\n\n${intro}\n\n${table.map(([k, v]) => `${k}: ${v}`).join("\n")}\n\nMonolith Residences`;
}

export function agencyEmail(b: Booking) {
  const kind = b.stay ? "stay request" : "viewing request";
  const title = `New ${kind}: ${b.apartment || "general enquiry"}`;
  const intro = `${b.name} has sent a ${kind} from the Monolith website. Reply to this email to answer them directly.`;
  const t = rows(b);
  return { subject: title, html: layout(title, intro, t), text: text(title, intro, t) };
}

export function visitorEmail(b: Booking) {
  const first = b.name.split(/\s+/)[0];
  const title = b.stay ? "We have your stay request" : "We have your viewing request";
  const intro = `Thank you, ${first}. Our team will confirm ${
    b.stay ? "availability for your stay" : "your viewing time"
  } within one working day. Here is a copy of what you sent us.`;
  const t = rows(b);
  return { subject: `Monolith · ${title}`, html: layout(title, intro, t), text: text(title, intro, t) };
}
