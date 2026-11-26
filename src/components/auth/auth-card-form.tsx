"use client";

import { BookOpen, KeyRound, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
} from "@/components/ui";
import { authClient } from "@/lib/auth-client";

export interface AuthCardFormProps {
  mode: "masuk" | "daftar";
  databaseConfigured: boolean;
  redirectTo?: string;
  oauthProviders?: {
    github: boolean;
    google: boolean;
  };
}

export function AuthCardForm({
  mode,
  databaseConfigured,
  redirectTo = "/",
  oauthProviders = { github: false, google: false },
}: AuthCardFormProps) {
  const router = useRouter();
  const isLogin = mode === "masuk";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nim, setNim] = useState("");
  const [university, setUniversity] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSocialSignIn = async (provider: "github" | "google") => {
    setIsSubmitting(true);
    setErrorMessage(null);
    const res = await authClient.signIn.social({
      provider,
      callbackURL: redirectTo,
    });
    if (res.error) {
      setErrorMessage(
        res.error.message ?? `Gagal masuk menggunakan akun ${provider}.`
      );
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!databaseConfigured) {
      setErrorMessage(
        "Layanan basis data belum aktif. Periksa konfigurasi lingkungan aplikasi."
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (isLogin) {
        const res = await authClient.signIn.email({
          email: email.trim(),
          password,
        });

        if (res.error) {
          setErrorMessage(
            res.error.message ??
              "Email atau kata sandi tidak sesuai. Periksa kembali kredensial Anda."
          );
          setIsSubmitting(false);
          return;
        }
      } else {
        const signUpPayload: {
          name: string;
          email: string;
          password: string;
          nim?: string;
          university?: string;
        } = {
          name: name.trim(),
          email: email.trim(),
          password,
        };
        if (nim.trim()) signUpPayload.nim = nim.trim();
        if (university.trim()) signUpPayload.university = university.trim();

        const res = await authClient.signUp.email(signUpPayload);

        if (res.error) {
          setErrorMessage(
            res.error.message ??
              "Pendaftaran gagal diproses. Gunakan email lain atau periksa panjang kata sandi."
          );
          setIsSubmitting(false);
          return;
        }
      }

      router.replace(redirectTo);
      router.refresh();
    } catch {
      setErrorMessage(
        "Tidak dapat menghubungi layanan autentikasi. Coba beberapa saat lagi."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-canvas px-4 py-12 text-ink flex flex-col items-center justify-center">
      <div className="w-full max-w-md flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center border-2 border-ink bg-burgundy text-on-accent">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-2xl font-bold leading-none text-ink">
              SKRIPSI.OS
            </p>
            <p className="mt-1 text-xs font-medium text-ink-subtle">
              Ruang Kerja Riset, Naskah & Bimbingan
            </p>
          </div>
        </div>

        {!databaseConfigured ? (
          <div
            role="alert"
            className="brutal-panel bg-surface p-4 text-xs text-ink"
          >
            <p className="font-bold">Basis data belum terhubung</p>
            <p className="mt-1 leading-relaxed text-ink-subtle">
              Lengkapi variabel lingkungan basis data sebelum masuk ke ruang
              kerja.
            </p>
          </div>
        ) : null}

        <Card surface="canvas">
          <CardHeader>
            <CardTitle>
              {isLogin ? "Masuk ke Ruang Kerja" : "Daftar Akun Mahasiswa"}
            </CardTitle>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="flex flex-col gap-4">
              {!isLogin ? (
                <>
                  <Input
                    label="Nama Lengkap"
                    name="name"
                    autoComplete="name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama lengkap sesuai kartu mahasiswa"
                  />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="NIM"
                      name="nim"
                      value={nim}
                      onChange={(e) => setNim(e.target.value)}
                      placeholder="Nomor induk mahasiswa"
                      className="font-mono-tabular"
                    />
                    <Input
                      label="Perguruan Tinggi"
                      name="university"
                      value={university}
                      onChange={(e) => setUniversity(e.target.value)}
                      placeholder="Nama perguruan tinggi"
                    />
                  </div>
                </>
              ) : null}

              <Input
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@kampus.ac.id"
              />

              <Input
                label="Kata Sandi"
                name="password"
                type="password"
                autoComplete={isLogin ? "current-password" : "new-password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                errorMessage={errorMessage ?? undefined}
              />

              <div className="flex flex-col gap-3 pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  isLoading={isSubmitting}
                  loadingLabel={isLogin ? "Memverifikasi…" : "Mendaftarkan…"}
                  leftIcon={
                    isLogin ? (
                      <KeyRound className="h-4 w-4" />
                    ) : (
                      <UserPlus className="h-4 w-4" />
                    )
                  }
                  className="w-full"
                >
                  {isLogin ? "Masuk" : "Buat Akun"}
                </Button>

                {oauthProviders.github || oauthProviders.google ? (
                  <div className="grid grid-cols-1 gap-2 border-t-2 border-ink pt-3 sm:grid-cols-2">
                    {oauthProviders.github ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSubmitting}
                        onClick={() => void handleSocialSignIn("github")}
                        className="w-full"
                      >
                        Masuk via GitHub
                      </Button>
                    ) : null}
                    {oauthProviders.google ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSubmitting}
                        onClick={() => void handleSocialSignIn("google")}
                        className="w-full"
                      >
                        Masuk via Google
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </CardContent>
          </form>

          <CardFooter>
            <div className="flex items-center gap-2">
              <span className="text-xs text-ink-subtle">
                {isLogin ? "Belum punya akun?" : "Sudah memiliki akun?"}
              </span>
              <Link
                href={isLogin ? "/daftar" : "/masuk"}
                className="text-xs font-bold text-burgundy underline underline-offset-4 hover:text-ink"
              >
                {isLogin ? "Daftar akun baru" : "Masuk di sini"}
              </Link>
            </div>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
