import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useApi, errMsg } from "./api";

const MeCtx = createContext(null);

export function MeProvider({ children }) {
  const api = useApi();
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get("/me");
      setMe(data);
      setError("");
    } catch (e) {
      setError(errMsg(e));
    }
  }, [api]);
  useEffect(() => { refresh(); }, [refresh]);
  return <MeCtx.Provider value={{ me, refresh, error }}>{children}</MeCtx.Provider>;
}

export const useMe = () => useContext(MeCtx);
