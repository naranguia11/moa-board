# 모아보드 (MOA BOARD) — 함께 붙이는 카드 보드

보드 주인이 보드를 만들고 링크를 나눠 주면, 링크를 받은 사람은 가입 없이 카드(이름·내용·사진·색)를 붙입니다. 붙인 카드는 그 보드를 열어 둔 모든 화면에 새로고침 없이 나타납니다. 카드는 보드 주인만 지울 수 있습니다.

사이트 주소: https://moa.naranguia.com (예전 주소 https://moa-board.naranguia11.workers.dev 도 계속 열림. `main`에 push하면 Cloudflare Workers Builds가 자동으로 다시 배포합니다)

## 구성

| 맡은 일 | 쓰는 곳 |
|---|---|
| 화면 (HTML·CSS·JS) | `public/` 폴더 → Cloudflare Workers |
| 데이터·로그인·사진·실시간 | Supabase (`supabase/schema.sql`에 테이블과 보안 규칙) |
| 코드 보관 | GitHub |

## 파일

| 파일 | 하는 일 |
|---|---|
| `public/index.html` | 첫 화면. 소개와 「보드 만들기」 버튼 |
| `public/login.html` | 이메일·비밀번호로 가입하고 로그인 |
| `public/dashboard.html` | 로그인한 사람의 보드 목록, 새 보드 만들기, 링크 복사, 로그아웃 |
| `public/board.html?id=보드id` | 보드 화면. 카드를 보고 붙인다. 보드 주인은 카드를 지운다 |
| `public/app.js` | 모든 페이지가 같이 쓰는 함수: Supabase 연결, 계정 · 보드 · 카드 · 사진 · 실시간, 알림, 시간 표시 |
| `public/style.css` | 모든 페이지의 디자인. 색과 글꼴은 맨 위 `:root`에서 바꾼다 |
| `supabase/schema.sql` | Supabase에 적용한 테이블, 보안 규칙(RLS), 실시간, 사진 저장소 설정 |
| `DEPLOY_CHECKLIST.md` | 배포 체크리스트 |

## 내 컴퓨터에서 열기

`public` 폴더를 웹 서버로 열어야 합니다 (파일을 바로 열면 로그인이 되지 않습니다).

```powershell
python -m http.server 8000 --directory public
```

그다음 `http://localhost:8000` 을 엽니다.

## 키에 대해

`public/app.js` 맨 위의 `SUPABASE_URL`과 `SUPABASE_KEY`는 공개용 값입니다. 누가 무엇을 할 수 있는지는 Supabase의 보안 규칙이 정합니다. 비밀 키(`sb_secret_...`, `service_role`)는 이 저장소 어디에도 넣지 않습니다.

## 알아 둘 한계

- 보드는 로그인한 사람만 만들 수 있고, 카드는 누구나 붙일 수 있습니다. 장난 카드는 보드 주인이 지웁니다.
- 사진은 긴 변 800px JPEG로 줄여서 올리고, 1MB가 넘으면 거절됩니다.
- 카드는 보드마다 최근 300장까지 보입니다.
- 카드를 지워도 그 카드의 사진 파일은 저장소에 남습니다.
