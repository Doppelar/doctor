// 透明性ガイドライン開示サイト（toumeisei.jp）の表を、貼り付け登録用のCSVに直す。
//
// 入力は、ブラウザでコピーしたタブ区切りの表。列はこの順（見出し行はあってもなくてもよい）:
//   氏名 / 施設・団体名/提供先 / 所属 / 役職 / 件数 / 金額（円）
//
//   node scripts/convert-toumeisei.mjs <入力.tsv> --company サノフィ --year 2024 \
//     --category 講師謝金 --source "https://toumeisei.jp/..." > 出力.csv
//
// 支払いのデータそのものはこのリポジトリに置かない。入出力は外のフォルダを指すこと。
import { readFileSync } from "node:fs";

const APP_COLUMNS = ["医師名", "所属", "会社", "年度", "区分", "件数", "金額", "出典URL", "備考"];
const SOURCE_COLUMNS = ["氏名", "施設・団体名/提供先", "所属", "役職", "件数", "金額（円）"];

function parseArgs(argv) {
  const [file, ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i += 2) {
    if (!rest[i].startsWith("--")) throw new Error(`読めない引数です: ${rest[i]}`);
    flags[rest[i].slice(2)] = rest[i + 1] ?? "";
  }
  if (!file) throw new Error("入力ファイルを指定してください");
  for (const name of ["company", "year", "category"]) {
    if (!flags[name]) throw new Error(`--${name} は必須です`);
  }
  return { file, ...flags };
}

/** 「1,545,410」「¥221,920」→ 数値。読めなければ null */
export function parseAmount(text) {
  const digits = text.normalize("NFKC").replace(/[,¥円\s]/g, "");
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

/** 診療科と役職を1つの備考にまとめる。どちらも空なら空文字 */
export function buildNote(department, title) {
  return [department, title].map((s) => s.trim()).filter(Boolean).join("・");
}

/** 1行ぶんのタブ区切りを、アプリのCSVの1行に直す */
export function convertRow(cells, { company, year, category, source }) {
  const [name, institution, department, title, count, amount] = cells;
  const yen = parseAmount(amount ?? "");
  if (!name?.trim()) return { error: "氏名が空です" };
  if (yen === null) return { error: `金額が読めません: ${amount ?? ""}` };
  return {
    row: [
      name.trim(),
      (institution ?? "").trim(),
      company,
      year,
      category,
      (count ?? "").trim(),
      String(yen),
      source ?? "",
      buildNote(department ?? "", title ?? ""),
    ],
  };
}

/** 表全体を変換する。見出し行は読み飛ばす */
export function convertTable(text, options) {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  const rows = [];
  const errors = [];
  lines.forEach((line, i) => {
    const cells = line.split("\t");
    if (cells[0]?.trim() === SOURCE_COLUMNS[0]) return; // 見出し行
    const { row, error } = convertRow(cells, options);
    if (error) errors.push(`${i + 1}行目：${error}`);
    else rows.push(row);
  });
  return { rows, errors };
}

/** CSVの1セル。区切りや引用符を含むときだけ囲む */
export function escapeCell(value) {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function toCsv(rows) {
  return [APP_COLUMNS, ...rows].map((row) => row.map(escapeCell).join(",")).join("\n");
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const { rows, errors } = convertTable(readFileSync(options.file, "utf8"), options);
  for (const message of errors) console.error(message);
  if (errors.length) process.exitCode = 1;
  const total = rows.reduce((sum, row) => sum + Number(row[6]), 0);
  console.error(`${rows.length}件・合計${total.toLocaleString("ja-JP")}円`);
  console.log(toCsv(rows));
}

if (process.argv[1]?.endsWith("convert-toumeisei.mjs")) main();
