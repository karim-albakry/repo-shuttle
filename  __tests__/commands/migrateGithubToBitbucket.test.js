const {
  validateOptions,
} = require("../../src/commands/migrateGithubToBitbucket");

const options = {
  bitbucketUser: "user",
  bitbucketToken: "token",
  githubUser: "user",
  githubToken: "token",
  workspace: "workspace",
};

test("rejects invalid options before starting a GitHub migration", () => {
  expect(() => validateOptions({ ...options, githubUser: "" })).toThrow(
    /githubUser/
  );
});

test("validates the Bitbucket project key and defaults the repository filters", () => {
  expect(validateOptions({ ...options, projectKey: "EXAMPLE" })).toMatchObject({
    projectKey: "EXAMPLE",
    exclude: [],
    specificRepos: [],
  });
});
