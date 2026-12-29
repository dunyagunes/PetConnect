import type { Role } from "@/lib/supabase/database";

export const roles = {
  owner: { label: "Hayvan sahibi", path: "/panel/hayvan-sahibi" },
  veterinarian: { label: "Veteriner", path: "/panel/veteriner" },
  shelter: { label: "Hayvan barınağı", path: "/panel/barinak" },
  admin: { label: "Yönetici", path: "/panel/yonetici" },
} as const satisfies Record<Role, { label: string; path: string }>;
