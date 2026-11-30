const {
  migrate: migrateBitbucketToGithub,
} = require("../src/commands/migrateBitbucketToGithub");
const {
  migrate: migrateGithubToBitbucket,
} = require("../src/commands/migrateGithubToBitbucket");
const { program } = require("../src/cli");
const { spawnSync } = require("node:child_process");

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
  const child = spawnSync(process.execPath, [
    "src/parse.js", "github-to-bitbucket", "-b", "bitbucket-user", "-g", "github-user",
    "-w", "..", "-pk", "TEST",
  ], {
    env: { ...process.env, GITHUB_TOKEN: "github-fixture-secret", BITBUCKET_TOKEN: "bitbucket-fixture-secret" },
    encoding: "utf8",
  });

  expect(child.status).toBe(1);
  expect(child.stderr).toMatch(/Invalid or missing migration option: workspace/);
  expect(child.stderr).not.toContain("fixture-secret");
});
