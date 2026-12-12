const nock = require("nock");
const { bitbucketClient, toValidSlug } = require("../../src/models/bitbucket");

const host = "https://api.bitbucket.org";
const path = "/2.0/repositories/test-workspace";
const client = bitbucketClient("test-token", "test-workspace");

beforeAll(() => nock.disableNetConnect());
afterAll(() => nock.enableNetConnect());
afterEach(() => nock.cleanAll());

test("follows the API's next link and preserves the source privacy values", async () => {
  const cursor = "opaque-token";
  const api = nock(host, { reqheaders: { authorization: "Bearer test-token" } })
    .get(path)
    .query({ pagelen: 100, q: 'project.name = "Example Project"' })
    .reply(200, {
      values: [{ slug: "first", is_private: true }],
      next: `${host + path}?after=${cursor}`,
    })
    .get(path)
    .query({ after: cursor })
    .reply(200, { values: [{ slug: "second", is_private: false }] });

  await expect(client.listRepositories("Example Project")).resolves.toEqual([
    { name: "first", isPrivate: true },
    { name: "second", isPrivate: false },
  ]);
  expect(api.isDone()).toBe(true);
});

test("keeps the destination slug used by both the API and Git", () => {
  expect(toValidSlug("SomeRepo")).toBe("somerepo");
});

test("sends privacy and project key in the creation body", async () => {
  const body = { scm: "git", is_private: true, project: { key: "EXAMPLE" } };
  const api = nock(host)
    .post(`${path}/test-repo`, body)
    .reply(200, { uuid: "repo-id" });

  await expect(
    client.createRepository("test-repo", true, "EXAMPLE")
  ).resolves.toBe("repo-id");
  expect(api.isDone()).toBe(true);
});

test("does not treat an unexpected API failure as a missing repository", async () => {
  nock(host)
    .get(`${path}/test-repo`)
    .reply(403, { error: { message: "test-token" } });

  await expect(client.getRepository("test-repo")).rejects.toThrow(
    /^Read Bitbucket repository test-repo failed \(HTTP 403\)\.$/
  );
});
