const { apiClient } = require("../utils/api");

function githubClient(token, username, organization) {
  const request = apiClient("https://api.github.com", token);
  const owner = organization || username;
  const ownerPath = encodeURIComponent(owner);
  const listing = organization
    ? `/orgs/${ownerPath}/repos?type=all`
    : "/user/repos?affiliation=owner&visibility=all";

  async function listRepositories() {
    async function collect(url, repositories) {
      if (!url) return repositories;
      const response = await request("List GitHub repositories", url);
      if (!Array.isArray(response.data)) {
        throw new Error("GitHub returned an invalid repository list.");
      }
      const page = response.data.filter(
        (repo) => repo.owner?.login?.toLowerCase() === owner.toLowerCase()
      );
      const next = response.headers?.link
        ?.split(/,\s*(?=<)/)
        .map((link) => link.match(/^<([^>]+)>;\s*rel="next"/))
        .find(Boolean)?.[1];
      return collect(next, repositories.concat(page));
    }

    const repositories = await collect(
      `${listing}&per_page=100&sort=full_name&direction=asc`,
      []
    );
    return repositories.map((repo) => ({
      id: repo.id,
      name: repo.name,
      isPrivate: repo.private,
      visibility: repo.visibility,
    }));
  }

  function repositoryPath(name) {
    return `/repos/${ownerPath}/${encodeURIComponent(name)}`;
  }

  async function getRepository(name) {
    try {
      const { data } = await request(
        `Read GitHub repository ${name}`,
        repositoryPath(name)
      );
      return {
        id: data.id,
        isPrivate: data.private,
        visibility: data.visibility,
      };
    } catch (error) {
      if (error.status === 404) return null;
      throw error;
    }
  }

  async function createRepository(name, isPrivate) {
    if (!organization) {
      const { data } = await request(
        "Read the authenticated GitHub user",
        "/user"
      );
      if (data.login?.toLowerCase() !== owner.toLowerCase()) {
        throw new Error(
          "The GitHub token does not belong to the destination user."
        );
      }
    }
    const { data, status } = await request(
      `Create GitHub repository ${name}`,
      organization ? `/orgs/${ownerPath}/repos` : "/user/repos",
      { method: "POST", data: { name, private: isPrivate, auto_init: false } }
    );
    if (status !== 201 || !data.id) {
      throw new Error(`GitHub did not confirm creation of ${name}.`);
    }
    return data.id;
  }

  return { listRepositories, getRepository, createRepository };
}

module.exports = { githubClient };
