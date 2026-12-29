import Link from "next/link";
export default function NotFound() {
  return (
    <div className="wrap py-24 text-center">
      <h1 className="mb-8">Sayfa bulunamadı</h1>
      <Link href="/" className="underline">
        Ana sayfaya dön
      </Link>
    </div>
  );
}
