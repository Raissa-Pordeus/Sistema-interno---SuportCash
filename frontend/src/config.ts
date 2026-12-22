const configuredApiUrl = (import.meta as ImportMeta & { env: { VITE_API_URL?: string } }).env.VITE_API_URL;
export const API_URL = (configuredApiUrl || "http://localhost:8000").replace(/\/$/, "");
