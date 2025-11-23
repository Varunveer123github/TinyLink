require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const crypto = require("crypto");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(helmet());
app.use(express.json());
app.use(morgan("dev"));

// Rate limiter
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // max 100 requests per IP
});
app.use(limiter);

// PostgreSQL connection
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Utility functions
function isValidUrl(url) {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

function isValidCode(code) {
  return /^[A-Za-z0-9]{6,8}$/.test(code);
}

function generateCode() {
  return crypto.randomBytes(4).toString("hex").substring(0, 6); // 6-char
}

// -------------------- Routes -------------------- //

// Health check — must be before catch-all routes
app.get("/healthz", (req, res) => {
  res.json({ ok: true, version: "1.1" });
});

// Create a new link
app.post("/api/links", async (req, res) => {
  const { target_url, custom_code } = req.body;

  if (!target_url) return res.status(400).json({ error: "target_url required" });
  if (!isValidUrl(target_url)) return res.status(400).json({ error: "Invalid URL format" });

  const code = custom_code || generateCode();
  if (!isValidCode(code)) return res.status(400).json({ error: "Code must be 6-8 alphanumeric characters" });

  try {
    const result = await pool.query(
      "INSERT INTO links (code, target_url) VALUES ($1, $2) RETURNING *",
      [code, target_url]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ error: "Code already exists" });
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
});

// Get all links
app.get("/api/links", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM links ORDER BY created_at DESC");
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
});

// Get a single link's stats
app.get("/api/links/:code", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM links WHERE code = $1", [req.params.code]);
    if (!result.rows.length) return res.status(404).json({ error: "Link not found" });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
});

// Delete a link
app.delete("/api/links/:code", async (req, res) => {
  try {
    const result = await pool.query("DELETE FROM links WHERE code = $1 RETURNING *", [req.params.code]);
    if (!result.rows.length) return res.status(404).json({ error: "Link not found" });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Database error" });
  }
});

// Redirect using code — catch-all must be last
app.get("/:code", async (req, res) => {
  const { code } = req.params;
  if (code === "healthz") return res.status(404).send("Not found"); // prevent conflict

  try {
    const result = await pool.query("SELECT * FROM links WHERE code = $1", [code]);
    if (!result.rows.length) return res.status(404).send("Link not found");

    const link = result.rows[0];
    await pool.query(
      "UPDATE links SET total_clicks = total_clicks + 1, last_clicked_at = NOW() WHERE code = $1",
      [code]
    );

    res.redirect(link.target_url);
  } catch (err) {
    console.error(err);
    res.status(500).send("Database error");
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
