// #popclip
// name: Publora
// identifier: com.publora.popclip
// description: Save the selected text as a draft post in Publora, ready to schedule to LinkedIn, X, Threads, Bluesky and more.
// keywords: social media post schedule linkedin twitter threads bluesky mastodon telegram draft
// icon: icon.svg
// popclip version: 4508
// entitlements: [network]
// module: true
// language: javascript

const axios = require("axios");

const API = "https://api.publora.com/api/v1";

// Names people type for a network, mapped to the prefix Publora uses in platformId.
const ALIASES = { x: "twitter", tweet: "twitter" };

function wantedNetworks(value) {
  return String(value || "")
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((name) => ALIASES[name] || name);
}

function explain(error) {
  if (error.response) {
    const status = error.response.status;
    if (status === 401 || status === 403) {
      return "Settings error: Publora did not accept the API key";
    }
    const data = error.response.data || {};
    return `Publora error (${status}): ${data.error || data.message || "request failed"}`;
  }
  if (error.request) {
    return "Could not reach Publora. Check your internet connection.";
  }
  return error.message || String(error);
}

async function saveDraft(input, options) {
  const apiKey = String(options.apikey || "").trim();
  if (!apiKey) {
    throw new Error("Settings error: add your Publora API key");
  }
  const content = input.text.trim();
  if (!content) {
    throw new Error("Nothing selected");
  }
  const headers = { "x-publora-key": apiKey, "x-publora-client": "popclip" };

  let platforms;
  try {
    const response = await axios.get(`${API}/platform-connections`, { headers, timeout: 15000 });
    const wanted = wantedNetworks(options.networks);
    platforms = (response.data.connections || [])
      .map((connection) => connection.platformId)
      .filter((id) => wanted.length === 0 || wanted.includes(id.split("-")[0]));
  } catch (error) {
    throw new Error(explain(error));
  }
  if (platforms.length === 0) {
    throw new Error(
      "Settings error: no connected Publora account matches the Networks setting",
    );
  }

  try {
    // No scheduledTime and no publishNow: Publora keeps the post as a draft.
    await axios.post(`${API}/create-post`, { content, platforms }, { headers, timeout: 15000 });
  } catch (error) {
    throw new Error(explain(error));
  }

  if (options.opendashboard) {
    popclip.openUrl("https://app.publora.com/dashboard");
  }
  popclip.showSuccess();
}

module.exports = {
  app: { name: "Publora", link: "https://publora.com" },
  options: [
    {
      identifier: "apikey",
      type: "secret",
      label: "API key",
      description: "Create one at app.publora.com/dashboard/api. It starts with sk_.",
    },
    {
      identifier: "networks",
      type: "string",
      label: "Networks",
      description:
        "Leave empty to add the draft to every connected account, or list networks, e.g. linkedin x threads.",
      defaultValue: "",
    },
    {
      identifier: "opendashboard",
      type: "boolean",
      label: "Open Publora after saving",
      defaultValue: false,
    },
  ],
  action: {
    title: "Save as Publora draft",
    code: saveDraft,
  },
};
