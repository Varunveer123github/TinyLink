const express = require("express");
const cors = require("cors");
const linksRouter = require("./routes/links");
const { redirectHandler } = require("./controllers/linksController");

const app = express();
app.use(cors());
app.use(express.json());

// Health check
app.get("/healthz", (req, res) => res.json({ ok: true, version: "1.0" }));

// API routes
app.use("/api/links", linksRouter);

// Redirect handler
app.get("/:code", redirectHandler);

module.exports = app;
