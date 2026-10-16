import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canonicalGrade,
  canonicalPublisher,
  canonicalSubject,
  canonicalVolume,
  formatQuery,
  parseQuery,
  subjectMatches,
} from "./query.ts";

interface Sample {
  subject: string;
  grade: string;
  publisher: string;
  volume: string;
  title: string;
}

function matches(book: Sample, query: string): boolean {
  const parsed = parseQuery(query);
  if (parsed.subject && !subjectMatches(book.subject, parsed.subject)) return false;
  if (parsed.grade && !book.grade.includes(parsed.grade)) return false;
  if (parsed.publisher && !book.publisher.includes(parsed.publisher)) return false;
  if (parsed.volume && book.volume !== parsed.volume) return false;
  if (parsed.title && !book.title.includes(parsed.title)) return false;
  return true;
}

test("query round-trips english tags", () => {
  const formatted = formatQuery({ subject: "语文", grade: "七年级", publisher: "人教版", volume: "上册" });
  assert.equal(formatted, "subject:chinese grade:g7 volume:1 publisher:pep");
  assert.deepEqual(parseQuery(formatted), {
    stage: null,
    subject: "语文",
    grade: "七年级",
    publisher: "人教版",
    volume: "上册",
    title: null,
  });
});

test("high school tags parse to catalog names", () => {
  assert.deepEqual(parseQuery("subject:chinese grade:hs publisher:nce volume:required-lower"), {
    stage: null,
    subject: "语文",
    grade: "高中",
    publisher: "统编版",
    volume: "必修 下册",
    title: null,
  });
  assert.equal(
    formatQuery({ stage: "小学（五•四学制）", subject: "语文·书法练习指导", grade: "三年级" }),
    "stage:primary-54 subject:calligraphy grade:g3"
  );
  assert.equal(
    formatQuery({ subject: "生物学", grade: "高中年级", publisher: "人教A版", volume: "必修1 分子与细胞" }),
    "subject:biology grade:hs volume:required-1-cell publisher:pep-a"
  );
});

test("quoted title and short qualifiers", () => {
  const parsed = parseQuery('subj:math grade:g10 title:"平行线 判定"');
  assert.equal(parsed.subject, "数学");
  assert.equal(parsed.grade, "高一");
  assert.equal(parsed.title, "平行线 判定");
});

test("filters high school books without swallowing lookalikes", () => {
  const books: Sample[] = [
    { subject: "生物学", grade: "高中年级", publisher: "人教版", volume: "必修1 分子与细胞", title: "生物必修1" },
    { subject: "生物", grade: "七年级", publisher: "人教版", volume: "上册", title: "生物七上" },
    { subject: "地理", grade: "高中年级", publisher: "人教版", volume: "必修 第一册", title: "地理" },
    { subject: "地理图册", grade: "高中年级", publisher: "配套人教版", volume: "必修 第一册", title: "图册" },
    { subject: "语文", grade: "高中年级", publisher: "统编版", volume: "选择性必修 下册", title: "选下" },
    { subject: "语文", grade: "高中年级", publisher: "统编版", volume: "必修 下册", title: "必下" },
    { subject: "德语", grade: "高一年级", publisher: "外研社版", volume: "G1", title: "德语" },
  ];
  const titles = (query: string) => books.filter((item) => matches(item, query)).map((item) => item.title);

  assert.deepEqual(titles("subject:biology grade:hs"), ["生物必修1"]);
  assert.deepEqual(titles("subject:geography grade:hs"), ["地理"]);
  assert.deepEqual(titles("subject:chinese grade:hs volume:required-lower"), ["必下"]);
  assert.deepEqual(titles("subject:german grade:g10"), ["德语"]);
  assert.equal(canonicalSubject("生物学"), "生物学");
  assert.equal(canonicalGrade("高中年级"), "高中");
  assert.equal(canonicalPublisher("nce"), "统编版");
  assert.equal(canonicalVolume("required-lower"), "必修 下册");
  assert.equal(subjectMatches("地理图册", "地理"), false);
});
