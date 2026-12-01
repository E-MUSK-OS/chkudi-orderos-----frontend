import { API_BASE_URL } from "@/lib/config";
import { ensureCsrfToken } from "@/utils/auth";
import {
  OperatorLoginPayload,
  OperatorLoginResponse,
  OperatorMeResponse,
  OperatorResponse,
} from "../types/operatorAuth";

// const BASE_URL = "https://chkudi-orderos-backend.vercel.app/api/v1/operator-auth";
// const BASE_URL = "http://localhost:5000/api/v1/operator-auth";
const BASE_URL = `${API_BASE_URL}/operator-auth`;

const getHeaders = (customToken?: string): HeadersInit => {
  const token =
    customToken ||
    (typeof window !== "undefined" ? localStorage.getItem("operatorAccessToken") : null);

  return {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
    Authorization: `Bearer ${token}`,
  };
};

export const login = async (
  payload: OperatorLoginPayload,
): Promise<OperatorLoginResponse> => {
  const adminToken =
    typeof window !== "undefined" ? localStorage.getItem("accessToken") : null;
  const csrfToken = await ensureCsrfToken();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "true",
  };
  if (adminToken) {
    headers.Authorization = `Bearer ${adminToken}`;
  }
  if (csrfToken) {
    headers["X-CSRF-Token"] = csrfToken;
  }

  const response = await fetch(`${BASE_URL}/login`, {
    method: "POST",
    credentials: "include",
    headers,
    body: JSON.stringify(payload),
  });

  const data: OperatorLoginResponse = await response.json();

  if (!response.ok) {
    throw new Error(data.message);
  }

  return data;
};

export const getMe = async (): Promise<OperatorMeResponse> => {
  const response = await fetch(`${BASE_URL}/me`, {
    method: "GET",
    headers: getHeaders(),
  });

  const data: OperatorMeResponse = await response.json();

  if (!response.ok) {
    throw new Error("Failed to fetch operator.");
  }

  return data;
};

// export const heartbeat = async (): Promise<OperatorResponse> => {
//   const response = await fetch(`${BASE_URL}/heartbeat`, {
//     method: "POST",
//     headers: getHeaders(),
//   });

//   const data: OperatorResponse = await response.json();

//   if (!response.ok) {
//     throw new Error(data.message);
//   }

//   return data;
// };

export const heartbeat = async (): Promise<OperatorResponse> => {
  const response = await fetch(`${BASE_URL}/heartbeat`, {
    method: "POST",
    headers: getHeaders(),
  });

  const data: OperatorResponse = await response.json();

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("SESSION_EXPIRED");
    }

    throw new Error(data.message);
  }

  return data;
};

export const logout = async (customToken?: string): Promise<OperatorResponse> => {
  const response = await fetch(`${BASE_URL}/logout`, {
    method: "POST",
    headers: getHeaders(customToken),
  });

  const data: OperatorResponse = await response.json();

  if (!response.ok) {
    throw new Error(data.message);
  }

  return data;
};
