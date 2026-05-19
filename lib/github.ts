import { Octokit } from "@octokit/rest";

type TreeNode = { [key: string]: TreeNode | null };

type ToolResult = {
  content: { type: "text"; text: string }[];
  isError?: boolean;
};

const DOC_PREFIX = "src/documentation/";

const getEnv = () => {
  const token = process.env.GITHUB_TOKEN;
  const owner = process.env.GITHUB_REPO_OWNER;
  const repo = process.env.GITHUB_REPO_NAME;
  const branch = process.env.GITHUB_BRANCH;
  return { token, owner, repo, branch };
};

const missingEnvError = (): ToolResult => ({
  content: [
    {
      type: "text",
      text: "Error: faltan variables de entorno (GITHUB_TOKEN, GITHUB_REPO_OWNER, GITHUB_REPO_NAME, GITHUB_BRANCH).",
    },
  ],
  isError: true,
});

const buildTree = (paths: string[]): TreeNode => {
  const root: TreeNode = {};
  for (const path of paths) {
    const parts = path.split("/");
    let node: TreeNode = root;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      if (!part) continue;
      if (i === parts.length - 1) {
        node[part] = null;
      } else {
        node[part] = node[part] || {};
        node = node[part] as TreeNode;
      }
    }
  }
  return root;
};

const renderTree = (node: TreeNode, prefix = "", isLast = true): string => {
  const entries = Object.entries(node).sort(([a], [b]) => a.localeCompare(b, "es"));
  let result = "";
  entries.forEach(([name, child], idx) => {
    const last = idx === entries.length - 1;
    const connector = last ? "└── " : "├── ";
    const nextPrefix = prefix + (isLast ? "    " : "│   ");
    if (child === null) {
      if (name.endsWith(".md")) {
        result += `${prefix}${connector}${name} 🧩\n`;
      }
    } else {
      result += `${prefix}${connector}${name}/ 📁\n`;
      result += renderTree(child, nextPrefix, last);
    }
  });
  return result;
};

const describeError = (err: unknown, baseMessage: string): string => {
  let msg = baseMessage;
  if (err && typeof err === "object") {
    if ("message" in err) msg += `\nDetalles: ${(err as { message: string }).message}`;
    if ("status" in err) msg += `\nStatus: ${(err as { status: number }).status}`;
    if (
      "response" in err &&
      (err as { response?: { data?: unknown } }).response?.data
    ) {
      msg += `\nDatos: ${JSON.stringify(
        (err as { response: { data: unknown } }).response.data,
      )}`;
    }
  }
  return msg;
};

export async function getDocumentationTree({
  recursive,
}: {
  recursive?: boolean;
}): Promise<ToolResult> {
  const { token, owner, repo, branch } = getEnv();
  if (!token || !owner || !repo || !branch) return missingEnvError();

  const octokit = new Octokit({ auth: token });

  let branchInfo;
  try {
    branchInfo = await octokit.repos.getBranch({ owner, repo, branch });
  } catch (err) {
    return {
      content: [
        {
          type: "text",
          text: describeError(
            err,
            `No se encontró el repo o la rama: https://github.com/${owner}/${repo} branch: ${branch}`,
          ),
        },
      ],
      isError: true,
    };
  }

  try {
    const treeSha = branchInfo.data.commit.commit.tree.sha;
    const response = await octokit.request(
      "GET /repos/{owner}/{repo}/git/trees/{tree_sha}",
      {
        owner,
        repo,
        tree_sha: treeSha,
        headers: { "X-GitHub-Api-Version": "2022-11-28" },
        recursive: recursive ? "1" : undefined,
      },
    );

    if (!response.data || !Array.isArray(response.data.tree)) {
      return {
        content: [
          {
            type: "text",
            text: "No se encontraron archivos en src/ o la respuesta no es válida.",
          },
        ],
        isError: true,
      };
    }

    const docPaths = response.data.tree
      .filter((item) => item.path?.startsWith(DOC_PREFIX))
      .map((item) => item.path!.replace(DOC_PREFIX, ""));

    const tree = buildTree(docPaths);
    let output = "documentation/ 📁\n";
    output += renderTree(tree, "", true);
    output = output.replace(/\n$/, "");

    return { content: [{ type: "text", text: output }] };
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: describeError(error, "Error al listar la documentación de GitHub:"),
        },
      ],
      isError: true,
    };
  }
}

export async function getDocByName(name: string): Promise<ToolResult> {
  const { token, owner, repo, branch } = getEnv();
  if (!token || !owner || !repo || !branch) return missingEnvError();

  const octokit = new Octokit({ auth: token });

  let branchInfo;
  try {
    branchInfo = await octokit.repos.getBranch({ owner, repo, branch });
  } catch (err) {
    return {
      content: [
        {
          type: "text",
          text: describeError(
            err,
            `No se encontró el repo o la rama: https://github.com/${owner}/${repo} branch: ${branch}`,
          ),
        },
      ],
      isError: true,
    };
  }

  try {
    const treeSha = branchInfo.data.commit.commit.tree.sha;
    const response = await octokit.request(
      "GET /repos/{owner}/{repo}/git/trees/{tree_sha}",
      {
        owner,
        repo,
        tree_sha: treeSha,
        headers: { "X-GitHub-Api-Version": "2022-11-28" },
        recursive: "1",
      },
    );

    if (!response.data || !Array.isArray(response.data.tree)) {
      return {
        content: [
          {
            type: "text",
            text: "No se encontraron archivos en src/documentation/ o la respuesta no es válida.",
          },
        ],
        isError: true,
      };
    }

    const mdFiles = response.data.tree.filter(
      (item) => item.path?.startsWith(DOC_PREFIX) && item.path.endsWith(".md"),
    );

    const lowerName = name.toLowerCase();
    const matches = mdFiles.filter((item) => {
      const relPath = item.path!.replace(DOC_PREFIX, "");
      const parts = relPath.split("/");
      const fileName = parts[parts.length - 1].replace(".md", "").toLowerCase();
      const folderName = parts.length > 1 ? parts[0].toLowerCase() : "";
      return fileName.includes(lowerName) || folderName.includes(lowerName);
    });

    if (matches.length === 0) {
      return {
        content: [{ type: "text", text: `No se encontró documentación para '${name}'.` }],
        isError: true,
      };
    }

    if (matches.length === 1) {
      const file = matches[0];
      const relPath = file.path!.replace(DOC_PREFIX, "");
      const fileResp = await octokit.request(
        "GET /repos/{owner}/{repo}/contents/{path}",
        {
          owner,
          repo,
          path: file.path!,
          ref: branch,
        },
      );

      let content = "";
      const data = fileResp.data as { content?: string };
      if (data && typeof data.content === "string") {
        content = Buffer.from(data.content, "base64").toString("utf-8");
      }

      return { content: [{ type: "text", text: `# ${relPath}\n\n${content}` }] };
    }

    const list = matches
      .map((item) => `- ${item.path!.replace(DOC_PREFIX, "")}`)
      .join("\n");

    return {
      content: [
        {
          type: "text",
          text: `Se encontraron varias coincidencias para '${name}':\n${list}`,
        },
      ],
    };
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: describeError(error, "Error al buscar la documentación:"),
        },
      ],
      isError: true,
    };
  }
}
