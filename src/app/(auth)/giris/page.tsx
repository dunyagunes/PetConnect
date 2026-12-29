import { AuthPage } from "@/features/account/auth-page";
export const metadata = { title: "Giriş Yap" };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ hesap?: string; sifre?: string }>;
}) {
  const query = await searchParams;
  return (
    <AuthPage
      mode="login"
      message={
        query.hesap === "askida"
          ? "Hesabın askıya alındı. Erişim için yöneticiyle iletişime geç."
          : query.sifre === "yenilendi"
            ? "Şifren yenilendi. Yeni şifrenle giriş yapabilirsin."
            : undefined
      }
    />
  );
}
