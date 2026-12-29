import { z } from "zod";

const field = (label: string) =>
  z.string({ error: label + " alanını doldur." });
export const displayName = field("Ad")
  .trim()
  .min(2, "Adın en az 2 karakter olmalı.")
  .max(60, "Adın 60 karakteri geçmemeli.");
const email = field("E-posta")
  .trim()
  .max(254, "E-posta adresi çok uzun.")
  .pipe(z.email("Geçerli bir e-posta adresi gir."));
const password = field("Şifre")
  .min(1, "Şifreni gir.")
  .max(128, "Şifren en fazla 128 karakter olabilir.");
const strong = password.min(8, "En az 8 karakterli bir şifre seç.");
export const emailForm = z.object({ email });
export const credentials = emailForm.extend({ password });
export const professional = z.object({
  requested_role: z.enum(["veterinarian", "shelter"], {
    error: "Veteriner veya barınak hesabı seç.",
  }),
  institution: field("Kurum adı")
    .trim()
    .min(2, "Kurum adını gir.")
    .max(120, "Kurum adı 120 karakteri geçmemeli."),
  reference_code: field("Kayıt numarası")
    .trim()
    .min(2, "Geçerli bir kayıt numarası gir.")
    .max(80, "Kayıt numarası en fazla 80 karakter olabilir."),
});
export const registration = credentials
  .extend({
    display_name: displayName,
    password: strong,
    requested_role: z
      .enum(["owner", "veterinarian", "shelter"], {
        error: "Geçerli bir hesap türü seç.",
      })
      .default("owner"),
    institution: z.string().optional(),
    reference_code: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.requested_role === "owner") return;
    const check = professional.safeParse(value);
    if (!check.success)
      for (const issue of check.error.issues)
        ctx.addIssue({
          code: "custom",
          path: issue.path,
          message: issue.message,
        });
  });
export const verification = emailForm.extend({
  token: field("Doğrulama kodu")
    .trim()
    .regex(/^\d{6}$/, "E-postandaki 6 haneli kodu gir."),
});
export const resetForm = verification
  .extend({ password: strong, confirm: field("Şifre tekrarı") })
  .refine((x) => x.password === x.confirm, {
    path: ["confirm"],
    message: "Girdiğin şifreler eşleşmiyor.",
  });
export const decision = z.object({
  id: z.uuid("Başvuru numarası geçersiz."),
  status: z.enum(["approved", "rejected"], { error: "Geçerli bir karar seç." }),
});
export const imageFile = z
  .file({ error: "Bir fotoğraf seç." })
  .min(1, "Bir fotoğraf seç.")
  .max(819200, "En fazla 800 KB boyutunda bir fotoğraf seç.")
  .mime(
    ["image/jpeg", "image/png", "image/webp"],
    "JPG, PNG veya WebP biçiminde bir fotoğraf seç.",
  );
