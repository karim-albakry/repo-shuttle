# Repository Sync

Copy a Git repository between GitHub and Bitbucket Cloud. The copy includes your code, commit history, branches, and tags. A private repository stays private, and a public repository stays public. The original stays where it is.

Issues, pull requests, team permissions, the default branch setting, and Git LFS files need to be set up or moved separately.

## 1. Install the tool

Install [Git](https://git-scm.com/downloads) and the [LTS version of Node.js](https://nodejs.org/en/download). Open PowerShell on Windows or Terminal on macOS or Linux. Run these lines one at a time.

```sh
git clone https://github.com/karim-albakry/repository-sync.git
cd repository-sync
npm install
```

If PowerShell blocks `npm`, use `npm.cmd` in its place in the commands on this page.

## 2. Connect your accounts

Create one access token for each service. Treat tokens like passwords and choose an expiration date that gives you time to copy your repositories. Your accounts need permission to read the original and create a repository on the receiving side.

- **GitHub** — Create a **personal access token (classic)**. Select `public_repo` for a public repository or `repo` for a private one. If you're copying to GitHub and the original contains GitHub Actions workflows, also select `workflow`. [GitHub token setup](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens#creating-a-personal-access-token-classic)
- **Bitbucket** — Create an API token with scopes and choose **Bitbucket** as the app. Under **Repositories**, select **Read**. If you're copying to Bitbucket, also select **Write** and **Admin** so the tool can create the repository and upload the code. [Bitbucket token setup](https://support.atlassian.com/bitbucket-cloud/docs/create-an-api-token)

In the same terminal window, run the block for your system. Paste each token when prompted, then press Enter.

**Windows (PowerShell)**

```powershell
$env:GITHUB_TOKEN = Read-Host "Paste your GitHub token"
$env:BITBUCKET_TOKEN = Read-Host "Paste your Bitbucket token"
```

**macOS or Linux (Zsh or Bash)**

```sh
printf 'Paste your GitHub token and press Enter\n'
read -rs GITHUB_TOKEN
printf '\nPaste your Bitbucket token and press Enter\n'
read -rs BITBUCKET_TOKEN
printf '\n'
export GITHUB_TOKEN BITBUCKET_TOKEN
```

## 3. Copy your first repository

Pick one direction below. Replace the example names with your own before running the command. The tool creates the new repository for you, so leave that name available on the receiving side.

| What you need | Example | Where to find it |
| --- | --- | --- |
| GitHub username | `alex-dev` | In your profile URL, such as `github.com/alex-dev`. |
| Bitbucket username | `alex-bb` | In your Bitbucket personal settings under **Username**. |
| Bitbucket workspace | `example-team` | The first part after `bitbucket.org/` in a repository link. |
| Repository name | `notes-app` | The part after the account or workspace in the repository link. |

### Bitbucket to GitHub

This copies `notes-app` from the **Team Tools** project in the `example-team` workspace to `github.com/alex-dev/notes-app`. Use the project name shown at the top of the Bitbucket repository page. Keep the quotes around a name with spaces.

```sh
npm start -- bitbucket-to-github --bitbucket-user alex-bb --github-user alex-dev --workspace example-team --project "Team Tools" --specific-repos notes-app
```

### GitHub to Bitbucket

This copies `recipe-site` from `github.com/alex-dev/recipe-site` to the **Team Tools** project in the `example-team` workspace. Open that project in Bitbucket and look at its URL. The short code after `/projects/` is the project key. This example uses `TOOLS`.

```sh
npm start -- github-to-bitbucket --bitbucket-user alex-bb --github-user alex-dev --workspace example-team --project-key TOOLS --specific-repos recipe-site
```

When you see `Migrated` in the terminal, open the new repository in GitHub or Bitbucket. Check that your code is there and that the repository is still public or private as expected.

## If something goes wrong

- **Repository could not be found or accessed.** Check the name in the repository link, the Bitbucket workspace, and whether your token can read the repository.
- **Destination already exists.** This tool creates a new repository. Pick a source repository whose name is available on the receiving side.
- **A service refuses the request.** Check that the token is still valid and has the permissions described above. If you're copying a public repository to Bitbucket, choose a project that allows public repositories. [Bitbucket project privacy](https://support.atlassian.com/bitbucket-cloud/docs/create-a-project/#Private-and-public-projects)

## Copy more repositories

Add more names after `--specific-repos`, separated by spaces, to copy them in one run. If you leave out this option, the tool selects all accessible repositories under the chosen GitHub owner or in the chosen Bitbucket project.

- `--exclude old-app sample-app` skips those repositories.
- `--organization my-team` uses a GitHub organization as the source or destination instead of your personal account. Keep `--github-user` in the command.
- `npm start -- bitbucket-to-github --help` or `npm start -- github-to-bitbucket --help` lists the options, including their short forms.

## Running tests

Run `npm test` to check both directions with temporary Git repositories and simulated GitHub and Bitbucket APIs.

## License

[MIT](LICENSE)
