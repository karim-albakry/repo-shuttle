const Joi = require("joi");
const { githubClient } = require("../models/github");
const { bitbucketClient } = require("../models/bitbucket");
const { validate, gitRemote, migrateRepositories } = require("./migrate");

function validateOptions(options) {
  return validate(options, { project: Joi.string().allow(null) });
}

async function migrate(options) {
  const {
    bitbucketUser,
    bitbucketToken,
    githubUser,
    githubToken,
    organization,
    workspace,
    project,
    exclude,
    specificRepos,
  } = validateOptions(options);
  const githubOwner = organization || githubUser;
  const source = bitbucketClient(bitbucketToken, workspace);
  const destination = githubClient(githubToken, githubUser, organization);
  await migrateRepositories(await source.listRepositories(project), {
    exclude,
    specificRepos,
    source,
    destination,
    sourceRemote: (name) =>
      gitRemote(
        "bitbucket.org",
        workspace,
        name,
        bitbucketUser,
        bitbucketToken
      ),
    destinationRemote: (name) =>
      gitRemote("github.com", githubOwner, name, "x-access-token", githubToken),
  });
}

module.exports = { migrate, validateOptions };
