const { Command, Option } = require("commander");
const { resolveTokens } = require("./utils/tokens");
const {
  migrate: migrateBitbucketToGithub,
} = require("./commands/migrateBitbucketToGithub");
const {
  migrate: migrateGithubToBitbucket,
} = require("./commands/migrateGithubToBitbucket");

const program = new Command();

function bitbucketTokenOption() {
  return new Option(
    "-bt, --bitbucket-token <token>",
    "Bitbucket API token (prompts if missing)"
  ).env("BITBUCKET_TOKEN");
}

function githubTokenOption() {
  return new Option(
    "-gt, --github-token <token>",
    "GitHub token (prompts if missing)"
  ).env("GITHUB_TOKEN");
}

program
  .command("bitbucket-to-github")
  .description("Sync repositories between Bitbucket and Github")
  .requiredOption("-b, --bitbucket-user <username>", "Bitbucket username")
  .addOption(bitbucketTokenOption())
  .requiredOption("-g, --github-user <username>", "Github username")
  .addOption(githubTokenOption())
  .requiredOption("-w, --workspace <name>", "Bitbucket workspace name")
  .requiredOption("-p, --project <name>", "Bitbucket project name")
  .option("-o, --organization <name>", "Github organization name")
  .option("-e, --exclude <names...>", "List of repository names to exclude")
  .option(
    "-s, --specific-repos <names...>",
    "List of specific repository names to fetch"
  )
  .action(async (options) => {
    await migrateBitbucketToGithub(await resolveTokens(options));
  });

program
  .command("github-to-bitbucket")
  .description("Sync repositories between Bitbucket and Github")
  .requiredOption("-b, --bitbucket-user <username>", "Bitbucket username")
  .addOption(bitbucketTokenOption())
  .requiredOption("-g, --github-user <username>", "Github username")
  .addOption(githubTokenOption())
  .requiredOption("-w, --workspace <name>", "Bitbucket workspace name")
  .requiredOption("-pk, --project-key <name>", "Bitbucket project key")
  .option("-o, --organization <name>", "Github organization name")
  .option("-e, --exclude <names...>", "List of repository names to exclude")
  .option(
    "-s, --specific-repos <names...>",
    "List of specific repository names to fetch"
  )
  .option("--dry-run")
  .action(async (options) => {
    await migrateGithubToBitbucket(await resolveTokens(options));
  });

module.exports = { program };
