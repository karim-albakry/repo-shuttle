const { spawnSync } = require("node:child_process");
const { once } = require("node:events");
const { PassThrough } = require("node:stream");
const {
  migrate: migrateBitbucketToGithub,
} = require("../src/commands/migrateBitbucketToGithub");
const {
  migrate: migrateGithubToBitbucket,
} = require("../src/commands/migrateGithubToBitbucket");
const { program } = require("../src/cli");
const { resolveTokens } = require("../src/utils/tokens");

jest.mock("../src/commands/migrateBitbucketToGithub");
jest.mock("../src/commands/migrateGithubToBitbucket");

const originalArgv = process.argv;
beforeEach(() => {
  process.argv = [...originalArgv];
});
afterAll(() => {
  process.argv = originalArgv;
});
describe("CLI", () => {
  beforeEach(() => {
    migrateBitbucketToGithub.mockClear();
    migrateGithubToBitbucket.mockClear();
  });
  test("migrate bitbucket-to-github command with required options", async () => {
    const parseArgs = [
      "node",
      "cli.js",
      "bitbucket-to-github",
      "-b",
      "bitbucketUser",
      "-bt",
      "bitbucketToken",
      "-g",
      "githubUser",
      "-gt",
      "githubToken",
      "-w",
      "workspaceName",
      "-p",
      "projectName",
    ];

    await program.parseAsync(parseArgs);

    expect(migrateBitbucketToGithub).toHaveBeenCalledWith({
      bitbucketUser: "bitbucketUser",
      bitbucketToken: "bitbucketToken",
      githubUser: "githubUser",
      githubToken: "githubToken",
      workspace: "workspaceName",
      project: "projectName",
      organization: undefined,
      exclude: undefined,
    });
  });

  test("migrate bitbucket-to-github command with optional options", async () => {
    const parseArgs = [
      "node",
      "cli.js",
      "bitbucket-to-github",
      "-b",
      "bitbucketUser",
      "-bt",
      "bitbucketToken",
      "-g",
      "githubUser",
      "-gt",
      "githubToken",
      "-w",
      "workspaceName",
      "-p",
      "projectName",
      "-o",
      "organizationName",
      "-e",
      "repo1",
      "repo2",
    ];

    await program.parseAsync(parseArgs);

    expect(migrateBitbucketToGithub).toHaveBeenCalledWith({
      bitbucketUser: "bitbucketUser",
      bitbucketToken: "bitbucketToken",
      githubUser: "githubUser",
      githubToken: "githubToken",
      workspace: "workspaceName",
      project: "projectName",
      organization: "organizationName",
      exclude: ["repo1", "repo2"],
    });
  });

  test("migrate github-to-bitbucket command with required options", async () => {
    const parseArgs = [
      "node",
      "cli.js",
      "github-to-bitbucket",
      "-b",
      "bitbucketUser",
      "-bt",
      "bitbucketToken",
      "-g",
      "githubUser",
      "-gt",
      "githubToken",
      "-w",
      "workspaceName",
      "-pk",
      "projectkey",
    ];

    await program.parseAsync(parseArgs);

    expect(migrateGithubToBitbucket).toHaveBeenCalledWith({
      bitbucketUser: "bitbucketUser",
      bitbucketToken: "bitbucketToken",
      githubUser: "githubUser",
      githubToken: "githubToken",
      workspace: "workspaceName",
      projectKey: "projectkey",
      organization: undefined,
      exclude: undefined,
    });
  });

  test("migrate github-to-bitbucket command with optional options", async () => {
    const parseArgs = [
      "node",
      "cli.js",
      "github-to-bitbucket",
      "-b",
      "bitbucketUser",
      "-bt",
      "bitbucketToken",
      "-g",
      "githubUser",
      "-gt",
      "githubToken",
      "-w",
      "workspaceName",
      "-pk",
      "projectkey",
      "-o",
      "organizationName",
      "-e",
      "repo1",
      "repo2",
    ];

    await program.parseAsync(parseArgs);

    expect(migrateGithubToBitbucket).toHaveBeenCalledWith({
      bitbucketUser: "bitbucketUser",
      bitbucketToken: "bitbucketToken",
      githubUser: "githubUser",
      githubToken: "githubToken",
      workspace: "workspaceName",
      projectKey: "projectkey",
      organization: "organizationName",
      exclude: ["repo1", "repo2"],
    });
  });
});

test("accepts tokens from the environment and returns a failure status for invalid migration options", () => {
  const child = spawnSync(
    process.execPath,
    [
      "src/parse.js",
      "github-to-bitbucket",
      "-b",
      "bitbucket-user",
      "-g",
      "github-user",
      "-w",
      "..",
      "-pk",
      "TEST",
    ],
    {
      env: {
        ...process.env,
        GITHUB_TOKEN: "github-fixture-secret",
        BITBUCKET_TOKEN: "bitbucket-fixture-secret",
      },
      encoding: "utf8",
    }
  );

  expect(child.status).toBe(1);
  expect(child.stderr).toMatch(
    /Invalid or missing migration option: workspace/
  );
  expect(child.stderr).not.toContain("fixture-secret");
});

test("explains how to supply a missing token without an interactive terminal", () => {
  const env = { ...process.env, BITBUCKET_TOKEN: "bitbucket-fixture-secret" };
  delete env.GITHUB_TOKEN;
  const child = spawnSync(
    process.execPath,
    [
      "src/parse.js",
      "github-to-bitbucket",
      "-b",
      "bitbucket-user",
      "-g",
      "github-user",
      "-w",
      "workspace",
      "-pk",
      "TEST",
    ],
    { env, encoding: "utf8", timeout: 5000 }
  );

  expect(child.status).toBe(1);
  expect(child.stderr).toMatch(
    /Set GITHUB_TOKEN, or run RepoShuttle in a terminal/
  );
  expect(child.stderr).not.toContain("BITBUCKET_TOKEN");
});

function mockTerminal() {
  const input = new PassThrough();
  input.isTTY = true;
  input.setRawMode = jest.fn();
  const output = new PassThrough();
  output.isTTY = true;
  const messages = [];
  output.on("data", (chunk) => messages.push(chunk.toString()));
  return { input, output, messages };
}

test("asks for both missing tokens without echoing them", async () => {
  const { input, output, messages } = mockTerminal();
  const pending = resolveTokens({}, input, output);
  expect(messages.join("")).toContain("Paste your GitHub token");

  const nextPrompt = once(output, "data");
  input.write("github-fixture-secret\r");
  await nextPrompt;
  expect(messages.join("")).toContain("Paste your Bitbucket token");
  input.write("bitbucket-fixture-secret\r");

  await expect(pending).resolves.toEqual({
    githubToken: "github-fixture-secret",
    bitbucketToken: "bitbucket-fixture-secret",
  });
  expect(messages.join("")).not.toContain("fixture-secret");
  expect(input.setRawMode.mock.calls).toEqual([[true], [false]]);
});

test("asks only for the missing token and retries blank input", async () => {
  const { input, output, messages } = mockTerminal();
  const pending = resolveTokens(
    { githubToken: "github-fixture-secret" },
    input,
    output
  );
  const retryPrompt = once(output, "data");
  input.write(" \r");
  await retryPrompt;
  expect(messages.join("").match(/Paste your Bitbucket token/g)).toHaveLength(
    2
  );
  expect(messages.join("")).not.toContain("Paste your GitHub token");
  input.write(" bitbucket-fixture-secret \r");
  await expect(pending).resolves.toEqual({
    githubToken: "github-fixture-secret",
    bitbucketToken: "bitbucket-fixture-secret",
  });
});

test.each(["\u0003", "\u0004"])(
  "cancels token entry and restores the terminal on %p",
  async (key) => {
    const { input, output } = mockTerminal();
    const pending = resolveTokens({}, input, output);
    input.write(key);
    await expect(pending).rejects.toThrow("Token entry canceled.");
    expect(input.setRawMode.mock.calls).toEqual([[true], [false]]);
  }
);
