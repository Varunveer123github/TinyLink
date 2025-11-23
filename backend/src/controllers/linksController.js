const fs = require("fs");
const db = require("../db");
const { isValidUrl, isValidCode, generateCode } = require("../utils/validators");

const BASE_URL = process.env.BASE_URL || "http://localhost:4000";

function logError(err) {
  const logMessage = `\n--- ERROR at ${new Date().toISOString()} ---\n${err.stack || err}\n`;
  fs.appendFileSync("logs/error.log", logMessage);
}

exports.createLink = async (req, res) => {
  try {
    const { target_url, code } = req.body;
    if (!target_url) return res.status(400).json({ error: "target_url required" });
    if (!isValidUrl(target_url)) return res.status(400).json({ error: "Invalid URL" });

    const finalCode = code?.trim() || generateCode(6);
    if (!isValidCode(finalCode)) return res.status(400).json({ error: "Invalid code" });

    const exists = await db.query("SELECT 1 FROM links WHERE code=$1", [finalCode]);
    if (exists.rows.length) return res.status(409).json({ error: "Code already exists" });

    const result = await db.query(
      "INSERT INTO links (code, target_url) VALUES ($1, $2) RETURNING *",
      [finalCode, target_url]
    );

    res.status(201).json({ ...result.rows[0], short_url: `${BASE_URL}/${finalCode}` });

  } catch (err) {
    logError(err);
    res.status(500).json({ error: "Server error" });
  }
};

exports.listLinks = async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM links ORDER BY created_at DESC");
    res.json(result.rows.map(row => ({ ...row, short_url: `${BASE_URL}/${row.code}` })));
  } catch (err) {
    logError(err);
    res.status(500).json({ error: "Server error" });
  }
};

exports.getStats = async (req, res) => {
  try {
    const { code } = req.params;
    const result = await db.query("SELECT * FROM links WHERE code=$1", [code]);
    if (!result.rows.length) return res.status(404).json({ error: "Not found" });

    res.json({ ...result.rows[0], short_url: `${BASE_URL}/${code}` });
  } catch (err) {
    logError(err);
    res.status(500).json({ error: "Server error" });
  }
};

exports.deleteLink = async (req, res) => {
  try {
    const { code } = req.params;
    const result = await db.query("DELETE FROM links WHERE code=$1", [code]);
    if (result.rowCount === 0) return res.status(404).json({ error: "Not found" });
    res.status(204).send();
  } catch (err) {
    logError(err);
    res.status(500).json({ error: "Server error" });
  }
};

exports.redirectHandler = async (req, res) => {
  try {
    const { code } = req.params;
    const result = await db.query("SELECT * FROM links WHERE code=$1", [code]);
    if (!result.rows.length) return res.status(404).send("Not found");

    await db.query(
      "UPDATE links SET total_clicks = total_clicks + 1, last_clicked = NOW() WHERE code=$1",
      [code]
    );

    res.redirect(result.rows[0].target_url);

  } catch (err) {
    logError(err);
    res.status(500).send("Server error");
  }
};
