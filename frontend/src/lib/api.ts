type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: HeadersInit;
};


export type AuthUser = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string;
  role: string;
};

export function saveAuthUser(user: AuthUser) {
  if (typeof window !== "undefined") {
    sessionStorage.setItem("makutano_auth_user", JSON.stringify(user));
    window.dispatchEvent(new Event("auth-change"));
  }
}


// functions getAuthUser
export function getAuthUser(): AuthUser | null {
  if (typeof window === "undefined") return null;

  const storedUser = sessionStorage.getItem("makutano_auth_user");

  if (!storedUser) return null;

  try {
    return JSON.parse(storedUser) as AuthUser;
  } catch {
    return null;
  }
}

export function clearAuth() {
  if (typeof window === "undefined") return;

  sessionStorage.removeItem("makutano_access_token");
  sessionStorage.removeItem("makutano_auth_user");
  window.dispatchEvent(new Event("auth-change"));
}


export function saveAccessToken(token: string) {
  if (typeof window !== "undefined") {
    sessionStorage.setItem("makutano_access_token", token);
  }
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;

  return sessionStorage.getItem("makutano_access_token");
}

export function clearAccessToken() {
  if (typeof window !== "undefined") {
    sessionStorage.removeItem("makutano_access_token");
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = "GET", body, headers } = options;

  const requestHeaders = new Headers(headers);
  const token = getAccessToken();

  if (token && !requestHeaders.has("Authorization")) {
    requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  if (body !== undefined && !(body instanceof FormData)) {
    requestHeaders.set("Content-Type", "application/json");
  }

  const response = await fetch(
    `${process.env.NEXT_PUBLIC_API_URL}${endpoint}`,
    {
      method,
      headers: requestHeaders,
      credentials: "include",
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
    }
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.message || `Request failed with status ${response.status}`
    );
  }

  return data as T;
}