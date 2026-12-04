"use client";

import { useEffect, useState } from "react";
import { api, message } from "@/lib/api";

type Result<T> = { key: string; data?: T; error?: string };

export function useResource<T>(path: string) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result<T>>();
  const key = `${version}:${path}`;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const data = await api<T>(path, { signal: controller.signal });
        if (!controller.signal.aborted) setResult({ key, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ key, error: message(error) });
      }
    }
    void load();
    return () => controller.abort();
  }, [key, path]);

  return {
    ...(result?.key === key ? result : {}),
    setData: (data: T) => setResult({ key, data }),
    retry: () => setVersion(value => value + 1),
  };
}
