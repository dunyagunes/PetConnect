import { Pencil, Plus, Trash2 } from "lucide-react";
import { Mutation } from "@/features/pets/client";
import { today, displayDay } from "@/features/pets/model";
import { Pager } from "@/features/adoption/pager";
import { requireAccount } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/database";
import { saveExpense, deleteExpense } from "./actions";
import { categories, monthStart, money, report, label } from "./model";
import { Charts } from "./charts";
function Editor({
  pet,
  row,
  day,
}: {
  pet: string;
  day: string;
  row?: Tables<"expenses">;
}) {
  return (
    <details className={"pc-disclosure " + (row ? "pc-inline" : "pc-add")}>
      <summary>
        {row ? (
          <>
            <Pencil />
            Düzenle
          </>
        ) : (
          <>
            <Plus />
            Harcama ekle
          </>
        )}
      </summary>
      <Mutation
        action={saveExpense}
        label={row ? "Değişiklikleri kaydet" : "Harcamayı kaydet"}
        reset={!row}
      >
        <input type="hidden" name="pet" value={pet} />
        {row && <input type="hidden" name="id" value={row.id} />}
        <div className="form-pair">
          <label>
            Tutar (₺)
            <input
              name="amount_kurus"
              required
              inputMode="decimal"
              maxLength={13}
              placeholder="Örn. 145,90"
              defaultValue={
                row ? (row.amount_kurus / 100).toFixed(2).replace(".", ",") : ""
              }
            />
          </label>
          <label>
            Kategori
            <select name="category" defaultValue={row?.category ?? "food"}>
              {Object.entries(categories).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Harcama tarihi
          <input
            type="date"
            required
            name="spent_on"
            max={today()}
            defaultValue={row?.spent_on ?? (day > today() ? today() : day)}
          />
        </label>
        <label>
          Not (isteğe bağlı)
          <input name="note" maxLength={500} defaultValue={row?.note ?? ""} />
        </label>
      </Mutation>
    </details>
  );
}
export async function Expenses({
  pet,
  day,
  page,
}: {
  pet: string;
  day: string;
  page: number;
}) {
  const { db } = await requireAccount();
  const month = monthStart(day);
  const [stats, items] = await Promise.all([
    db.rpc("expense_summary", { p_pet: pet, p_month: month }),
    db
      .from("expenses")
      .select("*", { count: "exact" })
      .eq("pet_id", pet)
      .gte("spent_on", month)
      .lt("spent_on", monthStart(day, 1))
      .order("spent_on", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range((page - 1) * 10, page * 10 - 1),
  ]);
  if (stats.error || (items.error && items.error.code !== "PGRST103"))
    throw Error("Harcamalar okunamadı.");
  return (
    <>
      <Charts data={report(month, stats.data)} />
      <section className="pc-box mt-5">
        <h2>Harcama kayıtları</h2>
        <Editor key={month} pet={pet} day={day} />
        {!items.data?.length && (
          <p className="pc-hint">Bu sayfada harcama yok.</p>
        )}
        {items.data?.map((row) => (
          <article key={row.id} className="pc-row">
            <div className="pc-heading">
              <h3>{label(categories, row.category)}</h3>
              <b>{money(row.amount_kurus)}</b>
            </div>
            <p>
              {displayDay(row.spent_on)} {row.note && " · " + row.note}
            </p>
            <div className="pc-controls">
              <Editor pet={pet} day={day} row={row} />
              <details className="pc-disclosure pc-inline pc-remove">
                <summary>
                  <Trash2 />
                  Sil
                </summary>
                <Mutation
                  action={deleteExpense}
                  label="Harcamayı sil"
                  style="danger"
                >
                  <input type="hidden" name="pet" value={pet} />
                  <input type="hidden" name="id" value={row.id} />
                  <label>
                    <input
                      type="checkbox"
                      name="confirm"
                      value="yes"
                      required
                    />{" "}
                    Bu harcama kaydını silmek istiyorum.
                  </label>
                </Mutation>
              </details>
            </div>
          </article>
        ))}
        <Pager
          path="/bakim"
          params={{ pet, gun: day, sekme: "harcamalar" }}
          page={page}
          count={items.count}
        />
      </section>
    </>
  );
}
