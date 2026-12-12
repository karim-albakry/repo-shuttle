const {
  validateOptions,
} = require("../../src/commands/migrateBitbucketToGithub");

const options = {
  bitbucketUser: "user",
  bitbucketToken: "token",
  githubUser: "user",
  githubToken: "token",
  workspace: "workspace",
};

test("rejects invalid options before starting a Bitbucket migration", () => {
  expect(() => validateOptions({ ...options, workspace: ".." })).toThrow(
    /workspace/
  );
});

test("validates the project name and accepts legacy optional fields", () => {
  expect(
    validateOptions({
      ...options,
      project: "Example Project",
      organization: "",
    })
  ).toMatchObject({
    project: "Example Project",
    organization: "",
    exclude: [],
    specificRepos: [],
  });
});
