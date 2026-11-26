import { pgEnum } from "drizzle-orm/pg-core";

export const chapterCodeEnum = pgEnum("chapter_code", [
  "ABSTRAK",
  "BAB_1",
  "BAB_2",
  "BAB_3",
  "BAB_4",
  "BAB_5",
  "DAFTAR_PUSTAKA",
  "LAMPIRAN",
]);

export const chapterLifecycleStatusEnum = pgEnum("chapter_lifecycle_status", [
  "DRAF",
  "MENUNGGU_KOREKSI_DOSEN",
  "REVISI",
  "DISETUJUI",
]);

export const variableRoleEnum = pgEnum("variable_role", [
  "INDEPENDEN",
  "DEPENDEN",
  "MODERASI",
  "MEDIASI",
  "KONTROL",
]);

export const evaluationMethodEnum = pgEnum("evaluation_method", [
  "BENCHMARK_PERFORMA",
  "KOMPARASI_ALGORITMA",
  "USABILITY_TESTING_SUS",
  "STUDI_KASUS",
  "EKSPERIMEN_KONTROL",
  "SURVEI_KUANTITATIF",
]);

export const citationStyleEnum = pgEnum("citation_style", ["APA_7", "IEEE"]);

export const referenceReadStatusEnum = pgEnum("reference_read_status", [
  "BELUM_DIBACA",
  "SEDANG_DIBACA",
  "SELESAI_DISINTESIS",
]);

export const referenceRelationTypeEnum = pgEnum("reference_relation_type", [
  "METODE_SERUPA",
  "TOPIK_SERUPA",
  "KONTRADIKSI",
  "MEMPERLUAS",
  "BENCHMARK_DASAR",
]);

export const technicalAssetTypeEnum = pgEnum("technical_asset_type", [
  "GITHUB_REPO",
  "SKRIP_EKSPERIMEN",
  "LOG_BENCHMARK",
  "DATASET",
  "DIAGRAM_ARSITEKTUR",
]);

export const revisionTicketStatusEnum = pgEnum("revision_ticket_status", [
  "TERBUKA",
  "DIKERJAKAN",
  "SELESAI",
]);

export const microTaskCategoryEnum = pgEnum("micro_task_category", [
  "PENULISAN",
  "PUSTAKA",
  "IMPLEMENTASI_KODE",
  "OLAH_DATA",
  "REVISI_DOSEN",
  "ADMINISTRASI",
]);

export const microTaskStatusEnum = pgEnum("micro_task_status", [
  "ANTREAN",
  "DIKERJAKAN",
  "SELESAI",
]);

export const budgetCategoryEnum = pgEnum("budget_category", [
  "CETAK_JILID_REVISI",
  "HOSTING_CLOUD_DOMAIN",
  "KUESIONER_RESPONDEN",
  "LAINNYA",
]);

export const headingNumberingStyleEnum = pgEnum("heading_numbering_style", [
  "ROMAWI_DESIMAL",
  "ANGKA_BERTINGKAT",
]);
