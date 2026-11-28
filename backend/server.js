import dns from "node:dns";
import app from "./src/app.js";
import config from "./src/config/config.js";
import connectDb from "./src/db/db.connect.js";
import { seedDefaultExercises } from "./src/utils/exerciseSeed.js";

// Prefer IPv4 for local SMTP stability and public DNS when resolving Atlas SRV records.
try {
  dns.setDefaultResultOrder("ipv4first");
  if (config.MONGO_URI?.startsWith("mongodb+srv://")) {
    dns.setServers(["8.8.8.8", "8.8.4.4"]);
  }
} catch (dnsErr) {
  console.warn("DNS configuration skipped:", dnsErr.message);
}

const port = config.PORT || 3000;

async function startServer() {
  if (!config.MONGO_URI || !config.JWT_SECRETS) {
    console.error("Missing required environment variables: MONGO_URI and JWT_SECRETS");
    process.exit(1);
  }

  await connectDb();
  await seedDefaultExercises();

  app.listen(port, () => {
    console.log(`Server is listening on port ${port}`);
  });
}

startServer();
