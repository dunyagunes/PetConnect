import { ToastCenter } from "@/components/feedback";
import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import Link from "next/link";
import "@fontsource-variable/manrope";
import "@fontsource-variable/lora";
import "@fontsource-variable/lora/wght-italic.css";
import "./globals.css";
import "./explore.css";
import "./adoption.css";
import "./lost.css";
import "./pets.css";
import "./vets.css";
import "./community.css";
import "./chat.css";
import "./care.css";
import "./product.css";
import { NoticeHub } from "@/features/notifications/live";
import { ChatHub } from "@/features/chat/live";
import { SiteHeader, Brand } from "@/components/site-header";
import { currentUser } from "@/lib/supabase/server";
import { configured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: {
    default: "PetConnect | Her pati bir hikâye, her dost bir bağ.",
    template: "%s | PetConnect",
  },
  description:
    "Yuva arayan dostları, kayıp ilanlarını, veteriner kliniklerini ve bakım rehberlerini PetConnect’te keşfet.",
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await currentUser();
  return (
    <html lang="tr" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
          disableTransitionOnChange
        >
          <a className="skip-link" href="#icerik">
            İçeriğe geç
          </a>
          <NoticeHub user={user?.id} key={user?.id}>
            <ChatHub user={user?.id} key={user?.id}>
              <SiteHeader member={!!user} auth={configured} />
              <main id="icerik" tabIndex={-1} className="min-h-[75vh]">
                {children}
              </main>
            </ChatHub>
          </NoticeHub>
          <ToastCenter />
          <footer className="site-footer">
            <div className="wrap grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-[1.7fr_1fr_1fr_1fr]">
              <div className="col-span-full lg:col-span-1">
                <Brand />
                <p className="mt-4 text-sm text-muted-foreground">
                  Her pati bir hikâye, her dost bir bağ.
                </p>
              </div>
              {[
                [
                  "Keşfet",
                  ["Sahiplen", "/ilanlar/sahiplen"],
                  ["Kayıp ve Bulunan", "/ilanlar/kayip"],
                  ["Veterinerler", "/veterinerler"],
                ],
                [
                  "PetConnect",
                  ["Hakkımızda", "/hakkimizda"],
                  ["Başarı Hikâyeleri", "/#hikayeler"],
                  ["Sık Sorulanlar", "/#sorular"],
                ],
                [
                  "Topluluk",
                  ["Gönderiler", "/topluluk"],
                  ["Gönüllülük", "/gonulluluk"],
                  ["Pati Rehberi", "/rehber"],
                  ...(configured
                    ? [
                        [
                          user ? "Panelim" : "Üye Ol",
                          user ? "/panel" : "/kayit",
                        ],
                      ]
                    : []),
                ],
              ].map(([title, ...links]) => (
                <div
                  key={String(title)}
                  className="flex items-start flex-col gap-3 text-sm"
                >
                  <strong className="mb-1 text-base">{title}</strong>
                  {links.map(([t, u]) => (
                    <Link
                      key={u}
                      href={u}
                      className="text-muted-foreground hover:text-primary"
                    >
                      {t}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
            <div className="wrap mt-10 py-6 border-t border-border text-xs font-semibold text-muted-foreground">
              © {new Date().getFullYear()} PetConnect. Tüm hakları saklıdır.
            </div>
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
