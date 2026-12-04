import "../load-runtime-env";
import { runDunningSweep } from "../../lib/dunning";

async function main() {
  const result = await runDunningSweep();
  console.log(`Dunning sweep complete. Sent ${result.sentCount} reminders.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
