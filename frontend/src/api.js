const BASE_URL = "http://localhost:5000/api";

function buildHeaders(customHeaders = {}) {
  return {
    "Content-Type": "application/json",
    ...customHeaders
  };
}

async function parseResponse(response) {
  let data = null;
  try {
    data = await response.json();
  } catch (_error) {
    data = null;
  }

  if (!response.ok) {
    if (response.status === 401 || data?.code === "ACCOUNT_SUSPENDED") {
      window.dispatchEvent(new CustomEvent("auth:forced-logout", { detail: data || {} }));
    }
    const error = new Error(data?.message || "Request failed");
    error.response = { status: response.status, data };
    throw error;
  }
  return { data };
}

const api = {
  async get(path, options = {}) {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "GET",
      headers: buildHeaders(options.headers),
      credentials: "include"
    });
    return parseResponse(response);
  },

  async post(path, body = {}, options = {}) {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: buildHeaders(options.headers),
      credentials: "include",
      body: JSON.stringify(body)
    });
    return parseResponse(response);
  }
};

export default api;
