const { execFile } = require("node:child_process");
const { mkdtemp, rm } = require("node:fs/promises");
const { devNull, tmpdir } = require("node:os");
const { join } = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");
const { promisify } = require("node:util");

const execGit = promisify(execFile);
const nullPath = process.platform === "win32" ? "NUL" : devNull;

function gitEnvironment(remote) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) =>
        !/^(GIT_|GCM_|GH_TOKEN$|GITHUB_TOKEN$|BITBUCKET_TOKEN$)/i.test(key)
    )
  );
  const config = [
    ["credential.helper", ""],
    ["http.followRedirects", "false"],
    ["core.hooksPath", nullPath],
  ];
  if (remote?.token) {
    const url = new URL(remote.url);
    if (url.protocol !== "https:" || url.username || url.password) {
      throw new Error(
        "Git credentials require an HTTPS URL without embedded credentials."
      );
    }
    const auth = Buffer.from(`${remote.username}:${remote.token}`).toString(
      "base64"
    );
    config.push([
      `http.${url.origin}/.extraHeader`,
      `Authorization: Basic ${auth}`,
    ]);
  }
  Object.assign(env, {
    GIT_TERMINAL_PROMPT: "0",
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: nullPath,
    GIT_CONFIG_COUNT: String(config.length),
    LC_ALL: "C",
  });
  config.forEach(([key, value], index) => {
    env[`GIT_CONFIG_KEY_${index}`] = key;
    env[`GIT_CONFIG_VALUE_${index}`] = value;
  });
  return env;
}

async function runGit(args, cwd, remote) {
  const env = gitEnvironment(remote);
  try {
    const { stdout } = await execGit("git", args, {
      cwd,
      env,
      maxBuffer: 16 * 1024 * 1024,
    });
    return stdout.trim();
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error("Git is required and must be on PATH.");
    }
    const failure = new Error(
      `git ${args[0]} failed. Check repository access and branch or tag rules.`
    );
    failure.rateLimited =
      /rate limit|HTTP (?:error )?429|returned error: 429/i.test(
        error.stderr || ""
      );
    failure.atomicUnsupported =
      /receiving end does not support --atomic push/i.test(error.stderr || "");
    throw failure;
  }
}

async function transferRepository({
  source,
  destination,
  prepareDestination,
  verifyDestination,
}) {
  const temporary = await mkdtemp(join(tmpdir(), "repository-sync-"));
  const local = join(temporary, "repository.git");
  try {
    await runGit(
      ["clone", "--bare", "--", source.url, local],
      temporary,
      source
    );
    const format = "%(objectname)%09%(refname)";
    const localRefs = await runGit(
      ["for-each-ref", `--format=${format}`, "refs/heads", "refs/tags"],
      local
    );
    const readDestinationRefs = () =>
      runGit(
        ["ls-remote", "--refs", "--heads", "--tags", "--", destination.url],
        local,
        destination
      );

    const id = await prepareDestination();
    const expectedRefs = localRefs.split("\n").sort().join("\n");
    let useAtomic = true;
    let retries = 0;

    const pushUntilVerified = async () => {
      const destinationRefs = await readDestinationRefs();
      await verifyDestination(id);
      if (
        destinationRefs &&
        destinationRefs.split("\n").sort().join("\n") === expectedRefs &&
        retries
      ) {
        return;
      }
      if (destinationRefs) {
        throw new Error(
          "Destination already has branches or tags. No refs were overwritten."
        );
      }
      if (!localRefs) return;

      // A URL has no remote-tracking refs in this bare clone, so every lease expects a new ref.
      const args = ["push", "--force-with-lease"];
      if (useAtomic) args.push("--atomic");
      args.push(
        "--",
        destination.url,
        "refs/heads/*:refs/heads/*",
        "refs/tags/*:refs/tags/*"
      );
      try {
        await runGit(args, local, destination);
      } catch (error) {
        if (useAtomic && error.atomicUnsupported) {
          useAtomic = false;
          await pushUntilVerified();
          return;
        }
        if (error.rateLimited && retries < 2) {
          retries += 1;
          await wait(30000 * retries);
          await pushUntilVerified();
          return;
        }
        if (await readDestinationRefs().catch(() => "")) {
          throw new Error(
            `${error.message} The new destination contains refs. Review its state before retrying.`
          );
        }
        throw error;
      }
    };

    await pushUntilVerified();

    const destinationRefs = await readDestinationRefs();
    if (destinationRefs.split("\n").sort().join("\n") !== expectedRefs) {
      throw new Error("Destination branches and tags do not match the source.");
    }
    await verifyDestination(id);
  } finally {
    await rm(temporary, { recursive: true, force: true, maxRetries: 3 });
  }
}

module.exports = { transferRepository };
