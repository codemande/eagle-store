// Load .env before anything else: ES module imports run first, so a later
// dotenv.config() call would be too late for modules that read env at import.
import "dotenv/config";
import app from "./app.js";
import connectDB from "./db/index.js";
import { describePaymentMode } from "./utils/payments.js";
import { describeEmailMode } from "./utils/brevo.js";
import { describeDemoMode } from "./utils/demo.js";

const PORT = process.env.PORT || 4100;

// Last-resort logging for errors that escape every route and handler, so they
// show up clearly in the terminal instead of a bare stack dump.
process.on("unhandledRejection", (reason) => {
  console.error(" ❌ Unhandled promise rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error(" ❌ Uncaught exception, shutting down:", err);
  process.exit(1);
});

connectDB()
  .then(() => {
    const server = app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
      console.log(` ${describePaymentMode()}`);
      console.log(` ${describeEmailMode()}`);
      console.log(` ${describeDemoMode()}`);
    });
    server.on("error", (err) => {
      if (err.code === "EADDRINUSE") {
        console.error(
          ` ❌ Port ${PORT} is already in use. Another copy of the server is probably ` +
          `running in another terminal: stop it (Ctrl+C) and try again.`
        );
      } else {
        console.error(" ❌ Server error:", err.message);
      }
      process.exit(1);
    });
  })
  .catch((err) => {
    console.error(" ❌ Database connection error:", err.message);
    process.exit(1);
  });
