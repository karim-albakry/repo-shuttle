# RepoShuttle

Copy a repository from GitHub to Bitbucket Cloud or the other way around. RepoShuttle creates the new repository for you and brings over the code, its history, branches, and tags. A private repository stays private, and a public one stays public. The original stays where it is.

Start with one small repository so you can check the copy before moving more. If RepoShuttle is installed and you've entered your tokens in this terminal, jump to [Copy one repository](#3-copy-one-repository).

## 1. Install RepoShuttle

Install [Git](https://git-scm.com/downloads/) and the [LTS version of Node.js](https://nodejs.org/en/download). Open **PowerShell** on Windows or **Terminal** on macOS or Linux. Copy and run these lines one at a time.

```sh
git clone https://github.com/karim-albakry/repo-shuttle.git
cd repo-shuttle
npm install
```

If PowerShell says it can't run `npm`, use `npm.cmd` wherever this guide says `npm`.

## 2. Sign in with access tokens

You'll need one token from each service. A token works like a password for the tool. Choose an expiration date that gives you time to finish, and keep both tokens private.

1. **GitHub.** Create a **personal access token (classic)**. Select `public_repo` for a public repository or `repo` for a private one. If you're copying to GitHub and the repository contains GitHub Actions workflows, also select `workflow`. [Create a GitHub token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens#creating-a-personal-access-token-classic)
2. **Bitbucket.** Choose **Create API token with scopes**, then select **Bitbucket**. Under **Repositories**, select **Read**. If you're copying to Bitbucket, also select **Write** and **Admin** so RepoShuttle can create the new repository and upload your code. [Create a Bitbucket token](https://support.atlassian.com/bitbucket-cloud/docs/create-an-api-token)

Run the lines for your computer in the same terminal window you used to install RepoShuttle. Paste the matching token at each prompt and press Enter.

**Windows (PowerShell)**

```powershell
$env:GITHUB_TOKEN = Read-Host "Paste your GitHub token"
$env:BITBUCKET_TOKEN = Read-Host "Paste your Bitbucket token"
```

**macOS or Linux (Bash or Zsh)**

```sh
printf 'Paste your GitHub token and press Enter\n'
read -rs GITHUB_TOKEN
printf '\nPaste your Bitbucket token and press Enter\n'
read -rs BITBUCKET_TOKEN
printf '\n'
export GITHUB_TOKEN BITBUCKET_TOKEN
```

If you open a new terminal window, go back to the `repo-shuttle` folder and enter the tokens again.

## 3. Copy one repository

Choose a direction below. Replace the values written in `CAPITAL_LETTERS` with your own details and keep the quotes. Leave the name free on the receiving side so RepoShuttle can create it.

| Replace this | Where to find it |
| --- | --- |
| `GITHUB_USERNAME` | The name in your GitHub profile link, like `alex-dev` in `github.com/alex-dev`. |
| `BITBUCKET_USERNAME` | The **Username** in your Bitbucket personal settings. |
| `BITBUCKET_WORKSPACE` | The first part after `bitbucket.org/` in a repository link, like `my-team` in `bitbucket.org/my-team/notes-app`. |
| `REPO_NAME` | The last part of the source repository link, like `notes-app` in `bitbucket.org/my-team/notes-app`. |

### From Bitbucket to GitHub

Replace `BITBUCKET_PROJECT_NAME` with the project name shown at the top of the Bitbucket repository page, for example `Team Tools`. The new repository will appear under your GitHub account.

```sh
npm start -- bitbucket-to-github --bitbucket-user "BITBUCKET_USERNAME" --github-user "GITHUB_USERNAME" --workspace "BITBUCKET_WORKSPACE" --project "BITBUCKET_PROJECT_NAME" --specific-repos "REPO_NAME"
```

### From GitHub to Bitbucket

Open the Bitbucket project you want to copy into. Replace `BITBUCKET_PROJECT_KEY` with the short code after `/projects/` in its link. For example, if the link ends in `/projects/TOOLS`, the key is `TOOLS`.

```sh
npm start -- github-to-bitbucket --bitbucket-user "BITBUCKET_USERNAME" --github-user "GITHUB_USERNAME" --workspace "BITBUCKET_WORKSPACE" --project-key "BITBUCKET_PROJECT_KEY" --specific-repos "REPO_NAME"
```

## 4. Check the copy

For a private repository named `notes-app`, a successful copy ends with a message like this.

```text
[INFO] Migrated notes-app with private visibility.
```

Open the new repository in your browser. Check that you can see the code and that the **Public** or **Private** label matches the original. If the homepage shows a different branch, you can choose the default branch in the new repository's settings.

Issues, pull requests, and who has access need to be set up or moved separately. The same applies to large files managed with Git LFS.

## If you get stuck

| What you see | What to check |
| --- | --- |
| **Repositories could not be found or accessed** | Check the source repository name in its link and confirm your account and token can see it. For Bitbucket, also check the workspace and project name. |
| **Destination already exists** | Try a repository whose name is still free on the receiving side. RepoShuttle leaves an existing repository alone. |
| **HTTP 401 or 403** | Check that the token is still valid and that your account can read the original or create the copy, depending on which service reported the error. |
| **Bitbucket refuses to create a public repository** | Choose a Bitbucket project that allows public repositories. [How Bitbucket project privacy works](https://support.atlassian.com/bitbucket-cloud/docs/create-a-project/#Private-and-public-projects) |

## More options

<details>
<summary>Copy several repositories or use a GitHub organization</summary>

- **Pick several repositories.** Put their names after `--specific-repos`, separated by spaces. For example, use `--specific-repos notes-app recipe-site`.
- **Copy all repositories in the selected account or project.** Leave out `--specific-repos`. The tool will select every repository it can read under the chosen GitHub owner or in the chosen Bitbucket project.
- **Skip specific repositories.** Add `--exclude` followed by the names to skip, such as `--exclude old-app demo-app`.
- **Use a GitHub organization.** Add `--organization` followed by its name, such as `--organization my-team`. Keep your own username in `--github-user`.

Run `npm start -- bitbucket-to-github --help` or `npm start -- github-to-bitbucket --help` to see all the options.

</details>

## Run the tests

If you're working on RepoShuttle, run `npm test` from the project folder. The tests use temporary repositories and simulated GitHub and Bitbucket responses.

RepoShuttle is available under the [MIT license](LICENSE).
