import { createApp } from "./app";
import { config } from "./config";
import { createMailer } from "./mailer";

const mailer = createMailer();
console.log(`[mail] provider=${config.dryRun ? "dry-run" : config.provider} from=${config.fromEmail || "-"} agency=${config.agencyEmail || "-"}`);
if (!config.dryRun) {
  mailer.verify().then((ok) => console.log(ok ? `[mail] ${config.provider} ready` : `[mail] ${config.provider} check failed (see error above)`));
}

createApp(mailer).listen({ port: config.port, hostname: "0.0.0.0" });
console.log(`Monolith backend listening on http://localhost:${config.port}`);
