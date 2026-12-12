const { apiClient } = require("../utils/api");

function toValidSlug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9-_.]/g, "-")
    .replace(/-{2,}/g, "-");
}

function bitbucketClient(token, workspace) {
  const request = apiClient("https://api.bitbucket.org", token);
  const base = `/2.0/repositories/${encodeURIComponent(workspace)}`;

  async function listRepositories(project) {
    const query = project
      ? `&q=${encodeURIComponent(`project.name = ${JSON.stringify(project)}`)}`
      : "";

    async function collect(url, repositories) {
      if (!url) return repositories;
      const { data } = await request("List Bitbucket repositories", url);
      if (!Array.isArray(data.values)) {
        throw new Error("Bitbucket returned an invalid repository list.");
      }
      return collect(data.next, repositories.concat(data.values));
    }

    const repositories = await collect(`${base}?pagelen=100${query}`, []);
    return repositories.map((repo) => ({
      id: repo.uuid,
      name: repo.slug,
      isPrivate: repo.is_private,
    }));
  }

  function repositoryPath(name) {
    return `${base}/${encodeURIComponent(name)}`;
  }

  async function getRepository(name) {
    try {
      const { data } = await request(
        `Read Bitbucket repository ${name}`,
        repositoryPath(name)
      );
      return { id: data.uuid, isPrivate: data.is_private };
    } catch (error) {
      if (error.status === 404) return null;
      throw error;
    }
  }

  async function createRepository(name, isPrivate, projectKey) {
    const repository = { scm: "git", is_private: isPrivate };
    if (projectKey) repository.project = { key: projectKey };
    const { data, status } = await request(
      `Create Bitbucket repository ${name}`,
      repositoryPath(name),
      { method: "POST", data: repository }
    );
    if (status !== 200 || !data.uuid) {
      throw new Error(`Bitbucket did not confirm creation of ${name}.`);
    }
    return data.uuid;
  }

  return { listRepositories, getRepository, createRepository };
}

module.exports = { bitbucketClient, toValidSlug };
