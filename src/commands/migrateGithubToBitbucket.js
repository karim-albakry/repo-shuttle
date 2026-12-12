const Joi = require("joi");
const { githubClient } = require("../models/github");
const { bitbucketClient, toValidSlug } = require("../models/bitbucket");
const { validate, gitRemote, migrateRepositories } = require("./migrate");

function validateOptions(options) {
  return validate(options, { projectKey: Joi.string().allow(null) });
}

async function migrate(options) {
  const {
    bitbucketUser,
    bitbucketToken,
    githubUser,
    githubToken,
    organization,
    workspace,
    projectKey,
    exclude,
    specificRepos,
    dryRun = false,
  } = validateOptions(options);
  const githubOwner = organization || githubUser;
  const source = githubClient(githubToken, githubUser, organization);
  const destination = bitbucketClient(bitbucketToken, workspace);
  if (dryRun) {
    console.log("dry run.......");
    return;
  }
  await migrateRepositories(await source.listRepositories(), {
    exclude,
    specificRepos,
    source,
    destination,
    projectKey,
    targetName: toValidSlug,
    sourceRemote: (name) =>
      gitRemote("github.com", githubOwner, name, "x-access-token", githubToken),
    destinationRemote: (name) =>
      gitRemote(
        "bitbucket.org",
        workspace,
        name,
        bitbucketUser,
        bitbucketToken
      ),
  });
}

module.exports = { migrate, validateOptions };
