// Load .env before anything else: ES module imports run first, so a later
// dotenv.config() call would be too late for modules that read env at import.
import "dotenv/config";
import app from "./app.js";
import connectDB from "./db/index.js";

const PORT = process.env.PORT || 4100;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error(" ❌ Database connection error:", err.message);
    process.exit(1);
  });
