import type { Database as Schema, Tables } from "./database.types";
export type { Tables, TablesUpdate } from "./database.types";
export type Role = Schema["public"]["Enums"]["app_role"];
export type Profile = Tables<"profiles">;

// BEFORE INSERT tetikleyicisi doğrulanmış e-postayı ve adı yazar.
// İstemci bu sütunları gönderemez. Üretilen şema tipini değiştirmeden izinleri daralt.
type Requests = Schema["public"]["Tables"]["role_requests"];
// Zaman aralığını veritabanı saat kaydından türetir.
type Appointments = Schema["public"]["Tables"]["appointments"];
type ClientTables = Omit<
  Schema["public"]["Tables"],
  "role_requests" | "appointments"
> & {
  appointments: Omit<Appointments, "Insert" | "Update"> & {
    Insert: Pick<
      Appointments["Insert"],
      "slot_id" | "pet_id" | "reason" | "share_health"
    >;
    Update: Pick<Appointments["Update"], "status" | "share_health">;
  };
  role_requests: Omit<Requests, "Insert" | "Update"> & {
    Insert: Pick<
      Requests["Insert"],
      "requested_role" | "institution" | "reference_code"
    >;
    Update: Pick<Requests["Update"], "status">;
  };
};
export type Database = {
  public: Omit<Schema["public"], "Tables"> & { Tables: ClientTables };
};
export type TablesInsert<T extends keyof ClientTables> =
  ClientTables[T]["Insert"];
