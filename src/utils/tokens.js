const { createInterface } = require("node:readline/promises");
const { PassThrough } = require("node:stream");
const { setImmediate: finishConsoleRead } = require("node:timers/promises");

const tokenOptions = [
  { key: "githubToken", service: "GitHub", env: "GITHUB_TOKEN" },
  { key: "bitbucketToken", service: "Bitbucket", env: "BITBUCKET_TOKEN" },
];

async function resolveTokens(options, input = process.stdin, output = process.stderr) {
  const missing = tokenOptions.filter(({ key }) => !options[key]);
  if (!missing.length) return options;

  if (!input.isTTY || !output.isTTY) {
    const variables = missing.map(({ env }) => env).join(" and ");
    throw new Error(`Set ${variables}, or run RepoShuttle in a terminal to enter the missing tokens.`);
  }

  const wasRaw = Boolean(input.isRaw);
  input.setRawMode(true);

  // Keep readline's input and output separate from the console so it cannot
  // echo tokens or reset the console mode while handling a keypress.
  const hiddenInput = new PassThrough();
  const terminal = createInterface({ input: hiddenInput, terminal: true, historySize: 0 });
  const cancellation = new AbortController();
  const cancel = () => cancellation.abort();
  terminal.once("SIGINT", cancel);
  terminal.once("close", cancel);
  input.once("error", cancel);
  input.pipe(hiddenInput);

  const resolved = { ...options };
  try {
    for (const { key, service } of missing) {
      do {
        output.write(`Paste your ${service} token (hidden) and press Enter: `);
        const answer = await terminal.question("", { signal: cancellation.signal });
        output.write("\n");
        resolved[key] = answer.trim();
      } while (!resolved[key]);
    }
    return resolved;
  } catch (error) {
    if (!cancellation.signal.aborted) throw error;
    output.write("\n");
    throw new Error("Token entry canceled.");
  } finally {
    input.unpipe(hiddenInput);
    input.off("error", cancel);
    terminal.close();
    // Let Windows finish the current console read before restoring terminal mode.
    input.pause();
    await finishConsoleRead();
    input.setRawMode(wasRaw);
  }
}

module.exports = { resolveTokens };
