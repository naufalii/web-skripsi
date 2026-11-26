import { config as loadDotenv } from "dotenv";
import { inArray } from "drizzle-orm";

// Muat .env.local lebih dulu, lalu fallback ke .env tanpa menimpa variabel yang telah ada
loadDotenv({ path: ".env.local" });
loadDotenv({ path: ".env" });

/**
 * Akun awal bawaan pengembangan yang harus dibersihkan dari basis data:
 * akun utama dan akun rekan beserta kode berbagi miliknya. Pencocokan memakai
 * alamat email persis sehingga akun pengguna nyata tidak pernah tersentuh.
 */
const TARGET_EMAILS = [
  "mahasiswa@kampus.ac.id",
  "nadia.putri@kampus.ac.id",
] as const;

async function main() {
  const { getDb, isDatabaseConfigured, schema } = await import("./index");

  if (!isDatabaseConfigured()) {
    console.error(
      "Pembersihan dibatalkan: DATABASE_URL belum disetel pada berkas .env.local atau .env."
    );
    process.exit(1);
  }

  const dryRun = process.argv.includes("--dry-run");
  const db = getDb();

  const matched = await db
    .select({ id: schema.users.id, email: schema.users.email })
    .from(schema.users)
    .where(inArray(schema.users.email, [...TARGET_EMAILS]));

  if (matched.length === 0) {
    console.log("Tidak ada akun awal yang perlu dibersihkan. Basis data sudah bersih.");
    return;
  }

  console.log(`Akun yang ditemukan (${matched.length}):`);
  for (const row of matched) {
    console.log(`  - ${row.email}`);
  }

  if (dryRun) {
    console.log("Mode simulasi (--dry-run): tidak ada data yang dihapus.");
    return;
  }

  // Seluruh proyek, bab, referensi, bimbingan, ritme, dan pengeluaran turunan
  // terhapus otomatis lewat relasi ON DELETE CASCADE pada kolom user_id.
  await db.delete(schema.users).where(
    inArray(
      schema.users.id,
      matched.map((row) => row.id)
    )
  );

  console.log(
    `Berhasil menghapus ${matched.length} akun beserta seluruh data turunannya.`
  );
}

main().catch((error: unknown) => {
  console.error("Pembersihan gagal:", error);
  process.exit(1);
});
