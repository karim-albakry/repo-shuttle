const axios = require("axios");
const { setTimeout: wait } = require("node:timers/promises");

function apiClient(origin, token) {
  return async function request(operation, path, { method = "GET", data } = {}) {
    const url = new URL(path, origin);
    if (url.origin !== origin || url.username || url.password) {
      throw new Error("The API returned a URL outside its own service.");
    }

    for (let attempt = 0; ; attempt += 1) {
      try {
        return await axios.request({
          url: url.href,
          method,
          data,
          headers: { Authorization: "Bearer " + token, Accept: "application/json" },
          maxRedirects: 0,
          timeout: 30000,
        });
      } catch (error) {
        const { status, headers } = error.response || {};
        const retryAfter = headers?.["retry-after"];
        const resetAt = headers?.["x-ratelimit-reset"];
        const primaryLimit = headers?.["x-ratelimit-remaining"] === "0";
        const rateLimited = status === 429 || (status === 403 &&
          (retryAfter !== undefined || primaryLimit ||
            /secondary rate limit/i.test(error.response?.data?.message || "")));
        const delay = retryAfter !== undefined
          ? (/^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now())
          : primaryLimit && resetAt
            ? Number(resetAt) * 1000 - Date.now()
            : 60000 * (attempt + 1);
        if (rateLimited && attempt < 2 && Number.isFinite(delay) && delay <= 120000) {
          await wait(Math.max(0, delay));
          continue;
        }
        const failure = new Error(operation + (status ? " failed (HTTP " + status + ")." : " failed to reach the service."));
        failure.status = status;
        throw failure;
      }
    }
  };
}

module.exports = { apiClient };
