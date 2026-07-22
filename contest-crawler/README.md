# 고등학생 공모전 자동 크롤러

국내외 공모전 포털에서 공고를 모아 **중복 제거**, **고등학생(만 17세 이상 등) 참가 가능 여부**로
필터링한 뒤, **30분마다 자동으로** 정적 웹사이트를 다시 생성합니다.

## 무료로 배포하는 방법 (GitHub Pages + Actions)

1. GitHub에 새 저장소(repository)를 만들고 이 폴더 전체를 업로드합니다.
2. 저장소 **Settings → Pages → Build and deployment → Source**를
   **GitHub Actions**로 설정합니다.
3. **Settings → Actions → General → Workflow permissions**에서
   `Read and write permissions`를 선택합니다.
4. `main` 브랜치에 커밋/푸시하면 `.github/workflows/crawl.yml`이
   30분마다 자동 실행되어 `public/data.json`을 갱신하고,
   `https://<사용자명>.github.io/<저장소명>/` 주소로 자동 배포됩니다.
5. 바로 확인하고 싶다면 저장소의 **Actions 탭 → Crawl contests every 30 minutes
   → Run workflow**를 눌러 수동 실행할 수 있습니다.

## 로컬에서 테스트하기

```bash
npm install
npm run crawl
# public/data.json 이 생성됩니다.
```

`public/index.html`을 브라우저로 열면 결과를 바로 확인할 수 있습니다.

## 커스터마이징

- `src/crawl.js`의 `SOURCES` 배열에 사이트를 추가/삭제할 수 있습니다.
  각 사이트는 마크업이 자주 바뀌므로, 크롤링이 0건으로 나오면
  브라우저 개발자도구로 최신 selector를 확인해 수정해 주세요.
- `INCLUDE_KEYWORDS` / `EXCLUDE_ONLY_KEYWORDS` 배열을 수정하면
  필터링 기준(연령, 학년 등)을 바꿀 수 있습니다.
- GitHub Actions 무료 요금제는 저장소가 **public**일 때 완전 무료입니다.
  private 저장소는 매달 제공되는 무료 실행 시간 한도 내에서 사용 가능합니다.

## 주의사항

- 각 사이트의 이용약관과 robots.txt를 확인하고, 과도한 요청으로
  서버에 부담을 주지 않도록 사용해 주세요.
- 목록 페이지에 "참가대상"이 명확히 나오지 않는 사이트는
  상세 페이지까지 들어가야 정확한 필터링이 가능합니다.
  현재 스크립트는 목록 페이지 텍스트 기준으로 필터링하므로
  일부 오탐/누락이 있을 수 있습니다.
