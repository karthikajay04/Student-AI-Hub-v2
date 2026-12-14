import { useCallback, useEffect, useState } from "react";
import { apiClient } from "../api";

export function useToolHistory(toolType) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchHistory = useCallback(
    async (search = "", overrideType = toolType) => {
      setLoading(true);
      try {
        const res = await apiClient.get("/api/history", {
          params: {
            toolType: overrideType || "all",
            search: search || undefined,
            limit: 40,
          },
        });
        setItems(res.data.items || []);
      } catch (err) {
        console.error("Failed to fetch history:", err);
      } finally {
        setLoading(false);
      }
    },
    [toolType]
  );

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const saveEntry = useCallback(
    async ({ title, input, output, provider = "", type = toolType }) => {
      try {
        const res = await apiClient.post("/api/history", {
          toolType: type,
          title,
          input,
          output,
          provider,
        });
        if (res.data?.item) {
          setItems((prev) => [res.data.item, ...prev.slice(0, 39)]);
        }
      } catch (err) {
        console.error("Failed to save history:", err);
      }
    },
    [toolType]
  );

  const deleteEntry = useCallback(async (id) => {
    try {
      await apiClient.delete(`/api/history/${id}`);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      console.error("Failed to delete history item:", err);
    }
  }, []);

  const clearAll = useCallback(async () => {
    try {
      await apiClient.delete("/api/history", {
        params: { toolType: toolType || "all" },
      });
      setItems([]);
    } catch (err) {
      console.error("Failed to clear history:", err);
    }
  }, [toolType]);

  return { items, loading, fetchHistory, saveEntry, deleteEntry, clearAll };
}
