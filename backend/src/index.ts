import { createApp } from "./app";
import { config } from "./config";
import { createMailer } from "./mailer";

const mailer = createMailer();
if (!config.dryRun) {
  mailer.verify().then((ok) => console.log(ok ? "[mail] SMTP connection verified" : "[mail] SMTP not reachable yet"));
}

createApp(mailer).listen({ port: config.port, hostname: "0.0.0.0" });
console.log(`Monolith backend listening on http://localhost:${config.port}`);
