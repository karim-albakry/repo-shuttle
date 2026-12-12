const Joi = require("joi");
const { transferRepository } = require("../utils/git");
const { log, success } = require("../utils/logger");

const namePattern = /^(?!\.{1,2}$)[\w.-]+$/;
const commonOptions = {
  bitbucketUser: Joi.string().required(),
  bitbucketToken: Joi.string().required(),
  githubUser: Joi.string().pattern(namePattern).required(),
  githubToken: Joi.string().required(),
  workspace: Joi.string().pattern(namePattern).required(),
  exclude: Joi.array().items(Joi.string()).default([]),
  organization: Joi.string().pattern(namePattern).allow(""),
  specificRepos: Joi.array().items(Joi.string()).default([]),
};

function validate(options, directionOptions) {
  const result = Joi.object({ ...commonOptions, ...directionOptions }).validate(
    options
  );
  if (result.error) {
    // Validation errors can include the value of an option, including tokens.
    const field = result.error.details[0].path.join(".") || "options";
    throw new Error(`Invalid or missing migration option: ${field}.`);
  }
  return result.value;
}

function gitRemote(host, owner, name, username, token) {
  return {
    url: `https://${host}/${encodeURIComponent(owner)}/${encodeURIComponent(
      name
    )}.git`,
    username,
    token,
  };
}

async function migrateRepositories(repositories, options) {
  const {
    exclude,
    specificRepos,
    source,
    destination,
    sourceRemote,
    destinationRemote,
    projectKey,
    targetName,
  } = options;
  const selected = repositories.filter(
    ({ name }) =>
      !exclude.includes(name) &&
      (!specificRepos.length || specificRepos.includes(name))
  );
  const missing = specificRepos.filter(
    (name) =>
      !exclude.includes(name) &&
      !selected.some((repository) => repository.name === name)
  );
  if (missing.length) {
    throw new Error(
      "Some requested repositories could not be found or accessed."
    );
  }
  if (!selected.length) {
    throw new Error("No repositories matched the migration options.");
  }

  const names = new Set();
  const jobs = selected.map((repository) => {
    const { id, name, isPrivate, visibility } = repository;
    if (typeof name !== "string" || !namePattern.test(name)) {
      throw new Error("The source returned an invalid repository name.");
    }
    const target = targetName ? targetName(name) : name;
    if (!namePattern.test(target) || names.has(target.toLowerCase())) {
      throw new Error(
        `A destination repository name is invalid or collides with another destination: ${target}.`
      );
    }
    names.add(target.toLowerCase());
    const expectedVisibility = isPrivate ? "private" : "public";
    if (
      !id ||
      typeof isPrivate !== "boolean" ||
      (visibility && visibility !== expectedVisibility)
    ) {
      throw new Error(
        `Cannot preserve the visibility of source repository ${name}.`
      );
    }
    return { id, name, target, isPrivate, expectedVisibility };
  });

  await jobs.reduce(async (previous, job) => {
    await previous;
    const { id: sourceId, name, target, isPrivate, expectedVisibility } = job;
    log(`Migrating ${name} to ${target}.`);
    try {
      await transferRepository({
        source: sourceRemote(name),
        destination: destinationRemote(target),
        prepareDestination: async () => {
          if (await destination.getRepository(target)) {
            throw new Error(
              "Destination already exists. Use a new, empty destination."
            );
          }
          return destination.createRepository(target, isPrivate, projectKey);
        },
        verifyDestination: async (id) => {
          const actual = await destination.getRepository(target);
          if (
            !id ||
            actual?.id !== id ||
            actual.isPrivate !== isPrivate ||
            (actual.visibility && actual.visibility !== expectedVisibility)
          ) {
            throw new Error(
              "Destination identity or visibility could not be verified."
            );
          }
          const currentSource = await source.getRepository(name);
          if (
            currentSource?.id !== sourceId ||
            currentSource.isPrivate !== isPrivate ||
            (currentSource.visibility &&
              currentSource.visibility !== expectedVisibility)
          ) {
            throw new Error(
              "Source identity or visibility changed during migration."
            );
          }
        },
      });
    } catch (error) {
      throw new Error(`Migration failed for ${name}: ${error.message}`);
    }
    success(`Migrated ${name} with ${expectedVisibility} visibility.`);
  }, Promise.resolve());
}

module.exports = { validate, gitRemote, migrateRepositories };
