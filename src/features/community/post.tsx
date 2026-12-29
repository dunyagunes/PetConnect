import Link from "next/link";
import {
  MessageCircle,
  Heart,
  Bookmark,
  MessagesSquare,
  Flag,
  Ellipsis,
  LockKeyhole,
  Globe2,
  UsersRound,
  Play,
  ArrowUpRight,
  PenLine,
} from "lucide-react";
import { Mutation } from "@/features/pets/client";
import { Photo } from "@/features/explore/controls";
import { Button } from "@/components/ui/button";
import { Pager } from "@/features/adoption/pager";
import { serverClient } from "@/lib/supabase/server";
import {
  type Post,
  root,
  personLink,
  postLink,
  topics,
  audiences,
  video,
} from "./model";
import { savePost, deletePost, flag, reply, removeReply } from "./actions";
import { MediaInput, Toggle } from "./client";

export function when(d: string) {
  return new Date(d).toLocaleString("tr-TR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });
}
export function Avatar({ name, path }: { name: string; path?: string | null }) {
  return (
    <span className="sc-avatar" aria-hidden>
      {path ? (
        <Photo src={"/medya/avatars/" + path} alt="" />
      ) : (
        name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toLocaleUpperCase("tr")
      )}
    </span>
  );
}
export function Media({ path, caption }: { path: string; caption?: string }) {
  const src = "/medya/post-media/" + path;
  return video(path) ? (
    <video
      src={src}
      aria-label={caption?.slice(0, 100) || "Gönderi videosu"}
      controls
      playsInline
      preload="none"
      className="sc-movie"
    />
  ) : (
    <div className="sc-photo">
      <Photo src={src} alt={caption?.slice(0, 100) || "Gönderi fotoğrafı"} />
    </div>
  );
}
function FlagForm({ id, comment = false }: { id: string; comment?: boolean }) {
  return (
    <details className="sc-flag">
      <summary>
        <Flag size={15} />
        Şikâyet et
      </summary>
      <Mutation action={flag} label="Şikâyeti gönder">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="type" value={comment ? "comment" : "post"} />
        <label>
          Neden bildiriyorsun?
          <textarea name="reason" minLength={5} maxLength={2000} required />
        </label>
      </Mutation>
    </details>
  );
}
function Options({
  id,
  author,
  user,
  comment = false,
}: {
  id: string;
  author: string;
  user: string;
  comment?: boolean;
}) {
  return (
    <details className="sc-options">
      <summary
        aria-label={comment ? "Yorum seçenekleri" : "Gönderi seçenekleri"}
      >
        <Ellipsis size={21} />
      </summary>
      <div className="sc-menu">
        {author === user ? (
          <>
            {!comment && (
              <Link href={root + "/duzenle/" + id}>
                <PenLine size={15} />
                Düzenle
              </Link>
            )}
            <details>
              <summary className="sc-danger">
                {comment ? "Yorumu sil" : "Gönderiyi sil"}
              </summary>
              <Mutation
                action={comment ? removeReply : deletePost}
                style="compact"
                label="Kalıcı olarak sil"
              >
                <input type="hidden" name="id" value={id} />
              </Mutation>
            </details>
          </>
        ) : (
          <>
            <FlagForm id={id} comment={comment} />
            <Toggle type="block" id={author} on={false} />
          </>
        )}
      </div>
    </details>
  );
}
export function PostCard({
  p,
  user,
  detail = false,
}: {
  p: Post;
  user?: string;
  detail?: boolean;
}) {
  const Icon =
    p.visibility === "public"
      ? Globe2
      : p.visibility === "private"
        ? LockKeyhole
        : UsersRound;
  const person = user ? personLink(p.author_id) : "/giris";
  const link = postLink(p.id);
  return (
    <article className={"sc-card sc-post" + (detail ? " detail" : "")}>
      <div className="sc-row sc-author">
        <Link href={person} className="sc-person">
          <Avatar name={p.display_name} path={p.portrait} />
          <span>
            <b>{p.display_name}</b>
            <small>
              <Icon
                size={12}
                aria-label={audiences[p.visibility as keyof typeof audiences]}
              />
              {when(p.created_at)}
              {p.edited_at ? " · Düzenlendi" : ""}
            </small>
          </span>
        </Link>
        {user && p.author_id !== user && (
          <Toggle type="follow" id={p.author_id} on={p.following} />
        )}
        {user && <Options id={p.id} author={p.author_id} user={user} />}
      </div>
      {p.media_path &&
        (video(p.media_path) || detail ? (
          <Media path={p.media_path} caption={p.body} />
        ) : (
          <Link href={link} title="Gönderiyi aç">
            <Media path={p.media_path} caption={p.body} />
          </Link>
        ))}
      <div className="sc-copy">
        <div className="sc-tags">
          {p.question && (
            <Link href={root + "/sorular"}>
              <MessagesSquare size={15} />
              Soru &amp; cevap
            </Link>
          )}
          <Link href={root + "/kesfet?konu=" + encodeURIComponent(p.topic)}>
            {p.topic}
          </Link>
        </div>
        {!p.body ? null : detail ? (
          <p className="sc-body">{p.body}</p>
        ) : (
          <Link href={link} className="sc-body line-clamp-5">
            {p.body}
          </Link>
        )}
        <div className="sc-row sc-reactions">
          {user ? (
            <Toggle type="like" id={p.id} on={p.liked} count={p.hearts} />
          ) : (
            <Link
              aria-label={p.hearts + " beğeni, beğenmek için giriş yap"}
              href="/giris"
            >
              <Heart size={23} />
              {p.hearts}
            </Link>
          )}
          <Link
            href={link + "#yorumlar"}
            aria-label={p.replies + (p.question ? " yanıt" : " yorum")}
          >
            <MessageCircle size={22} />
            {p.replies}
          </Link>
          {!detail && (
            <Link href={link + "#yorumlar"} className="sc-reply-link">
              {p.question ? "Yanıtla" : "Yorum yap"}
            </Link>
          )}
          {user ? (
            <Toggle type="save" id={p.id} on={p.saved} />
          ) : (
            <Link
              className="ml-auto"
              aria-label="Kaydetmek için giriş yap"
              href="/giris"
            >
              <Bookmark size={22} />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
export function Tiles({ items }: { items: Post[] }) {
  return (
    <div className="sc-tiles">
      {items.map((p) => (
        <Link className="sc-tile" key={p.id} href={postLink(p.id)}>
          {p.media_path ? (
            video(p.media_path) ? (
              <>
                <video
                  muted
                  preload="metadata"
                  src={"/medya/post-media/" + p.media_path + "#t=0.1"}
                />
                <Play className="sc-play" fill="currentColor" />
              </>
            ) : (
              <Photo
                src={"/medya/post-media/" + p.media_path}
                alt={p.body.slice(0, 80) || "Gönderi fotoğrafı"}
              />
            )
          ) : (
            <div className="sc-note">
              <MessagesSquare />
              <b className="line-clamp-4">{p.body}</b>
            </div>
          )}
          <span>
            <Heart size={15} />
            {p.hearts}
            <MessageCircle size={15} />
            {p.replies}
            <ArrowUpRight size={16} className="ml-auto" />
          </span>
        </Link>
      ))}
    </div>
  );
}
export async function Replies({
  post,
  user,
  page,
}: {
  post: Post;
  user?: string;
  page: number;
}) {
  const question = post.question;
  const path = postLink(post.id);
  if (!user)
    return (
      <section id="yorumlar" className="sc-card sc-box">
        <Link className="more-link" href="/giris">
          Yorumları görmek ve katılmak için giriş yap <ArrowUpRight size={16} />
        </Link>
      </section>
    );
  const db = await serverClient();
  const { data, count, error } = await db
    .rpc("social_replies", { target: post.id }, { count: "exact" })
    .range((page - 1) * 12, page * 12 - 1);
  if (error && error.code !== "PGRST103") throw Error("Yorumlar alınamadı.");
  return (
    <section id="yorumlar" className="sc-card sc-box">
      <h2>
        {question ? "Yanıtlar" : "Yorumlar"} ({count ?? 0})
      </h2>
      <Mutation action={reply} label={question ? "Yanıtla" : "Yorum gönder"}>
        <input type="hidden" name="post_id" value={post.id} />
        <textarea
          name="body"
          aria-label={question ? "Yanıt" : "Yorum"}
          placeholder={question ? "Deneyimini paylaş…" : "Yorumunu yaz…"}
          maxLength={2000}
          required
        />
      </Mutation>
      {data?.map((c) => (
        <div key={c.id} className="sc-response">
          <div className="sc-row">
            <Link href={personLink(c.author_id)} className="sc-person">
              <Avatar name={c.display_name} path={c.portrait} />
              <span>
                <b>{c.display_name}</b>
                <small>{when(c.created_at)}</small>
              </span>
            </Link>
            <Options id={c.id} author={c.author_id} user={user} comment />
          </div>
          <p className="sc-body">{c.body}</p>
        </div>
      ))}
      <Pager page={page} size={12} path={path} count={count} />
    </section>
  );
}
export function Editor({ post, question }: { post?: Post; question: boolean }) {
  return (
    <section className="sc-card sc-box">
      <h2>
        {post
          ? "Gönderiyi düzenle"
          : question
            ? "Bakım sorusu sor"
            : "Yeni gönderi"}
      </h2>
      <Mutation
        action={savePost}
        label={post ? "Değişiklikleri kaydet" : "Paylaş"}
        reset={false}
      >
        {post && <input type="hidden" name="id" value={post.id} />}
        <label>
          Metin
          <textarea
            name="body"
            placeholder="Bugün patili dostunla neler yaşadın?"
            maxLength={5000}
            defaultValue={post?.body}
          />
        </label>
        {post?.media_path && (
          <>
            <Media path={post.media_path} />
            <label>
              <input type="checkbox" name="remove" />
              Mevcut medyayı kaldır
            </label>
          </>
        )}
        <MediaInput />
        <div className="form-pair">
          <label>
            Konu
            <select
              name="topic"
              defaultValue={post?.topic ?? (question ? "Bakım" : "Günlük")}
            >
              {topics.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Kimler görebilir?
            <select
              name="visibility"
              defaultValue={post?.visibility ?? "members"}
            >
              {Object.entries(audiences).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="sc-hint">
          Herkese açık gönderilerde adın, paylaşımın ve medyan oturum açmadan da
          görülebilir. Yorum metinlerini yalnız üyeler görür.
        </p>
        <label>
          <input
            type="checkbox"
            value="yes"
            name="question"
            defaultChecked={post?.question ?? question}
          />
          Soru-cevap alanında paylaş
        </label>
      </Mutation>
    </section>
  );
}
export function EmptyFeed({ user }: { user?: string }) {
  return (
    <div className="sc-card sc-empty">
      <MessagesSquare size={32} />
      <h2>Burada henüz gönderi yok</h2>
      <p>
        Diğer paylaşımlara göz atabilir veya ilk paylaşımı sen yapabilirsin.
      </p>
      <Button asChild>
        <Link href={user ? root + "/yeni" : "/giris"}>
          {user ? "Gönderi oluştur" : "Giriş yap"}
        </Link>
      </Button>
    </div>
  );
}
