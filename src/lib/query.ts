/**
 * GitHub-style catalog query.
 * `subject:chinese grade:g7 publisher:pep volume:required-lower`
 * Qualifiers are English. Parsed fields are the Chinese catalog names.
 */

export interface TextbookQuery {
  stage?: string | null;
  subject?: string | null;
  grade?: string | null;
  publisher?: string | null;
  volume?: string | null;
  title?: string | null;
}

const SUBJECTS: [string, string][] = [
  ["chinese", "语文"],
  ["math", "数学"],
  ["english", "英语"],
  ["physics", "物理"],
  ["chemistry", "化学"],
  ["biology", "生物学"],
  ["history", "历史"],
  ["geography", "地理"],
  ["atlas", "地理图册"],
  ["ethics", "道德与法治"],
  ["ideology", "思想政治"],
  ["science", "科学"],
  ["music", "音乐"],
  ["art", "美术"],
  ["arts", "艺术"],
  ["pe", "体育与健康"],
  ["japanese", "日语"],
  ["russian", "俄语"],
  ["german", "德语"],
  ["french", "法语"],
  ["spanish", "西班牙语"],
  ["infotech", "信息技术"],
  ["ict", "信息科技"],
  ["technology", "通用技术"],
  ["art-music", "艺术·音乐"],
  ["art-fine", "艺术·美术"],
  ["art-performance", "艺术·舞蹈/影视/戏剧"],
  ["calligraphy", "语文·书法练习指导"],
  ["life-chinese", "生活语文"],
  ["life-math", "生活数学"],
  ["life-skills", "生活适应"],
  ["communication", "沟通与交往"],
  ["rhythm", "律动"],
  ["crafts", "美工"],
  ["world-history", "世界历史"],
  ["china-history", "中国历史"],
  ["english-g3", "英语（三年级起点）"],
];

const STAGES: [string, string][] = [
  ["primary", "小学"],
  ["junior", "初中"],
  ["primary-54", "小学（五•四学制）"],
  ["junior-54", "初中（五•四学制）"],
  ["senior", "高中"],
  ["special", "特殊教育"],
];

const SUBJECT_EXTRA: Record<string, string> = {
  mathematics: "数学",
  yuwen: "语文",
  geo: "地理",
  politics: "道德与法治",
  morality: "道德与法治",
  civics: "思想政治",
  fineart: "美术",
  sports: "体育与健康",
  jp: "日语",
  ru: "俄语",
  de: "德语",
  fr: "法语",
  es: "西班牙语",
  it: "信息技术",
  bio: "生物学",
};

const GRADES: [string, string][] = [
  ["g1", "一年级"],
  ["g2", "二年级"],
  ["g3", "三年级"],
  ["g4", "四年级"],
  ["g5", "五年级"],
  ["g6", "六年级"],
  ["g7", "七年级"],
  ["g8", "八年级"],
  ["g9", "九年级"],
  ["g10", "高一"],
  ["g11", "高二"],
  ["g12", "高三"],
  ["hs", "高中"],
  ["reader", "学生读本"],
  ["teacher", "教师用书"],
  ["ai", "人工智能专册"],
  ["china-history", "中国历史"],
  ["world-history", "世界历史"],
  ["band-12", "一至二年级"],
  ["band-34", "三至四年级"],
  ["band-56", "五至六年级"],
  ["band-79", "七至九年级"],
];

const GRADE_EXTRA: Record<string, string> = {
  senior: "高中",
  high: "高中",
  "高一年级": "高一",
  "高二年级": "高二",
  "高三年级": "高三",
  "高中年级": "高中",
};

const VOLUMES: [string, string][] = [
  ["1", "上册"],
  ["2", "下册"],
  ["mid", "中册"],
  ["full", "全一册"],
  ["required-upper", "必修 上册"],
  ["required-lower", "必修 下册"],
  ["required-1", "必修 第一册"],
  ["required-2", "必修 第二册"],
  ["required-3", "必修 第三册"],
  ["required-4", "必修 第四册"],
  ["required-full", "必修 全一册"],
  ["elective-upper", "选择性必修 上册"],
  ["elective-mid", "选择性必修 中册"],
  ["elective-lower", "选择性必修 下册"],
  ["elective-1", "选择性必修 第一册"],
  ["elective-2", "选择性必修 第二册"],
  ["elective-3", "选择性必修 第三册"],
  ["elective-4", "选择性必修 第四册"],
  ["elective-1-plain", "选择性必修1"],
  ["elective-2-plain", "选择性必修2"],
  ["elective-3-plain", "选择性必修3"],
  ["elective-4-plain", "选择性必修4"],
  ["elective1", "选择性必修第一册"],
  ["elective2", "选择性必修第二册"],
  ["g1", "G1"],
  ["g2", "G2"],
  ["g3", "G3"],
  ["g4", "G4"],
  ["french-3-1", "法语III（上册）"],
  ["french-3-2", "法语III（下册）"],
  ["french-4-1", "法语IV（上册）"],
  ["french-4-2", "法语IV（下册）"],
  ["required-4-1", "必修Ⅳ 第一册"],
  ["required-4-2", "必修Ⅳ 第二册"],
  ["required-4-3", "必修Ⅳ 第三册"],
  ["reader-1", "学生读本一册"],
  ["required-outline-1", "必修 中外历史纲要（上）"],
  ["required-outline-2", "必修 中外历史纲要（下）"],
  ["elective-1-governance", "选择性必修1 国家制度与社会治理"],
  ["elective-2-economy", "选择性必修2 经济与社会生活"],
  ["elective-3-culture", "选择性必修3 文化交流与传播"],
  ["elective-1-physical", "选择性必修1 自然地理基础"],
  ["elective-2-region", "选择性必修2 区域发展"],
  ["elective-3-security", "选择性必修3 资源、环境与国家安全"],
  ["elective-1-reaction", "选择性必修1 化学反应原理"],
  ["elective-2-structure", "选择性必修2 物质结构与性质"],
  ["elective-3-organic", "选择性必修3 有机化学基础"],
  ["required-appreciation", "必修 美术鉴赏"],
  ["elective-1-painting", "选择性必修1 绘画"],
  ["elective-2-calligraphy", "选择性必修2 中国书画"],
  ["elective-3-sculpture", "选择性必修3 雕塑"],
  ["elective-4-design", "选择性必修4 设计"],
  ["elective-5-craft", "选择性必修5 工艺"],
  ["elective-6-media", "选择性必修6 现代媒体艺术"],
  ["required-1-cell", "必修1 分子与细胞"],
  ["required-2-genetics", "必修2 遗传与进化"],
  ["elective-1-homeostasis", "选择性必修1 稳态与调节"],
  ["elective-2-environment", "选择性必修2 生物与环境"],
  ["elective-3-biotech", "选择性必修3 生物技术与工程"],
  ["required-1-socialism", "必修1 中国特色社会主义"],
  ["required-2-society", "必修2 经济与社会"],
  ["required-3-law", "必修3 政治与法治"],
  ["required-4-philosophy", "必修4 哲学与文化"],
  ["elective-1-politics", "选择性必修1 当代国际政治与经济"],
  ["elective-2-law", "选择性必修2 法律与生活"],
  ["elective-3-logic", "选择性必修3 逻辑与思维"],
  ["required-design-1", "必修 技术与设计1"],
  ["required-design-2", "必修 技术与设计2"],
  ["elective-1-electronics", "选择性必修1 电子控制技术"],
  ["elective-2-robot", "选择性必修2 机器人设计与制作"],
  ["elective-3-engineering", "选择性必修3 工程设计基础"],
  ["elective-4-home", "选择性必修4 现代家政技术"],
  ["elective-5-fashion", "选择性必修5 服装及其设计"],
  ["elective-6-smarthome", "选择性必修6 智能家居应用设计"],
  ["elective-7-vocation", "选择性必修7 职业技术基础"],
  ["elective-8-career", "选择性必修8 技术与职业探索"],
  ["elective-9-creativity", "选择性必修9 创造力开发与技术发明"],
  ["elective-10-humanities", "选择性必修10 科技人文融合创新专题"],
  ["elective-11-3d", "选择性必修11 产品三维设计与制造"],
  ["required-1-data", "必修1 数据与计算"],
  ["required-2-info", "必修2 信息系统与社会"],
  ["elective-1-data-struct", "选择性必修1 数据与数据结构"],
  ["elective-2-network", "选择性必修2 网络基础"],
  ["elective-3-data", "选择性必修3 数据管理与分析"],
  ["elective-4-ai", "选择性必修4 人工智能初步"],
  ["elective-5-3d", "选择性必修5 三维设计与创意"],
  ["elective-6-hardware", "选择性必修6 开源硬件项目设计"],
  ["required-1-life", "必修1 艺术与生活"],
  ["required-2-culture-1", "必修2 艺术与文化（上册）"],
  ["required-2-culture-2", "必修2 艺术与文化（下册）"],
  ["required-3-science", "必修3 艺术与科学"],
  ["elective-1-art", "选择性必修1 美术创意实践"],
  ["elective-2-music", "选择性必修2 音乐情境表演"],
  ["elective-3-dance", "选择性必修3 舞蹈创编与表演"],
  ["elective-4-drama", "选择性必修4 戏剧创编与表演"],
  ["elective-5-film", "选择性必修5 影视与数字媒体艺术实践"],
  ["required-1-listen", "必修1 音乐鉴赏"],
  ["required-2-sing", "必修2 歌唱"],
  ["required-3-play", "必修3 演奏"],
  ["required-4-compose", "必修4 音乐编创"],
  ["required-5-dance", "必修5 音乐与舞蹈"],
  ["required-6-drama", "必修6 音乐与戏剧"],
  ["elective-1-choir", "选择性必修1 合唱"],
  ["elective-2-ensemble", "选择性必修2 合奏"],
  ["elective-3-dance-perf", "选择性必修3 舞蹈表演"],
  ["elective-4-drama-perf", "选择性必修4 戏剧表演"],
  ["elective-5-theory", "选择性必修5 音乐基础理论"],
  ["elective-6-sight", "选择性必修6 视唱练耳"],
];

const PUBLISHERS: [string, string][] = [
  ["bj", "北京版"],
  ["bnu", "北师大版"],
  ["bnu-guo", "北师大版（主编：郭玉英）"],
  ["bnu-li", "北师大版（主编：李春密）"],
  ["bnu-yan", "北师大版（主编：闫金铎）"],
  ["cqu", "重庆大学版"],
  ["cdep", "川教版"],
  ["dzpress", "大象社版"],
  ["gs", "地质社版"],
  ["eep", "鄂教版"],
  ["jxfa", "赣美版"],
  ["gxnu", "广西师大版"],
  ["gep", "桂教版"],
  ["gxfa", "桂美版"],
  ["sep", "沪教版"],
  ["shstp", "沪科技版"],
  ["shstp-gdep", "沪科技粤教版"],
  ["shkj", "沪科教版"],
  ["shca", "沪书画版"],
  ["shfl", "沪外教版"],
  ["shmusic", "沪音版"],
  ["ecnu", "华东师大版"],
  ["hws", "华文社版"],
  ["ccnu", "华中师大版"],
  ["jn", "济南版"],
  ["hbep", "冀教版"],
  ["hbfa", "冀美版"],
  ["hbpp", "冀人版"],
  ["hbc", "冀少版"],
  ["eph", "教科版"],
  ["eph-gong", "教科版（主编：龚亚夫）"],
  ["eph-fltrp", "教科外研社版"],
  ["jieli", "接力社版"],
  ["sxep", "晋教版"],
  ["sxpp", "晋人版"],
  ["kepu", "科普版"],
  ["sciencep", "科学社版"],
  ["science-gd", "科学粤教版"],
  ["lh", "辽海版"],
  ["lnnu", "辽宁师大版"],
  ["lnfa", "岭南美版"],
  ["sduj", "鲁教版"],
  ["sduj-hne", "鲁教湘教版"],
  ["luke", "鲁科版"],
  ["sdart", "鲁美版"],
  ["fjep", "闽教版"],
  ["atlas-sxep", "配套晋教版"],
  ["atlas-kepu", "配套科普版"],
  ["atlas-sduj", "配套鲁教版"],
  ["atlas-pep", "配套人教版"],
  ["atlas-comm", "配套商务星球版"],
  ["atlas-hne", "配套湘教版"],
  ["atlas-gdyr", "配套粤教粤人版"],
  ["atlas-sinomap", "配套中图版"],
  ["atlas-sinomap-gao", "配套中图版（主编：高振奋）"],
  ["atlas-sinomap-wang", "配套中图版（主编：王民）"],
  ["atlas-sinomap-zh", "配套中图中华地图版"],
  ["qd", "青岛版"],
  ["tsinghua", "清华大学版"],
  ["pep", "人教版"],
  ["pep-num", "人教版（简谱）"],
  ["pep-staff", "人教版（五线谱）"],
  ["pep-miao", "人教版（主编：苗兴伟）"],
  ["pep-wu", "人教版（主编：吴欣）"],
  ["pep-b", "人教版（B版）（主编：高存明）"],
  ["pep-dt", "人教大同版"],
  ["pep-eep", "人教鄂教版"],
  ["pep-sinomap", "人教中图版"],
  ["pep-a", "人教A版"],
  ["cnap", "人美版"],
  ["cnap-huang", "人美版（主编：黄宗贤）"],
  ["cnap-li", "人美版(主编：李滢)"],
  ["cnap-tao", "人美版(主编：陶涛)"],
  ["cnap-yang", "人美版（主编：杨力）"],
  ["pepmusic", "人音版"],
  ["pepmusic-li", "人音版（五线谱）（主编：李心草）"],
  ["pepmusic-zhao", "人音版（主编：赵季平，杜永寿）"],
  ["sntravel", "陕旅版"],
  ["comm", "商务星球版"],
  ["jsep", "苏教版"],
  ["jss", "苏科版"],
  ["jsc", "苏少版"],
  ["jsc-num", "苏少版（简谱）"],
  ["jsc-staff", "苏少版（五线谱）"],
  ["nce", "统编版"],
  ["fltrp", "外研社版"],
  ["fltrp-liu", "外研社版（主编：刘兆义）"],
  ["fltrp-sun", "外研社版（主编：孙有中）"],
  ["fltrp-zhang", "外研社版(主编：张祖春）"],
  ["future", "未来社版"],
  ["wuhan", "武汉社版"],
  ["xiling", "西泠印社版"],
  ["swu", "西南大学版"],
  ["hne", "湘教版"],
  ["hnst", "湘科版"],
  ["hnfa", "湘美版"],
  ["hnc", "湘少版"],
  ["hnwy", "湘文艺版"],
  ["yilin", "译林版"],
  ["haust", "豫科版"],
  ["gdep", "粤教版"],
  ["gdep-shfl", "粤教沪外教版"],
  ["gdep-hc", "粤教花城版"],
  ["gdep-st", "粤教科技版"],
  ["gdep-yk", "粤教粤科版"],
  ["gdep-yr", "粤教粤人版"],
  ["zjep", "浙教版"],
  ["zhejiang-st", "浙科版"],
  ["zjfa", "浙人美版"],
  ["zh-sinomap", "中华中图版"],
  ["sinomap", "中图版"],
  ["sinomap-wang", "中图版（主编：王民）"],
  ["sinomap-zhong", "中图版（主编：钟作慈）"],
  ["sinomap-zh", "中图中华地图版"],
];

const QUALIFIERS: Record<string, keyof TextbookQuery> = {
  stage: "stage",
  subject: "subject",
  subj: "subject",
  grade: "grade",
  publisher: "publisher",
  pub: "publisher",
  volume: "volume",
  vol: "volume",
  title: "title",
};

function lookup(table: [string, string][], extra: Record<string, string>, value: string): string {
  const key = value.trim().toLowerCase();
  const fromExtra = extra[key] ?? extra[value.trim()];
  if (fromExtra) return fromExtra;
  for (const [tag, name] of table) {
    if (tag === key || name === value.trim()) return name;
  }
  return value.trim();
}

function tagFor(table: [string, string][], name: string): string {
  const trimmed = name.trim();
  for (const [tag, label] of table) {
    if (label === trimmed || tag === trimmed.toLowerCase()) return tag;
  }
  return trimmed;
}

export function canonicalStage(value: string): string {
  return lookup(STAGES, {}, value);
}

export function canonicalSubject(value: string): string {
  return lookup(SUBJECTS, SUBJECT_EXTRA, value);
}

export function canonicalGrade(value: string): string {
  const direct = GRADE_EXTRA[value.trim()] ?? GRADE_EXTRA[value.trim().toLowerCase()];
  if (direct) return direct;
  const numeric = /^g?(\d{1,2})$/i.exec(value.trim());
  if (numeric) {
    const index = Number(numeric[1]) - 1;
    if (index >= 0 && index < 12) return GRADES[index][1];
  }
  return lookup(GRADES, {}, value);
}

export function canonicalPublisher(value: string): string {
  return lookup(PUBLISHERS, {}, value);
}

export function canonicalVolume(value: string): string {
  const aliases: Record<string, string> = {
    "vol 1": "上册",
    "vol 2": "下册",
    "volume 1": "上册",
    "volume 2": "下册",
    first: "上册",
    second: "下册",
  };
  const extra = aliases[value.trim().toLowerCase()];
  if (extra) return extra;
  return lookup(VOLUMES, {}, value);
}

export function subjectMatches(bookSubject: string, query: string): boolean {
  if (bookSubject === query) return true;
  if (query === "生物" && bookSubject.startsWith("生物学")) return true;
  if (bookSubject.startsWith(`${query}（`)) return true;
  return false;
}

export function normalizeQuery(input: TextbookQuery): TextbookQuery {
  return {
    stage: input.stage ? canonicalStage(input.stage) : null,
    subject: input.subject ? canonicalSubject(input.subject) : null,
    grade: input.grade ? canonicalGrade(input.grade) : null,
    publisher: input.publisher ? canonicalPublisher(input.publisher) : null,
    volume: input.volume ? canonicalVolume(input.volume) : null,
    title: input.title?.trim() || null,
  };
}

function readQuoted(source: string, index: number): { value: string; index: number } {
  let value = "";
  let cursor = index + 1;
  while (cursor < source.length && source[cursor] !== '"') {
    if (source[cursor] === "\\" && cursor + 1 < source.length) {
      value += source[cursor + 1];
      cursor += 2;
      continue;
    }
    value += source[cursor];
    cursor += 1;
  }
  if (source[cursor] === '"') cursor += 1;
  return { value, index: cursor };
}

function tokenize(input: string): string[] {
  const tokens: string[] = [];
  const source = input.trim();
  let index = 0;
  while (index < source.length) {
    while (source[index] === " " || source[index] === "+") index += 1;
    if (index >= source.length) break;
    if (source[index] === '"') {
      const quoted = readQuoted(source, index);
      tokens.push(quoted.value);
      index = quoted.index;
      continue;
    }
    let buffer = "";
    while (index < source.length && source[index] !== " " && source[index] !== "+") {
      if (source[index] === '"') {
        const quoted = readQuoted(source, index);
        buffer += quoted.value;
        index = quoted.index;
        continue;
      }
      buffer += source[index];
      index += 1;
    }
    if (buffer) tokens.push(buffer);
  }
  return tokens;
}

export function parseQuery(input: string): TextbookQuery {
  const query: TextbookQuery = {};
  const words: string[] = [];
  for (const token of tokenize(input)) {
    const match = /^([A-Za-z][\w-]*):(.*)$/.exec(token);
    const field = match ? QUALIFIERS[match[1].toLowerCase()] : undefined;
    if (match && field && match[2]) {
      query[field] = match[2];
    } else if (token) {
      words.push(token);
    }
  }
  if (words.length > 0) query.title = words.join(" ");
  return normalizeQuery(query);
}

function qualifier(key: string, value: string): string {
  if (/[\s:+"]/u.test(value)) return `${key}:"${value.replaceAll('"', '\\"')}"`;
  return `${key}:${value}`;
}

export function formatQuery(input: TextbookQuery): string {
  const query = normalizeQuery(input);
  const parts: string[] = [];
  if (query.stage) parts.push(qualifier("stage", tagFor(STAGES, query.stage)));
  if (query.subject) parts.push(qualifier("subject", tagFor(SUBJECTS, query.subject)));
  if (query.grade) parts.push(qualifier("grade", tagFor(GRADES, query.grade)));
  if (query.volume) parts.push(qualifier("volume", tagFor(VOLUMES, query.volume)));
  if (query.publisher) parts.push(qualifier("publisher", tagFor(PUBLISHERS, query.publisher)));
  if (query.title) {
    for (const word of query.title.split(/\s+/).filter(Boolean)) {
      parts.push(/[\s:+"]/u.test(word) ? `"${word.replaceAll('"', '\\"')}"` : word);
    }
  }
  return parts.join(" ");
}
