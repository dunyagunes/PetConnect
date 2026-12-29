import Link from "next/link";
import { destination } from "@/features/notifications/model";
import { NoticeLink } from "@/features/notifications/controls";
import { notFound } from "next/navigation";
import { Bell, Settings2 } from "lucide-react";
import { requireAccount, serverClient } from "@/lib/supabase/server";
import { Pager } from "@/features/adoption/pager";
import { Mutation } from "@/features/pets/client";
import { openRoom } from "@/features/chat/actions";
import { Toggle } from "./client";
import { Avatar, Media, when } from "./post";
import { readSocial, editBio } from "./actions";
import { root, postLink } from "./model";
export async function Profile({ id, count }: { id: string; count: number }) {
  const { user, db, profile } = await requireAccount();
  const { data: p, error } = await db
    .rpc("social_profile", { target: id })
    .maybeSingle();
  if (error) throw Error("Üye bilgileri alınamadı.");
  if (!p) notFound();
  return (
    <section className="sc-card sc-box sc-profile">
      <div className="sc-row">
        <Avatar name={p.display_name} path={p.portrait} />
        <div className="grow">
          <h2>{p.display_name}</h2>
          <p className="sc-count">
            <span>
              <b>{count}</b> gönderi
            </span>
            <span>
              <b>{p.followers}</b> takipçi
            </span>
            <span>
              <b>{p.following}</b> takip
            </span>
          </p>
        </div>
      </div>
      {p.bio && <p className="sc-body mt-4">{p.bio}</p>}
      {id === user.id ? (
        <details className="mt-5">
          <summary className="more-link">
            <Settings2 size={16} />
            Profili düzenle
          </summary>
          <Mutation action={editBio} label="Profili kaydet" reset={false}>
            <label>
              Hakkımda
              <textarea name="bio" maxLength={240} defaultValue={p.bio ?? ""} />
            </label>
            <label>
              <input
                type="checkbox"
                name="share"
                value="yes"
                defaultChecked={profile.share_avatar}
              />
              Profil fotoğrafımı topluluk üyelerine göster
            </label>
            <Link className="more-link" href="/hesap">
              Ad ve fotoğraf ayarları
            </Link>
          </Mutation>
        </details>
      ) : (
        <div className="sc-row mt-4">
          <Mutation action={openRoom} label="Mesaj gönder" style="compact">
            <input type="hidden" name="peer" value={id} />
          </Mutation>
          <Toggle id={id} type="follow" on={p.followed} />
          <Toggle id={id} type="block" on={false} />
        </div>
      )}
    </section>
  );
}
export async function Inbox({
  blocks,
  page,
}: {
  blocks: boolean;
  page: number;
}) {
  const { db, user } = await requireAccount();
  const range = [(page - 1) * 15, page * 15 - 1] as const;
  if (blocks) {
    const rows = await db
      .rpc("blocked_people", {}, { count: "exact" })
      .range(...range);
    if (rows.error && rows.error.code !== "PGRST103")
      throw Error("Engeller okunamadı.");
    return (
      <section className="sc-card sc-box">
        <p className="sc-hint">
          Engel, karşılıklı takibi ve yeni mesajları durdurur. Eski mesajlar
          korunur. Herkese açık gönderiler oturum açmadan da görülebilir.
        </p>
        {rows.data?.map((r) => (
          <div key={r.id} className="sc-line sc-row">
            <b>{r.display_name}</b>
            <Toggle type="block" id={r.id} on />
          </div>
        ))}
        {!rows.data?.length && (
          <p className="sc-line">Engellediğin kimse yok.</p>
        )}
        <Pager
          path={root + "/engeller"}
          page={page}
          size={15}
          count={rows.count}
        />
      </section>
    );
  }
  const rows = await db
    .from("notifications")
    .select("*", {
      count: "exact",
    })
    .eq("recipient_id", user.id)
    .eq("kind", "social")
    .order("created_at", { ascending: false })
    .order("id")
    .range(...range);
  if (rows.error && rows.error.code !== "PGRST103")
    throw Error("Bildirimler okunamadı.");
  return (
    <section className="sc-card sc-box">
      {rows.data?.some((r) => !r.read_at) && (
        <Mutation
          action={readSocial}
          label="Tümünü okundu olarak işaretle"
          style="compact"
        >
          {null}
        </Mutation>
      )}
      {rows.data?.map((r) => (
        <NoticeLink
          id={r.id}
          read={!!r.read_at}
          key={r.id}
          className={"sc-line sc-row " + (!r.read_at ? "sc-unread" : "")}
          href={destination(r)}
        >
          <Bell size={18} />
          <span className="grow">
            {r.body}
            <small>{when(r.created_at)}</small>
          </span>
        </NoticeLink>
      ))}
      <Link href="/bildirimler" className="more-link">
        Tüm bildirimler ve tercihler
      </Link>
      {!rows.data?.length && <p>Henüz topluluk bildirimin yok.</p>}
      <Pager
        path={root + "/bildirimler"}
        page={page}
        size={15}
        count={rows.count}
      />
    </section>
  );
}
export async function Popular() {
  const db = await serverClient();
  const { data } = await db.rpc("social_feed", { p_mode: "popular" }).limit(3);
  if (!data?.length) return null;
  return (
    <section className="sc-trending">
      <h2>Popüler gönderiler</h2>
      {data.map((p) => (
        <Link className="sc-trend" key={p.id} href={postLink(p.id)}>
          <span>
            <b className="line-clamp-2">{p.body || p.topic + " paylaşımı"}</b>
            <small>
              {p.display_name} · {p.hearts} beğeni
            </small>
          </span>
          {p.media_path && !/\.(mp4|webm)$/.test(p.media_path) && (
            <div className="sc-thumb">
              <Media path={p.media_path} />
            </div>
          )}
        </Link>
      ))}
    </section>
  );
}
