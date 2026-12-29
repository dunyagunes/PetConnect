import { AuthPage } from "@/features/account/auth-page";

export const metadata = { title: "E-posta Doğrulama" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ onay?: string }>;
}) {
  const { onay } = await searchParams;
  return (
    <AuthPage
      mode="verify"
      message={
        onay === "gecersiz"
          ? "Onay bağlantısı geçersiz veya süresi dolmuş. Yeni bir doğrulama kodu iste."
          : undefined
      }
    />
  );
}
