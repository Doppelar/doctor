import { describe, expect, it } from "vitest";
// @ts-expect-error 変換スクリプトは実行しやすさを優先して .mjs のまま置いている
import { buildNote, convertTable, escapeCell, parseAmount } from "./convert-toumeisei.mjs";

const OPTIONS = { company: "サノフィ", year: "2025", category: "講師謝金", source: "https://example.test/" };

describe("金額の読み取り", () => {
  it("桁区切りや円記号が付いていても読む", () => {
    expect(parseAmount("1,545,410")).toBe(1545410);
    expect(parseAmount("¥221,920")).toBe(221920);
    expect(parseAmount("１００，０００")).toBe(100000);
    expect(parseAmount("50000円")).toBe(50000);
  });

  it("数字でなければ null", () => {
    expect(parseAmount("")).toBe(null);
    expect(parseAmount("非公開")).toBe(null);
  });
});

describe("備考の組み立て", () => {
  it("診療科と役職を中点でつなぐ", () => {
    expect(buildNote("血液内科", "教授")).toBe("血液内科・教授");
  });

  it("空の欄は飛ばす", () => {
    expect(buildNote("血液内科", "")).toBe("血液内科");
    expect(buildNote("", "院長")).toBe("院長");
    expect(buildNote("", "")).toBe("");
    expect(buildNote("血液内科", " 教授 ")).toBe("血液内科・教授");
  });
});

describe("表の変換", () => {
  it("1行をアプリのCSVの並びに直す", () => {
    const { rows, errors } = convertTable("荒井俊也\t杏林大学医学部付属病院\t血液内科\t教授\t2\t221,920", OPTIONS);
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      ["荒井俊也", "杏林大学医学部付属病院", "サノフィ", "2025", "講師謝金", "2", "221920", "https://example.test/", "血液内科・教授"],
    ]);
  });

  it("見出し行と空行は読み飛ばす", () => {
    const text = "氏名\t施設・団体名/提供先\t所属\t役職\t件数\t金額（円）\n\n林清人\t太田西ノ内病院\t血液内科\t部長\t1\t54,250\n";
    expect(convertTable(text, OPTIONS).rows).toHaveLength(1);
  });

  it("金額が読めない行は取り込まずに知らせる", () => {
    const { rows, errors } = convertTable("太田貴徳\t北九州市立医療センター\t血液内科\t\t1\t-", OPTIONS);
    expect(rows).toEqual([]);
    expect(errors).toEqual(["1行目：金額が読めません: -"]);
  });
});

describe("CSVの引用", () => {
  it("区切りや引用符を含むときだけ囲む", () => {
    expect(escapeCell("血液内科")).toBe("血液内科");
    expect(escapeCell("血液内科,輸血科")).toBe('"血液内科,輸血科"');
    expect(escapeCell('"主任"部長')).toBe('"""主任""部長"');
  });
});
