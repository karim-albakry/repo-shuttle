# Repository Sync Tool

This command-line tool migrates Git commit history, branches, and tags between Bitbucket Cloud and GitHub, and preserves public or private repository visibility. Each migration creates a new destination repository, checks its identity and visibility before uploading, and compares the branch and tag IDs after the upload. It stops if the destination already exists or the source visibility cannot be preserved. Hosting metadata such as issues, pull requests, permissions, and the default branch setting, as well as Git LFS objects, require separate migration.

## Installation

Install Node.js 18 or newer and put Git on your PATH before running the tool.

1. Clone this repository:

```
git clone https://github.com/karim-albakry/repository-sync.git
```

2. Change to the project directory:

```
cd repository-sync
```

3. Install the dependencies:

```
npm install
```

## Usage

### Migrating Repositories

Set `GITHUB_TOKEN` and `BITBUCKET_TOKEN` in your environment using your shell or secret manager. Use tokens with permission to read the source and to create, read, and push to the destination. Use a Bitbucket Cloud API token and your Bitbucket username. The legacy `-gt` and `-bt` flags are also accepted.

#### Bitbucket to GitHub

To migrate repositories from a Bitbucket workspace to a GitHub user or organization account, use the following command:

```
npm start -- bitbucket-to-github -b <bitbucket_user> -g <github_user> -w <workspace> -p <project> [options]
```

#### GitHub to Bitbucket

To migrate repositories from a GitHub user or organization account to a Bitbucket workspace, use the following command:

```
npm start -- github-to-bitbucket -b <bitbucket_user> -g <github_user> -w <workspace> -pk <project_key> [options]
```

Replace the placeholders with your actual credentials and information:

- `<bitbucket_user>`: Your Bitbucket username
- `<github_user>`: Your GitHub username
- `<workspace>`: The Bitbucket workspace name
- `<project>`: The Bitbucket project name (for Bitbucket to GitHub migration)
- `<project_key>`: The Bitbucket project key (for GitHub to Bitbucket migration)

#### Options

- `-o, --organization <name>`: The GitHub organization name (optional)
- `-e, --exclude <names...>`: A list of repository names to exclude from the sync process (optional)
- `-s, --specific-repos <names...>`: A list of specific repository names to fetch and sync (optional)

### Running Tests

To run the tests using the [Jest testing framework](https://jestjs.io/), use the following command:

```
npm test
```

Tests exercise both directions with temporary Git repositories and simulated provider APIs. They check public and private visibility, branch and tag IDs, and failed or unsafe migrations.

## Examples

Set `GITHUB_TOKEN` and `BITBUCKET_TOKEN` before running either example. Replace the example account, workspace, project, and repository names with your own. `--specific-repos` selects which repositories to migrate.

### Bitbucket to GitHub

Copy `billing-api` and `billing-worker` from the **Platform Tools** project in the `example-workspace` Bitbucket workspace to the `example-dev` GitHub account. This command takes the Bitbucket **project name** in `--project`.

```sh
npm start -- bitbucket-to-github --bitbucket-user example-bb-user --github-user example-dev --workspace example-workspace --project "Platform Tools" --specific-repos billing-api billing-worker
```

### GitHub to Bitbucket

Copy `docs-site` and `status-page` from the `example-dev` GitHub account to the **Platform Tools** project in the `example-workspace` Bitbucket workspace. This command takes the Bitbucket **project key** (`PLAT` in this example) in `--project-key`.

```sh
npm start -- github-to-bitbucket --bitbucket-user example-bb-user --github-user example-dev --workspace example-workspace --project-key PLAT --specific-repos docs-site status-page
```

## License

This project is licensed under the [MIT License](LICENSE).
