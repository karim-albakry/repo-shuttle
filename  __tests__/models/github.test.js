const nock = require("nock");
const { githubClient } = require("../../src/models/github");

const host = "https://api.github.com";
const client = githubClient("test-token", "test-user");
const query = {
  affiliation: "owner",
  visibility: "all",
  per_page: 100,
  sort: "full_name",
  direction: "asc",
};

beforeAll(() => nock.disableNetConnect());
afterAll(() => nock.enableNetConnect());
afterEach(() => nock.cleanAll());

test("follows GitHub pagination and includes private repositories for the requested owner", async () => {
  const firstPage = Array.from({ length: 100 }, (_, i) => ({
    name: `repo-${i}`,
    private: false,
    visibility: "public",
    owner: { login: "Test-User" },
  }));
  const next = `${host}/user/repos?page=2`;
  const api = nock(host, { reqheaders: { authorization: "Bearer test-token" } })
    .get("/user/repos")
    .query(query)
    .reply(200, firstPage, {
      link: `<${next}>; rel="next", <${next}>; rel="last"`,
    })
    .get("/user/repos")
    .query({ page: 2 })
    .reply(200, [
      {
        name: "secret",
        private: true,
        visibility: "private",
        owner: { login: "test-user" },
      },
      {
        name: "other-owner",
        private: true,
        visibility: "private",
        owner: { login: "other-user" },
      },
    ]);

  const repos = await client.listRepositories();

  expect(api.isDone()).toBe(true);
  expect(repos).toHaveLength(101);
  expect(repos.at(-1)).toEqual({
    name: "secret",
    isPrivate: true,
    visibility: "private",
  });
});

test("uses the organization endpoint when an organization is selected", async () => {
  const api = nock(host)
    .get("/orgs/test-org/repos")
    .query({ type: "all", per_page: 100, sort: "full_name", direction: "asc" })
    .reply(200, [
      {
        name: "owned",
        private: true,
        visibility: "private",
        owner: { login: "test-org" },
      },
    ]);

  await expect(
    githubClient("test-token", "test-user", "test-org").listRepositories()
  ).resolves.toEqual([
    { name: "owned", isPrivate: true, visibility: "private" },
  ]);
  expect(api.isDone()).toBe(true);
});

test("does not honor an off-domain pagination link", async () => {
  nock(host).get("/user/repos").query(query).reply(200, [], {
    link: '<https://elsewhere.example/user/repos?page=2>; rel="next"',
  });

  await expect(client.listRepositories()).rejects.toThrow(
    /outside its own service/
  );
});

test("fails visibly when listing repositories fails", async () => {
  nock(host)
    .get("/user/repos")
    .query(query)
    .reply(500, { message: "test-token" });

  await expect(client.listRepositories()).rejects.toThrow(
    /^List GitHub repositories failed \(HTTP 500\)\.$/
  );
});

test("checks the authenticated user before creating a personal repository", async () => {
  const api = nock(host).get("/user").reply(200, { login: "different-user" });

  await expect(client.createRepository("sample", true)).rejects.toThrow(
    /does not belong/
  );
  expect(api.isDone()).toBe(true);
});

test("waits for a rate-limited create to succeed", async () => {
  const body = { name: "sample", private: true, auto_init: false };
  const api = nock(host)
    .post("/orgs/test-org/repos", body)
    .reply(429, {}, { "Retry-After": "0" })
    .post("/orgs/test-org/repos", body)
    .reply(201, { id: 123 });

  await expect(
    githubClient("test-token", "test-user", "test-org").createRepository(
      "sample",
      true
    )
  ).resolves.toBe(123);
  expect(api.isDone()).toBe(true);
});
