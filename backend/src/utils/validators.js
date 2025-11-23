const validUrl = require("valid-url");

const CODE_REGEX = /^[A-Za-z0-9]{6,8}$/;

function isValidUrl(url) {
  return url && /^https?:\/\//i.test(url) && !!validUrl.isUri(url);
}

function isValidCode(code) {
  return CODE_REGEX.test(code);
}

function generateCode(length = 6) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let code = "";
  for (let i = 0; i < length; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

module.exports = { isValidUrl, isValidCode, generateCode };
