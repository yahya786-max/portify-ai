import axios from "axios";
import { useMemo } from "react";
import { useAuth } from "@clerk/react";

// Empty means "same origin" (never the literal string "undefined").
export const BACKEND = (process.env.REACT_APP_BACKEND_URL || "").replace(/\/+$/, "");
export const API = `${BACKEND}/api`;
export const publicApi = axios.create({ baseURL: API });
export const fileUrl = (id) => (id ? `${API}/files/${id}` : "");
export const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
export const fmtDate = (s) => (s ? new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");

export function errMsg(e, fallback = "Something went wrong") {
  const d = e?.response?.data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map((x) => `${(x.loc || []).slice(-1)[0] || ""} ${x.msg}`.trim()).join(", ");
  return e?.message || fallback;
}

export function useApi() {
  const { getToken } = useAuth();
  return useMemo(() => {
    const inst = axios.create({ baseURL: API });
    inst.interceptors.request.use(async (cfg) => {
      const t = await getToken();
      if (t) cfg.headers.Authorization = `Bearer ${t}`;
      return cfg;
    });
    return inst;
  }, [getToken]);
}

export async function blobUrl(api, path) {
  const res = await api.get(path, { responseType: "blob" });
  return URL.createObjectURL(res.data);
}
