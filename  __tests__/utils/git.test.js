const { execFile } = require("node:child_process");
const { transferRepository } = require("../../src/utils/git");

jest.mock("node:child_process", () => ({ execFile: jest.fn() }));

test("uses credentials only in the Git subprocess environment and redacts Git failures", async () => {
  const secret = "fixture-credential";
  const remote = {
    url: "https://github.com/example/repo.git",
    username: "x-access-token",
    token: secret,
  };
  execFile.mockImplementationOnce((_command, _args, _options, callback) => {
    callback(
      Object.assign(new Error(secret), { stderr: `remote output: ${secret}` })
    );
  });
  const prepareDestination = jest.fn();

  await expect(
    transferRepository({ source: remote, prepareDestination })
  ).rejects.toThrow(
    /^git clone failed\. Check repository access and branch or tag rules\.$/
  );

  const [command, args, { env }] = execFile.mock.calls[0];
  expect(command).toBe("git");
  expect(args).toEqual([
    "clone",
    "--bare",
    "--",
    remote.url,
    expect.any(String),
  ]);
  expect(args.join(" ")).not.toContain(secret);
  expect(env.GIT_CONFIG_KEY_3).toBe("http.https://github.com/.extraHeader");
  const auth = env.GIT_CONFIG_VALUE_3.replace("Authorization: Basic ", "");
  expect(Buffer.from(auth, "base64").toString()).toBe(
    `x-access-token:${secret}`
  );
  expect(env.GIT_TERMINAL_PROMPT).toBe("0");
  expect(prepareDestination).not.toHaveBeenCalled();
});
