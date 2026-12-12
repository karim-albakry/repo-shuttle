const { execFileSync } = require("node:child_process");
const { mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const nock = require("nock");
const {
  migrate: toGitHub,
} = require("../../src/commands/migrateBitbucketToGithub");
const {
  migrate: toBitbucket,
} = require("../../src/commands/migrateGithubToBitbucket");

jest.setTimeout(20000);

const mockRemotes = new Map();
jest.mock("../../src/utils/git", () => {
  const { transferRepository } = jest.requireActual("../../src/utils/git");
  return {
    transferRepository: (options) =>
      transferRepository({
        ...options,
        source: { url: mockRemotes.get(options.source.url) },
        destination: { url: mockRemotes.get(options.destination.url) },
      }),
  };
});

const github = "https://api.github.com";
const bitbucket = "https://api.bitbucket.org";
const projectQuery = 'project.name = "Example Project"';
const options = {
  bitbucketUser: "bitbucket-user",
  bitbucketToken: "test-bitbucket-token",
  githubUser: "github-user",
  githubToken: "test-github-token",
  workspace: "test-workspace",
};
const githubPath = "/repos/github-user/sample";
const bitbucketPath = "/2.0/repositories/test-workspace/sample";
const bitbucketListing = "/2.0/repositories/test-workspace";

function git(cwd, ...args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function refs(repo) {
  return git(
    repo,
    "for-each-ref",
    "--format=%(objectname) %(refname)",
    "refs/heads",
    "refs/tags"
  );
}

function githubSource(
  isPrivate,
  rechecks = 0,
  visibility = isPrivate ? "private" : "public"
) {
  const api = nock(github, {
    reqheaders: { authorization: "Bearer test-github-token" },
  })
    .get("/user/repos")
    .query({
      affiliation: "owner",
      visibility: "all",
      per_page: 100,
      sort: "full_name",
      direction: "asc",
    })
    .reply(200, [
      {
        id: 2,
        name: "sample",
        private: isPrivate,
        visibility,
        owner: { login: "github-user" },
      },
    ]);
  if (rechecks)
    api
      .get(githubPath)
      .times(rechecks)
      .reply(200, { id: 2, private: isPrivate, visibility });
  return api;
}

function bitbucketSource(isPrivate, rechecks = 0) {
  const api = nock(bitbucket, {
    reqheaders: { authorization: "Bearer test-bitbucket-token" },
  })
    .get(bitbucketListing)
    .query({ pagelen: 100, q: projectQuery })
    .reply(200, {
      values: [{ uuid: "{source-id}", slug: "sample", is_private: isPrivate }],
    });
  if (rechecks)
    api
      .get(bitbucketPath)
      .times(rechecks)
      .reply(200, { uuid: "{source-id}", is_private: isPrivate });
  return api;
}

function githubDestination(isPrivate, actualPrivacy = isPrivate) {
  return nock(github)
    .get(githubPath)
    .reply(404)
    .get("/user")
    .reply(200, { login: "github-user" })
    .post("/user/repos", {
      name: "sample",
      private: isPrivate,
      auto_init: false,
    })
    .reply(201, { id: 10 })
    .get(githubPath)
    .reply(200, { id: 10, private: actualPrivacy });
}

function bitbucketDestination(isPrivate, actualPrivacy = isPrivate) {
  return nock(bitbucket)
    .get(bitbucketPath)
    .reply(404)
    .post(bitbucketPath, {
      scm: "git",
      is_private: isPrivate,
      project: { key: "TEST" },
    })
    .reply(200, { uuid: "{destination-id}" })
    .get(bitbucketPath)
    .reply(200, { uuid: "{destination-id}", is_private: actualPrivacy });
}

describe("repository migration with real Git and simulated hosting APIs", () => {
  let sourceDirectory;
  let directory;
  let source;
  let destination;
  let successLog;

  beforeAll(() => {
    nock.disableNetConnect();
    sourceDirectory = mkdtempSync(
      join(tmpdir(), "repository-sync-test-source-")
    );
    source = join(sourceDirectory, "source");
    git(sourceDirectory, "init", "--initial-branch=main", source);
    git(source, "config", "user.name", "Migration Test");
    git(source, "config", "user.email", "migration@example.test");
    git(source, "config", "commit.gpgsign", "false");
    git(source, "config", "tag.gpgsign", "false");
    writeFileSync(join(source, "project.txt"), "main content");
    git(source, "add", "project.txt");
    git(source, "commit", "-m", "First commit");
    git(source, "tag", "-a", "v1", "-m", "Version one");
    git(source, "switch", "-c", "feature");
    git(source, "commit", "--allow-empty", "-m", "Feature branch");
    git(source, "switch", "main");
  });

  afterAll(() => {
    nock.enableNetConnect();
    rmSync(sourceDirectory, { recursive: true, force: true, maxRetries: 3 });
  });

  beforeEach(() => {
    successLog = jest.spyOn(console, "log").mockImplementation(() => {});
    directory = mkdtempSync(join(tmpdir(), "repository-sync-test-target-"));
    destination = join(directory, "destination.git");
    git(directory, "init", "--bare", "--initial-branch=main", destination);
  });

  afterEach(() => {
    nock.cleanAll();
    mockRemotes.clear();
    successLog.mockRestore();
    rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
  });

  function mapRemotes(toProvider) {
    const gitHubUrl = "https://github.com/github-user/sample.git";
    const bitbucketUrl = "https://bitbucket.org/test-workspace/sample.git";
    mockRemotes.set(gitHubUrl, toProvider === "GitHub" ? destination : source);
    mockRemotes.set(
      bitbucketUrl,
      toProvider === "GitHub" ? source : destination
    );
  }

  test.each([false, true])(
    "GitHub to Bitbucket preserves all refs and private=%s",
    async (isPrivate) => {
      mapRemotes("Bitbucket");
      githubSource(isPrivate, 2);
      const target = bitbucketDestination(isPrivate);
      target
        .get(bitbucketPath)
        .reply(200, { uuid: "{destination-id}", is_private: isPrivate });

      await toBitbucket({ ...options, projectKey: "TEST" });

      expect(nock.isDone()).toBe(true);
      expect(refs(destination)).toBe(refs(source));
      expect(refs(destination)).toMatch(/refs\/heads\/feature/);
      expect(refs(destination)).toMatch(/refs\/tags\/v1/);
    }
  );

  test.each([false, true])(
    "Bitbucket to GitHub preserves all refs and private=%s",
    async (isPrivate) => {
      mapRemotes("GitHub");
      bitbucketSource(isPrivate, 2);
      const target = githubDestination(isPrivate);
      target.get(githubPath).reply(200, { id: 10, private: isPrivate });

      await toGitHub({ ...options, project: "Example Project" });

      expect(nock.isDone()).toBe(true);
      expect(refs(destination)).toBe(refs(source));
    }
  );

  test("refuses to push private code when Bitbucket reports a public destination", async () => {
    mapRemotes("Bitbucket");
    githubSource(true);
    bitbucketDestination(true, false);

    await expect(
      toBitbucket({ ...options, projectKey: "TEST" })
    ).rejects.toThrow(/identity or visibility/);

    expect(nock.isDone()).toBe(true);
    expect(refs(destination)).toBe("");
    expect(successLog).not.toHaveBeenCalledWith(
      expect.stringContaining("Migrated sample")
    );
  });

  test("refuses to push private code when GitHub reports a public destination", async () => {
    mapRemotes("GitHub");
    bitbucketSource(true);
    githubDestination(true, false);

    await expect(
      toGitHub({ ...options, project: "Example Project" })
    ).rejects.toThrow(/identity or visibility/);

    expect(nock.isDone()).toBe(true);
    expect(refs(destination)).toBe("");
    expect(successLog).not.toHaveBeenCalledWith(
      expect.stringContaining("Migrated sample")
    );
  });

  test("rejects GitHub internal visibility before creating a destination", async () => {
    mapRemotes("Bitbucket");
    githubSource(true, 0, "internal");

    await expect(toBitbucket(options)).rejects.toThrow(
      /Cannot preserve the visibility/
    );

    expect(nock.isDone()).toBe(true);
    expect(refs(destination)).toBe("");
  });

  test("refuses an existing destination without changing its refs", async () => {
    mapRemotes("GitHub");
    git(
      source,
      "push",
      destination,
      "refs/heads/main:refs/heads/destination-only"
    );
    const originalRefs = refs(destination);
    bitbucketSource(true);
    nock(github).get(githubPath).reply(200, { id: 20, private: true });

    await expect(
      toGitHub({ ...options, project: "Example Project" })
    ).rejects.toThrow(/Destination already exists/);

    expect(nock.isDone()).toBe(true);
    expect(refs(destination)).toBe(originalRefs);
  });

  test("does not push when destination creation fails", async () => {
    mapRemotes("GitHub");
    bitbucketSource(true);
    nock(github)
      .get(githubPath)
      .reply(404)
      .get("/user")
      .reply(200, { login: "github-user" })
      .post("/user/repos")
      .reply(422);

    await expect(
      toGitHub({ ...options, project: "Example Project" })
    ).rejects.toThrow(/HTTP 422/);

    expect(nock.isDone()).toBe(true);
    expect(refs(destination)).toBe("");
  });

  test("reports a rejected push as failure even when the server accepts another ref", async () => {
    mapRemotes("Bitbucket");
    git(destination, "config", "receive.hideRefs", "refs/heads/");
    githubSource(true, 1);
    bitbucketDestination(true);

    await expect(
      toBitbucket({ ...options, projectKey: "TEST" })
    ).rejects.toThrow(/git push failed/);

    expect(nock.isDone()).toBe(true);
    expect(refs(destination)).not.toMatch(/refs\/heads\//);
    expect(successLog).not.toHaveBeenCalledWith(
      expect.stringContaining("Migrated sample")
    );
  });

  test("copies refs when the destination does not advertise atomic pushes", async () => {
    mapRemotes("Bitbucket");
    git(destination, "config", "receive.advertiseAtomic", "false");
    githubSource(true, 3);
    const target = bitbucketDestination(true);
    target
      .get(bitbucketPath)
      .twice()
      .reply(200, { uuid: "{destination-id}", is_private: true });

    await toBitbucket({ ...options, projectKey: "TEST" });

    expect(nock.isDone()).toBe(true);
    expect(refs(destination)).toBe(refs(source));
  });

  test("does not advance a branch added to the destination after its empty-ref check", async () => {
    mapRemotes("Bitbucket");
    githubSource(true, 1);
    nock(bitbucket)
      .get(bitbucketPath)
      .reply(404)
      .post(bitbucketPath)
      .reply(200, { uuid: "{destination-id}" })
      .get(bitbucketPath)
      .reply(() => {
        git(source, "push", destination, "refs/heads/main:refs/heads/feature");
        return [200, { uuid: "{destination-id}", is_private: true }];
      });
    const originalMain = git(source, "rev-parse", "refs/heads/main");

    await expect(
      toBitbucket({ ...options, projectKey: "TEST" })
    ).rejects.toThrow(/git push failed/);

    expect(nock.isDone()).toBe(true);
    expect(refs(destination)).toBe(`${originalMain} refs/heads/feature`);
  });

  test("refuses to push if the source becomes private after it was listed as public", async () => {
    mapRemotes("Bitbucket");
    githubSource(false)
      .get(githubPath)
      .reply(200, { id: 2, private: true, visibility: "private" });
    bitbucketDestination(false);

    await expect(
      toBitbucket({ ...options, projectKey: "TEST" })
    ).rejects.toThrow(/Source identity or visibility changed/);

    expect(nock.isDone()).toBe(true);
    expect(refs(destination)).toBe("");
  });
});
