/**
 * 고등학생 공모전 크롤러
 * ------------------------------------------------------
 * 여러 공모전 포털에서 공고 목록을 수집 → 중복 제거 →
 * "고등학생 / 만 17세 이상" 참가 가능 공고만 필터링 →
 * public/data.json 과 public/index.html 을 생성합니다.
 *
 * GitHub Actions에서 30분마다 이 스크립트를 실행하면
 * 자동 업데이트되는 정적 사이트를 만들 수 있습니다.
 *
 * ⚠️ 주의: 각 사이트는 마크업이 자주 바뀝니다.
 * 아래 SOURCES의 selector는 2026-07 기준이며,
 * 사이트 개편 시 selector를 다시 확인해 수정해야 합니다.
 * robots.txt / 이용약관을 준수해 사용하세요.
 */

const axios = require("axios");
const cheerio = require("cheerio");
const fs = require("fs");
const path = require("path");

// ---------------------------------------------------------
// 1. 크롤링 대상 사이트 (국내 + 해외)
// ---------------------------------------------------------
const SOURCES = [
  {
    name: "위비티",
    url: "https://www.wevity.com/index.php?c=find&s=1&gub=2",
    listSelector: ".list li, .conts_list li",
    titleSelector: "a",
    linkSelector: "a",
    linkBase: "https://www.wevity.com",
  },
  {
    name: "씽굿",
    url: "https://www.thinkcontest.com/thinkgood/contest/list.php?tc=0",
    listSelector: ".contest_list li, li.contest",
    titleSelector: "a",
    linkSelector: "a",
    linkBase: "https://www.thinkcontest.com",
  },
  {
    name: "콘테스트코리아",
    url: "https://www.contestkorea.com/sub/list.php",
    listSelector: ".list_area li, .board_list li",
    titleSelector: "a",
    linkSelector: "a",
    linkBase: "https://www.contestkorea.com",
  },
  {
    name: "링커리어",
    url: "https://linkareer.com/list/contest",
    listSelector: "li[class*=ActivityCardListItem], .styled__CardWrapper",
    titleSelector: "a",
    linkSelector: "a",
    linkBase: "https://linkareer.com",
  },
  {
    name: "올콘",
    url: "https://www.all-con.co.kr/page/contest_list.php",
    listSelector: ".list li, table tbody tr",
    titleSelector: "a",
    linkSelector: "a",
    linkBase: "https://www.all-con.co.kr",
  },
];

// ---------------------------------------------------------
// 2. 고등학생 참가 가능 여부를 판단하는 키워드
// ---------------------------------------------------------
const INCLUDE_KEYWORDS = [
  "고등학생", "고등부", "고교생", "청소년", "중고등학생", "중.고등학생",
  "만 17세", "만17세", "17세 이상", "만 14세", "14세 이상",
  "누구나", "전국민", "일반인", "제한없음", "자격무관",
  "high school", "grade 9", "grade 10", "grade 11", "grade 12",
  "ages 14", "ages 15", "ages 16", "ages 17", "secondary school",
];

// 명확히 대학생/성인 전용이면 제외 (고등학생 언급이 없을 때만 적용)
const EXCLUDE_ONLY_KEYWORDS = [
  "대학생만", "대학(원)생만", "대학생 및 대학원생만", "재직자만",
  "undergraduate only", "college students only", "graduate students only",
];

function isHighSchoolEligible(text) {
  const t = text.toLowerCase();
  const hasInclude = INCLUDE_KEYWORDS.some((k) => t.includes(k.toLowerCase()));
  const hasExcludeOnly = EXCLUDE_ONLY_KEYWORDS.some((k) => t.includes(k.toLowerCase()));
  if (hasExcludeOnly && !hasInclude) return false;
  return hasInclude;
}

// ---------------------------------------------------------
// 3. 제목 정규화 (중복 제거용)
// ---------------------------------------------------------
function normalizeTitle(title) {
  return title
    .replace(/\[.*?\]/g, "")
    .replace(/【.*?】/g, "")
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .trim()
    .toLowerCase();
}

// ---------------------------------------------------------
// 4. 사이트별 크롤링
// ---------------------------------------------------------
async function crawlSource(source) {
  const results = [];
  try {
    const { data: html } = await axios.get(source.url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; ContestBot/1.0)" },
      timeout: 15000,
    });
    const $ = cheerio.load(html);

    $(source.listSelector).each((_, el) => {
      const titleEl = $(el).find(source.titleSelector).first();
      let title = titleEl.text().trim();
      let href = titleEl.attr("href") || "";
      if (!title || !href) return;
      if (href.startsWith("/")) href = source.linkBase + href;
      if (!href.startsWith("http")) href = source.linkBase + "/" + href;

      // 목록에 노출된 부가 텍스트(참가대상 등)까지 함께 수집해 필터링 정확도를 높임
      const context = $(el).text().replace(/\s+/g, " ").trim();

      results.push({
        source: source.name,
        title,
        url: href,
        context,
      });
    });
  } catch (err) {
    console.error(`[${source.name}] 크롤링 실패:`, err.message);
  }
  return results;
}

// ---------------------------------------------------------
// 5. 메인 실행
// ---------------------------------------------------------
async function main() {
  console.log("크롤링 시작:", new Date().toISOString());

  const all = [];
  for (const source of SOURCES) {
    const items = await crawlSource(source);
    console.log(`  - ${source.name}: ${items.length}건 수집`);
    all.push(...items);
  }

  // 5-1. 고등학생 참가 가능 필터링
  const eligible = all.filter((item) => isHighSchoolEligible(item.context));

  // 5-2. 중복 제거 (정규화된 제목 기준)
  const seen = new Set();
  const deduped = [];
  for (const item of eligible) {
    const key = normalizeTitle(item.title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(item);
  }

  console.log(`총 수집 ${all.length}건 → 고등학생 대상 ${eligible.length}건 → 중복제거 후 ${deduped.length}건`);

  const output = {
    updatedAt: new Date().toISOString(),
    count: deduped.length,
    items: deduped,
  };

  const outDir = path.join(__dirname, "..", "public");
  fs.mkdirSync(outDir, { recursive: true });
  
  // 1. 기존 json 저장 코드
  fs.writeFileSync(path.join(outDir, "data.json"), JSON.stringify(output, null, 2), "utf-8");
  console.log("data.json 저장 완료 →", path.join(outDir, "data.json"));

  // 2. 💡 [수정] 외부 fetch 통신을 제거하고, 디자인 레이아웃에 직접 데이터를 빌드하여 주입
  const htmlContent = `
<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>고등학생 공모전 자동 업데이트</title>
<link href="https://googleapis.com" rel="stylesheet">
<style>
  :root{--navy:#12213F;--card:#1E3059;--amber:#FFC24B;--ink:#EDEAE0;--dim:#9FAFCB;}
  *{box-sizing:border-box;}
  body{background:var(--navy);color:var(--ink);font-family:'Noto Sans KR',sans-serif;margin:0;padding:40px 20px;}
  .wrap{max-width:900px;margin:0 auto;}
  h1{font-family:'Big Shoulders Display';font-size:clamp(26px,7vw,36px);color:#fff;}
  body{padding:32px 16px;}
  .meta{color:var(--dim);font-size:13px;margin:10px 0 30px;}
  .item{background:var(--card);border-radius:6px;padding:16px 18px;margin-bottom:10px;transition:transform 0.2s;}
  .item:hover{transform:translateY(-2px);box-shadow:0 4px 12px rgba(0,0,0,0.2);}
  .item a{color:var(--amber);text-decoration:none;font-weight:700;font-size:16px;display:inline-block;margin-bottom:4px;}
  .item a:hover{text-decoration:underline;}
  .src{font-size:11px;color:var(--dim);}
  #status{color:var(--dim);font-size:12px;margin-top:20px;}
</style>
</head>
<body>
<div class="wrap">
  <h1>고등학생 공모전 · 자동 수집</h1>
  <div class="meta" id="meta">
    마지막 업데이트: ${new Date(output.updatedAt).toLocaleString('ko-KR', {timeZone: 'Asia/Seoul'})} · 총 ${output.count}건
  </div>
  <div id="list">
    ${output.items.map(item => `
      <div class="item">
        <a href="${item.url}" target="_blank" rel="noopener noreferrer">${item.title}</a><br>
        <span class="src">${item.source}</span>
      </div>
    `).join('')}
  </div>
  <p id="status">✓ 로컬 데이터 보안 연동 완료 (30분마다 자동 최신화)</p>
</div>
</body>
</html>
  `;

  fs.writeFileSync(path.join(outDir, "index.html"), htmlContent.trim(), "utf-8");
  console.log("index.html 저장 완료 →", path.join(outDir, "index.html"));
}

main();
  console.log("index.html 저장 완료 →", path.join(outDir, "index.html"));
}

main();
