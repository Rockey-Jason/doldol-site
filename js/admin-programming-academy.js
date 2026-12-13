(() => {
"use strict";
const SUPABASE_URL = "https://scttowfhygcpdirrekqm.supabase.co";
const SUPABASE_KEY = "sb_publishable_-ZvJjR5oRhWxGge0l-l86g_Nv0ttZLF";
const STORE_KEY = "dori_programming_academy_v1";
const $ = (id) => document.getElementById(id);
const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const text = (value) => String(value ?? "");
const defaultDrafts = {
 html:"<main class=\"card\">\n  <p class=\"eyebrow\">MY FIRST WEB PAGE</p>\n  <h1>안녕, 개발자!</h1>\n  <p>HTML은 구조, CSS는 디자인, JavaScript는 동작을 담당해요.</p>\n  <button id=\"helloButton\">버튼 눌러 보기</button>\n  <p id=\"message\" aria-live=\"polite\"></p>\n</main>",
 css:"* { box-sizing: border-box; }\nbody {\n  margin: 0;\n  min-height: 100vh;\n  display: grid;\n  place-items: center;\n  font-family: system-ui, sans-serif;\n  background: #eef3f8;\n}\n.card {\n  width: min(420px, calc(100% - 32px));\n  padding: 28px;\n  border-radius: 22px;\n  background: white;\n  box-shadow: 0 20px 55px #20334a1c;\n}\n.eyebrow { color: #98763c; letter-spacing: .12em; font-size: 11px; }\nh1 { color: #14283e; }\nbutton { padding: 11px 16px; border: 0; border-radius: 10px; color: white; background: #246b91; cursor: pointer; }",
 js:"document.querySelector(\"#helloButton\").addEventListener(\"click\", () => {\n  document.querySelector(\"#message\").textContent = \"첫 번째 상호작용을 만들었어요!\";\n});\nconsole.log(\"웹 실습이 시작되었습니다.\");",
 python:"name = \"돌이\"\nlessons_completed = 3\n\nprint(\"안녕하세요, \" + name + \"!\")\nprint(\"완료한 강의:\", lessons_completed)\n\nfor number in range(1, 4):\n    print(\"연습 문제\", number)"
};
const DEFAULT_STATE = { theme:"dark", completed:[], completedConcepts:[], scores:[], projects:{}, notes:{}, drafts:defaultDrafts, currentLesson:"computer-files", journey:{activeGroupIndex:0,passedGroups:[],attempts:[]} };
const BANK_PAGE_SIZE = 30;
let conceptPage = 1;
let questionPage = 1;
let conceptTotal = 0;
let questionTotal = 0;
let conceptFilters = { query:"", track:"all", level:"all" };
let questionFilters = { query:"", track:"all", level:"all", pageSize:30 };
let currentQuizLabel = "평가";
let currentQuizMode = "legacy";
let state = loadState();
let supabase = null;
let toastTimer = null;
let currentView = "overview";
let currentTrack = "all";
let currentTier = null;
let currentQuestions = [];
let lastQuizResult = null;
let currentEditor = "html";
let pyodidePromise = null;
let projectFilter = "all";
let authGeneration = 0;
let authSubscription = null;
let academyUiBound = false;
let journeyViewingGroupIndex = null;
let journeyReviewConceptIndex = null;
let currentJourneyGroupIndex = 0;

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    const saved = parsed && typeof parsed === "object" ? parsed : {};
    const journey = saved.journey && typeof saved.journey === "object" ? saved.journey : {};
    return {
      ...DEFAULT_STATE, ...saved,
      completed:Array.isArray(saved.completed)?saved.completed:[],
      completedConcepts:Array.isArray(saved.completedConcepts)?saved.completedConcepts:[],
      scores:Array.isArray(saved.scores)?saved.scores:[],
      projects:saved.projects && typeof saved.projects === "object" ? saved.projects : {},
      notes:saved.notes && typeof saved.notes === "object" ? saved.notes : {},
      drafts:{...defaultDrafts,...(saved.drafts||{})},
      journey:{
        activeGroupIndex:Number.isInteger(journey.activeGroupIndex) && journey.activeGroupIndex >= 0 ? journey.activeGroupIndex : 0,
        passedGroups:Array.isArray(journey.passedGroups) ? [...new Set(journey.passedGroups.filter(value=>typeof value==="string"))] : [],
        attempts:Array.isArray(journey.attempts) ? journey.attempts.slice(-500) : []
      }
    };
  } catch (_) { return structuredCloneSafe(DEFAULT_STATE); }
}
function structuredCloneSafe(value) {
  try { return JSON.parse(JSON.stringify(value)); } catch (_) { return value; }
}
function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (error) { toast("저장 공간을 사용할 수 없어 진행 기록을 저장하지 못했어요."); console.warn(error); }
  updateProgress();
}
function toast(message) {
  const node = $("academyToast");
  node.textContent = message;
  node.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove("show"), 3000);
}
function L(id,title,track,level,time,summary,concept,when,example,practice,pitfall) {
  return { id,title,track,level,time,summary,concept,when,example,practice,pitfall };
}
const TRACKS = [
  {id:"foundation",name:"컴퓨터와 웹의 기초",icon:"⌂",countLabel:"START HERE",description:"컴퓨터, 파일, 인터넷, 브라우저와 개발 도구의 역할을 이해합니다.",color:"rgba(131,199,234,.13)"},
  {id:"html",name:"HTML · 웹 문서",icon:"▤",countLabel:"STRUCTURE",description:"의미 있는 문서 구조와 링크, 이미지, 입력 양식을 설계합니다.",color:"rgba(227,197,127,.12)"},
  {id:"css",name:"CSS · 디자인과 레이아웃",icon:"◈",countLabel:"VISUAL",description:"색상, 타이포그래피, 배치, 반응형 디자인과 모션을 익힙니다.",color:"rgba(159,151,221,.13)"},
  {id:"javascript",name:"JavaScript · 웹 동작",icon:"⌘",countLabel:"INTERACTION",description:"변수부터 비동기 통신, 브라우저 API와 데이터 저장까지 배웁니다.",color:"rgba(227,197,127,.12)"},
  {id:"python",name:"Python · 자동화와 응용",icon:"Py",countLabel:"GENERAL PURPOSE",description:"읽기 쉬운 문법으로 문제 해결, 데이터 처리와 프로그램 구조를 만듭니다.",color:"rgba(131,199,234,.13)"},
  {id:"algorithm",name:"알고리즘과 컴퓨터 과학",icon:"∑",countLabel:"THINKING",description:"문제를 작은 단계로 나누고 자료구조와 효율성을 판단합니다.",color:"rgba(142,214,189,.13)"},
  {id:"database",name:"데이터베이스와 인증",icon:"▦",countLabel:"DATA",description:"SQL, 데이터 모델링, 인덱스, 계정과 서버 권한의 원리를 이해합니다.",color:"rgba(227,197,127,.1)"},
  {id:"tooling",name:"개발 도구와 프레임워크",icon:"⚙",countLabel:"WORKFLOW",description:"Git, 브라우저 개발자 도구, TypeScript와 React의 기본 구조를 익힙니다.",color:"rgba(131,199,234,.12)"},
  {id:"backend",name:"서버와 API 설계",icon:"⇄",countLabel:"BACKEND",description:"HTTP, REST API, 서버 처리와 안전한 입력 검증을 공부합니다.",color:"rgba(142,214,189,.12)"},
  {id:"quality",name:"품질 · 성능 · 배포",icon:"✓",countLabel:"ENGINEERING",description:"테스트, 접근성, 성능, 배포와 유지보수 가능한 구조를 만듭니다.",color:"rgba(227,197,127,.12)"},
  {id:"game",name:"게임 프로그래밍",icon:"✧",countLabel:"GAME DEV",description:"게임 루프, 입력, 상태, 충돌, Canvas 그래픽의 기초를 학습합니다.",color:"rgba(159,151,221,.13)"}
];
const LESSONS = [
 L("computer-files","컴퓨터·파일·코드란 무엇일까?","foundation","입문",15,"컴퓨터가 명령을 처리하는 방식과 파일·폴더·프로그램의 관계를 배웁니다.","컴퓨터는 입력을 받아 메모리와 프로세서를 이용해 명령을 처리하고 결과를 출력합니다. 코드는 사람이 컴퓨터에 원하는 작업을 표현한 명령의 집합입니다. HTML 파일은 문서, CSS 파일은 표현, JavaScript와 Python 파일은 실행할 수 있는 프로그램의 재료가 됩니다. 확장자만으로 파일의 모든 성격이 결정되는 것은 아니지만, 개발 도구가 파일을 이해하는 데 중요한 힌트를 줍니다.","새 프로젝트를 시작할 때 폴더와 파일을 먼저 정리합니다. 이미지·코드·문서의 역할을 나누면 기능이 늘어나도 관리하기 쉬워집니다.","my-first-site/\n  index.html\n  css/\n    style.css\n  js/\n    app.js\n  assets/\n    logo.svg","Windows 파일 탐색기에서 my-first-site 폴더를 만들고, index.html·css·js·assets 폴더가 어떤 역할을 할지 직접 설명해 보세요.","파일 이름을 무작정 바꾸거나 파일을 한 폴더에 몰아 넣으면 경로 오류와 유지보수 문제가 생깁니다."),
 L("web-map","인터넷과 웹사이트는 어떻게 연결될까?","foundation","입문",18,"브라우저, 서버, DNS, HTTP 요청과 응답의 큰 흐름을 이해합니다.","브라우저는 주소를 해석하고 필요한 서버에 요청을 보냅니다. DNS는 사람이 읽는 도메인 이름을 네트워크 주소로 찾도록 돕습니다. 서버는 요청을 처리해 HTML, CSS, JavaScript, 이미지 또는 JSON 응답을 돌려줍니다. 브라우저는 받은 파일을 해석하고 화면을 구성합니다. 인터넷은 연결된 네트워크의 기반이고, 웹은 그 위에서 동작하는 서비스 중 하나입니다.","페이지가 느리거나 이미지가 안 보일 때 브라우저 문제인지, 서버 응답 문제인지, 파일 주소 문제인지 분리해서 확인합니다.","브라우저 주소 입력 → DNS 조회 → 서버에 HTTP 요청 → 서버 응답 → 브라우저가 HTML/CSS/JS 해석","개발자 도구 Network 탭에서 페이지를 새로고침하고 HTML·CSS·이미지 요청의 상태 코드를 찾아보세요.","인터넷과 웹을 같은 뜻으로 생각하면 통신, 호스팅, 웹 표준의 역할을 구분하기 어렵습니다."),
 L("editor-workflow","Windows 개발 환경과 VS Code 작업 흐름","foundation","입문",16,"코드 편집기, 터미널, 브라우저, 프로젝트 폴더를 연결하는 방법을 배웁니다.","코드 편집기는 소스 파일을 읽고 수정하는 도구이고, 터미널은 명령을 입력해 프로그램과 도구를 실행하는 공간입니다. 브라우저는 결과를 확인하는 실행 환경입니다. 세 도구를 함께 쓰면 작성→실행→관찰→수정의 반복이 자연스러워집니다.","새 프로젝트는 전용 폴더를 만들고 편집기에서 폴더 전체를 엽니다. 파일 하나만 열면 상대 경로와 프로젝트 구조를 놓치기 쉽습니다.","1) 프로젝트 폴더 생성  2) VS Code에서 폴더 열기  3) index.html 생성  4) 브라우저에서 열기  5) 저장 후 새로고침","index.html을 만들고 h1 제목을 작성한 다음 브라우저에서 실제 화면을 확인하세요.","코드를 저장하지 않고 실행하거나, 다른 폴더에서 명령을 실행하면 수정한 내용이 반영되지 않은 것처럼 보일 수 있습니다."),
 L("terminal-basics","터미널과 Windows PowerShell 첫걸음","foundation","초급",18,"경로 이동, 파일 목록, 폴더 생성, 개발 명령 실행의 기본을 익힙니다.","터미널은 명령어로 파일 시스템과 프로그램을 다루는 인터페이스입니다. PowerShell은 Windows에서 널리 사용하는 명령 셸입니다. 명령을 이해하면 개발 서버 실행, 패키지 설치, Git 작업, 자동화가 훨씬 빨라집니다.","반복 작업을 자동화하거나 도구가 요구하는 명령을 실행할 때 터미널을 사용합니다. 명령을 복사해 실행하기 전에는 현재 폴더와 명령의 영향을 읽어야 합니다.","pwd  # 현재 폴더 확인\nGet-ChildItem  # 파일 목록\nNew-Item -ItemType Directory practice  # 폴더 생성\nSet-Location practice  # 폴더 이동","PowerShell에서 현재 폴더를 확인하고 practice 폴더를 만들어 이동한 뒤 파일 목록을 출력하세요.","모르는 명령을 무작정 관리자 권한으로 실행하지 마세요. 먼저 명령이 무엇을 바꾸는지 확인하는 습관이 중요합니다."),
 L("html-structure","HTML 문서의 뼈대 만들기","html","입문",18,"DOCTYPE, html, head, body, 제목과 문단을 구분합니다.","HTML은 화면의 의미와 구조를 표시하는 마크업 언어입니다. 브라우저는 태그를 읽어 문서 트리를 구성합니다. head에는 제목·문자 인코딩·메타데이터·스타일 링크 같은 문서 정보를 두고, body에는 사용자에게 보여 줄 내용을 둡니다. HTML 태그는 단순히 크게 보이게 하는 장식이 아니라 요소의 의미를 표현합니다.","새 웹 페이지의 첫 파일을 만들 때 올바른 문서 구조부터 작성합니다. 언어와 문자 인코딩을 지정하면 접근성과 문자 표시 안정성이 좋아집니다.","<!doctype html>\n<html lang=\"ko\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>나의 첫 웹사이트</title>\n</head>\n<body>\n  <h1>안녕하세요!</h1>\n  <p>첫 번째 웹 페이지입니다.</p>\n</body>\n</html>","코드 실습실의 HTML 예제를 열어 제목과 문단을 바꾸고 실행 결과를 확인하세요.","head와 body를 섞거나 닫는 태그를 빠뜨리면 문서 구조가 예상과 다르게 해석될 수 있습니다."),
 L("semantic-html","시맨틱 HTML과 올바른 요소 선택","html","초급",20,"header, nav, main, section, article, footer 등 의미 있는 요소를 배웁니다.","시맨틱 요소는 콘텐츠의 역할을 이름으로 표현합니다. main은 페이지의 중심 내용, nav는 주요 내비게이션, article은 독립적으로 재사용할 수 있는 콘텐츠, section은 주제별 묶음에 적합합니다. 의미가 맞는 요소를 선택하면 브라우저·검색 엔진·보조 기술이 문서를 이해하기 쉬워집니다.","기사, 대시보드, 설정 페이지처럼 내용이 많은 화면을 설계할 때 먼저 문서 구조를 의미 단위로 나눕니다.","<header>사이트 이름과 상단 영역</header>\n<nav aria-label=\"주요 메뉴\">메뉴 링크</nav>\n<main>\n  <article>\n    <h1>오늘의 개발 기록</h1>\n    <p>배운 내용을 정리합니다.</p>\n  </article>\n</main>\n<footer>저작권 정보</footer>","가상의 뉴스 페이지를 header, nav, main, article, footer로 나눠 각 영역의 역할을 적어 보세요.","모든 영역을 div만으로 만들거나 제목 단계를 디자인 크기만으로 선택하지 마세요."),
 L("links-media","링크·이미지·목록과 파일 경로","html","초급",17,"상대 경로와 절대 경로, 링크 보안, 이미지 대체 텍스트를 이해합니다.","a 요소는 다른 페이지나 문서 위치로 이동하고 img 요소는 이미지를 표시합니다. 상대 경로는 현재 파일 위치를 기준으로 계산하고, 절대 URL은 전체 주소를 사용합니다. alt 텍스트는 이미지를 볼 수 없는 상황에서 정보의 목적을 전달합니다. 파일 경로는 철자와 대소문자, 폴더 위치가 정확해야 합니다.","사이트 안에서 페이지를 연결할 때는 사이트 상대 경로를 쓰고, 외부 사이트를 연결할 때는 목적과 새 창 동작을 명확히 합니다.","<a href=\"./about.html\">소개 페이지</a>\n<img src=\"./assets/dori.png\" alt=\"웰시코기 인형 돌이\">\n<ul><li>HTML</li><li>CSS</li><li>JavaScript</li></ul>","assets 폴더에 이미지를 넣고 HTML에서 상대 경로로 연결해 보세요. 이미지가 없을 때 alt 문구가 의미를 갖는지도 확인하세요.","이미지에 alt를 비워 두거나 파일 경로를 추측하면 접근성과 배포 안정성이 떨어집니다."),
 L("forms-accessibility","폼·입력·접근성 기초","html","중급",23,"label, input, button, required, fieldset과 키보드 접근성을 학습합니다.","폼은 사용자가 정보를 입력해 서비스에 전달하는 방법입니다. label의 for 값과 input의 id를 연결하면 입력 목적을 보조 기술에 전달할 수 있습니다. 입력 타입과 required, minlength, pattern 같은 제약은 사용자의 실수를 줄이지만 서버 검증을 대신하지는 않습니다.","회원가입, 검색, 설정 변경, 의견 제출 등 사용자 입력이 필요한 모든 화면에서 폼과 접근성을 함께 설계합니다.","<form>\n  <label for=\"nickname\">닉네임</label>\n  <input id=\"nickname\" name=\"nickname\" required minlength=\"2\">\n  <button type=\"submit\">저장</button>\n</form>","이름과 이메일 입력 폼을 만들고 모든 입력에 label을 연결한 뒤 키보드만으로 사용할 수 있는지 점검하세요.","placeholder는 label의 대체물이 아닙니다. 브라우저 검증도 서버의 권한·데이터 검증을 대신하지 못합니다."),
 L("css-cascade","CSS 선택자·상속·캐스케이드","css","입문",20,"선택자, 선언, 상속, 우선순위와 CSS 파일 연결을 이해합니다.","CSS는 HTML 요소가 어떻게 보일지 규칙을 정의하는 스타일시트 언어입니다. 선택자는 적용 대상을 고르고, 선언은 속성과 값을 지정합니다. 여러 규칙이 충돌하면 출처, 중요도, 명시도, 선언 순서 같은 캐스케이드 규칙으로 최종 값이 결정됩니다.","공통 버튼이나 카드의 디자인을 여러 페이지에서 일관되게 적용할 때 CSS 규칙을 구조화합니다.",".card { padding: 20px; border-radius: 16px; }\n.card h2 { color: #245b7a; }\n#main-card { max-width: 720px; }","같은 요소에 태그, 클래스, 아이디 선택자를 적용하고 어떤 색상이 최종 적용되는지 개발자 도구에서 비교하세요.","무조건 id 선택자나 !important를 늘리면 나중에 스타일 변경이 어려워집니다."),
 L("css-box-model","박스 모델과 크기 계산","css","초급",18,"content, padding, border, margin과 box-sizing을 이해합니다.","브라우저는 대부분의 요소를 사각형 박스로 배치합니다. content는 실제 내용 영역, padding은 안쪽 여백, border는 테두리, margin은 바깥 여백입니다. 기본 content-box에서는 지정한 width에 padding과 border가 더해질 수 있습니다. border-box를 사용하면 지정한 크기에 padding과 border가 포함되어 레이아웃 계산이 쉬워집니다.","카드, 버튼, 입력창의 실제 크기를 정확하게 맞추거나 화면 넘침을 해결할 때 박스 모델을 확인합니다.","* { box-sizing: border-box; }\n.card { width: 320px; padding: 24px; border: 1px solid #ccd5df; margin: 16px; }","카드의 width와 padding을 바꿔 보며 실제 너비가 어떻게 변하는지 확인하세요.","margin과 padding을 같은 것으로 생각하거나 음수 여백으로 모든 배치 문제를 감추지 마세요."),
 L("flex-layout","Flexbox로 정렬과 간격 만들기","css","초급",22,"주축·교차축, justify-content, align-items, gap과 flex-wrap을 배웁니다.","Flexbox는 한 방향을 중심으로 요소를 정렬하는 레이아웃 모델입니다. flex-direction이 주축의 방향을 정하고 justify-content는 주축 정렬, align-items는 교차축 정렬을 담당합니다. gap은 항목 사이 간격을 일관되게 유지합니다.","상단 바, 버튼 묶음, 카드 안의 제목과 아이콘, 간단한 행·열 배치처럼 한 축의 정렬이 중심일 때 사용합니다.",".toolbar { display:flex; align-items:center; justify-content:space-between; gap:12px; }\n.actions { display:flex; flex-wrap:wrap; gap:8px; }","세 개의 버튼을 한 줄로 정렬하고 화면이 좁아졌을 때 다음 줄로 자연스럽게 이동하도록 만드세요.","모든 레이아웃에 absolute positioning을 쓰면 콘텐츠 길이와 화면 크기에 따라 쉽게 겹칩니다."),
 L("grid-layout","CSS Grid로 복잡한 화면 배치","css","중급",24,"행과 열, grid-template-columns, minmax, repeat와 영역 배치를 학습합니다.","Grid는 두 방향의 행과 열을 함께 설계할 때 강력한 레이아웃 모델입니다. repeat과 minmax를 조합하면 화면에 맞춰 열 수와 크기를 유연하게 조정할 수 있습니다. 콘텐츠의 크기를 기준으로 최소·최대 폭을 설정하면 긴 텍스트나 작은 화면에서도 배치가 안정적입니다.","대시보드, 사진 격자, 카드 목록, 좌측 메뉴와 본문이 있는 학습 화면처럼 2차원 구조가 필요할 때 사용합니다.",".cards { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:16px; }","카드 6개를 Grid로 배치하고 브라우저 폭을 줄이며 열 수가 자연스럽게 바뀌는지 확인하세요.","고정 폭 열만 사용하면 모바일에서 가로 스크롤이 생길 수 있습니다."),
 L("responsive-design","반응형 웹과 모바일 우선 설계","css","중급",24,"뷰포트, 미디어 쿼리, 유연한 단위와 콘텐츠 기반 레이아웃을 배웁니다.","반응형 디자인은 특정 기기 크기에만 맞추는 작업이 아닙니다. 콘텐츠와 기능이 다양한 화면에서 읽히고 조작되도록 레이아웃이 적응하는 방식입니다. %, rem, min(), max(), clamp(), Grid의 auto-fit과 미디어 쿼리를 조합하면 크기를 유연하게 설계할 수 있습니다.","PC와 모바일에서 같은 서비스를 제공하거나, 휴대폰 회전·태블릿·작은 창에서도 핵심 기능을 유지해야 할 때 필요합니다.",".page { width:min(1100px, calc(100% - 32px)); margin-inline:auto; }\nh1 { font-size:clamp(28px, 5vw, 48px); }\n@media (max-width:640px) { .sidebar { position:static; } }","실습실 결과 화면을 좁은 모바일 폭으로 바꾸고 가로 스크롤, 잘린 글자, 너무 작은 버튼이 없는지 검사하세요.","특정 기종 이름만 기준으로 삼거나 데스크톱 화면을 그대로 축소하면 조작성이 나빠집니다."),
 L("css-motion","CSS 전환·애니메이션과 모션 접근성","css","중급",18,"transition, transform, keyframes와 reduced-motion 설정을 이해합니다.","transition은 상태 변화가 일어날 때 속성을 부드럽게 보간합니다. keyframes 애니메이션은 여러 시점의 동작을 정의합니다. transform과 opacity 중심의 움직임은 레이아웃을 매번 다시 계산하는 속성보다 부담이 적은 경우가 많습니다. 모션을 줄이려는 사용자를 위해 prefers-reduced-motion을 존중해야 합니다.","버튼 피드백, 화면 전환, 로딩 상태와 의미 있는 강조에 사용합니다. 장식 애니메이션은 콘텐츠를 방해하지 않을 정도로 절제합니다.",".card { transition: transform .2s ease, box-shadow .2s ease; }\n.card:hover { transform: translateY(-3px); }\n@media (prefers-reduced-motion: reduce) { * { animation:none!important; transition:none!important; } }","카드에 hover 전환을 만들고 reduced-motion 설정이 켜졌을 때 애니메이션이 줄어드는지 확인하세요.","깜빡임과 과도한 움직임은 피하고, 모든 상태를 색상만으로 전달하지 마세요."),
 L("js-values","JavaScript 변수와 데이터 타입","javascript","입문",20,"let, const, 문자열, 숫자, 불리언, null, undefined와 객체 참조를 배웁니다.","JavaScript는 웹 브라우저와 서버에서 실행되는 범용 프로그래밍 언어입니다. 변수는 값을 가리키는 이름입니다. const는 변수 이름에 다른 값을 다시 할당하지 않겠다는 뜻이고, let은 재할당이 필요한 값에 사용합니다. 객체와 배열은 여러 값을 묶어 표현하며 원시 값과 참조 값의 동작 방식이 다릅니다.","사용자 이름, 점수, 버튼 상태, 서버 응답처럼 프로그램에서 다룰 정보를 이름 붙여 관리할 때 필요합니다.","const name = \"Dori\";\nlet score = 0;\nconst isAdmin = true;\nscore = score + 10;\nconsole.log(name, score, isAdmin);","문자열·숫자·불리언 변수를 각각 만들고 값의 타입을 typeof로 출력해 보세요.","var를 무조건 사용하거나 숫자처럼 보이는 문자열을 자동으로 숫자라고 가정하지 마세요."),
 L("js-control-flow","조건문과 반복문으로 흐름 제어","javascript","초급",20,"if, else, switch, for, while, break와 조건식의 역할을 배웁니다.","조건문은 참·거짓에 따라 실행할 코드를 고르고, 반복문은 일정 조건을 만족하는 동안 작업을 반복합니다. 비교 연산과 논리 연산을 읽기 쉽게 작성하면 예기치 않은 분기를 줄일 수 있습니다. 반복문에는 종료 조건이 반드시 있어야 합니다.","로그인 상태에 따라 화면을 보여 주거나, 목록을 순회하거나, 게임의 라운드 단계를 처리할 때 사용합니다.","const level = 5;\nif (level >= 10) {\n  console.log(\"관리자\");\n} else {\n  console.log(\"일반 계정\");\n}\nfor (let i = 1; i <= 3; i++) console.log(i);","점수에 따라 등급을 정하는 if / else if / else 문을 작성하세요.","조건의 순서를 잘못 두면 더 넓은 조건이 먼저 참이 되어 아래 분기에 도달하지 못할 수 있습니다."),
 L("js-functions","함수·매개변수·반환값과 스코프","javascript","초급",24,"함수 선언, 화살표 함수, 매개변수, return, 스코프와 순수 함수의 개념을 배웁니다.","함수는 이름이 있는 작업 단위입니다. 매개변수는 입력, return은 결과를 전달합니다. 함수로 작업을 나누면 같은 코드를 반복하지 않고 테스트하기 쉬워집니다. 스코프는 변수를 사용할 수 있는 범위이며, 함수 안에서 만든 지역 변수는 바깥에서 직접 접근할 수 없습니다.","가격 계산, 입력 검증, 화면 렌더링처럼 역할이 분명한 작업을 독립적으로 만들 때 사용합니다.","function add(a, b) {\n  return a + b;\n}\nconst total = add(12, 8);\nconsole.log(total);","두 숫자를 받아 평균을 반환하는 함수와 범위가 올바른지 확인하는 함수를 작성하세요.","화면 변경, 데이터 조회, 입력 검증을 하나의 거대한 함수에 몰아 넣지 마세요."),
 L("js-arrays-objects","배열과 객체로 데이터를 모델링하기","javascript","중급",25,"배열 메서드와 객체 속성, 구조 분해, map·filter·find를 학습합니다.","배열은 순서가 있는 값의 모음이고 객체는 이름이 붙은 속성의 모음입니다. 실제 앱의 사용자, 게임 캐릭터, 상품, 게시글은 객체로 표현하고 여러 항목은 배열로 관리합니다. map은 변환, filter는 조건에 맞는 항목 선택, find는 첫 항목 검색에 적합합니다.","API 응답을 화면 카드로 바꾸거나, 목록에서 검색하고, 설정값을 구조화할 때 사용합니다.","const users = [{name:\"Dori\", level:10}, {name:\"Mio\", level:2}];\nconst admins = users.filter(user => user.level >= 10);\nconst names = users.map(user => user.name);\nconsole.log(admins, names);","객체 5개로 구성된 과목 목록에서 난이도가 '고급'인 과목만 추려 제목 배열을 만들어 보세요.","배열 인덱스가 0부터 시작한다는 점과 존재하지 않는 속성에 접근할 때의 결과를 확인하세요."),
 L("js-dom-events","DOM과 이벤트로 웹 페이지 조작하기","javascript","중급",25,"DOM 선택, textContent, classList, addEventListener와 이벤트 흐름을 배웁니다.","브라우저는 HTML 문서를 DOM이라는 객체 트리로 표현합니다. JavaScript는 DOM 노드를 선택해 내용과 속성을 바꾸고 이벤트를 구독해 사용자 행동에 반응할 수 있습니다. 이벤트 리스너를 사용하면 HTML과 동작 코드를 분리할 수 있습니다. 사용자 입력 문자열을 HTML로 삽입하는 대신 textContent를 쓰면 의도하지 않은 마크업 해석을 줄일 수 있습니다.","버튼 클릭, 검색어 입력, 메뉴 열기, 탭 이동, 폼 제출 등 사용자와 화면이 상호작용할 때 사용합니다.","const button = document.querySelector(\"#save\");\nbutton.addEventListener(\"click\", () => {\n  document.querySelector(\"#status\").textContent = \"저장 완료\";\n});","버튼을 누르면 숫자가 1씩 증가하는 카운터를 만들고 화면의 문구가 갱신되도록 하세요.","onclick 속성만 계속 늘리거나 사용자가 입력한 문자열을 검증 없이 innerHTML에 넣지 마세요."),
 L("js-async","비동기 JavaScript와 Promise·async/await","javascript","고급",28,"비동기 작업, Promise 상태, await, 오류 처리와 로딩 상태를 배웁니다.","네트워크 요청과 파일 처리처럼 결과가 바로 오지 않는 작업은 비동기로 다룹니다. Promise는 미래에 완료될 작업의 결과를 나타냅니다. async 함수는 Promise를 반환하고 await는 해당 작업이 끝날 때까지 그 함수의 흐름을 잠시 멈춥니다. try/catch/finally로 오류와 정리 작업을 분리할 수 있습니다.","API 호출, 로그인 확인, 데이터베이스 조회, 파일 업로드 등 대기 시간이 있는 모든 작업에서 사용합니다.","async function loadProfile() {\n  try {\n    const response = await fetch(\"/profile.json\");\n    if (!response.ok) throw new Error(\"요청 실패\");\n    return await response.json();\n  } catch (error) {\n    console.error(error);\n  }\n}","실습실의 코드 결과에 Promise가 끝난 뒤 문구를 표시하도록 코드를 작성하고 실패 처리도 추가하세요.","응답 완료 전에 화면을 성공으로 바꾸거나, 오류를 숨기고 무한 로딩 상태로 남기지 마세요."),
 L("js-modules-storage","모듈·JSON·브라우저 저장소","javascript","고급",26,"ES modules, import/export, JSON 직렬화와 localStorage의 특성을 익힙니다.","모듈은 기능을 파일 단위로 나누고 import와 export로 필요한 기능을 공유합니다. JSON은 데이터를 교환하기 위한 텍스트 형식입니다. localStorage는 같은 사이트의 브라우저에 문자열 값을 저장하므로 객체는 JSON.stringify로 변환하고 읽을 때 JSON.parse로 복원합니다. 저장소는 사용자가 지울 수 있고 민감한 토큰이나 비밀 키를 보관하는 장소가 아닙니다.","테마 설정, 임시 학습 진도, 최근 검색어, 사용자 편의 설정 등 민감하지 않은 브라우저 상태를 보존할 때 사용합니다.","const settings = { theme:\"dark\", fontScale:1 };\nlocalStorage.setItem(\"settings\", JSON.stringify(settings));\nconst saved = JSON.parse(localStorage.getItem(\"settings\") || \"{}\");\nconsole.log(saved.theme);","밝은 모드·어두운 모드 설정을 localStorage에 저장해 새로고침 후에도 유지하세요.","localStorage에는 문자열만 저장됩니다. 비밀번호나 서비스 비밀 키를 저장하면 안 됩니다."),
 L("py-first","Python 첫 프로그램과 기본 문법","python","입문",18,"들여쓰기, print, 변수, 문자열과 숫자 연산을 익힙니다.","Python은 문법이 비교적 간결한 범용 프로그래밍 언어입니다. 코드 블록은 중괄호 대신 들여쓰기로 구분합니다. print는 값을 화면에 출력하고 변수는 데이터를 이름으로 다룹니다. Python은 자동 형 변환이 모든 상황에서 일어나지 않으므로 입력값의 타입과 변환을 명시해야 합니다.","작업 자동화, 데이터 정리, 간단한 서버, 과학·교육용 프로그램 등 다양한 작업을 시작할 때 적합합니다.","name = \"Dori\"\ncount = 3\nprint(\"Hello\", name)\nprint(\"다음 단계까지\", count, \"개\")","자기 이름과 좋아하는 개발 분야를 변수에 저장하고 print로 소개 문장을 출력하세요.","들여쓰기가 섞이거나 문자열과 숫자를 구분하지 않으면 오류가 납니다."),
 L("py-control","Python 조건문과 반복문","python","초급",20,"if, elif, else, for, while, range와 비교 연산을 배웁니다.","조건문은 프로그램이 상황에 맞게 다른 작업을 하도록 합니다. for는 목록이나 범위의 항목을 하나씩 처리하고 while은 조건이 참인 동안 반복합니다. 반복이 끝나는 조건을 명확히 해 무한 반복을 피해야 합니다.","점수 평가, 파일 목록 처리, 데이터 변환, 게임의 단계 판단처럼 같은 규칙을 여러 값에 적용할 때 사용합니다.","score = 82\nif score >= 90:\n    grade = \"A\"\nelif score >= 80:\n    grade = \"B\"\nelse:\n    grade = \"C\"\nprint(grade)","1부터 20까지 숫자 중 짝수만 출력하는 반복문을 만들어 보세요.","elif의 순서와 while문의 종료 조건을 명확하게 확인하세요."),
 L("py-collections","Python 리스트·딕셔너리·집합","python","중급",24,"list, tuple, dict, set의 특징과 데이터 순회 방법을 배웁니다.","리스트는 순서가 있고 수정할 수 있는 모음, 튜플은 생성 후 바꾸지 않는 순서 있는 모음, 딕셔너리는 키와 값의 대응 관계, 집합은 중복 없는 값의 모음입니다. 어떤 자료구조를 선택하느냐에 따라 코드의 의미와 검색 비용이 달라집니다.","사용자 목록, 아이템 인벤토리, 설정, 중복 제거, 빠른 키 기반 조회 등 데이터 형태에 맞춰 선택합니다.","inventory = {\"wood\": 12, \"stone\": 7}\ninventory[\"wood\"] += 3\nunique_tags = set([\"web\", \"python\", \"web\"])\nprint(inventory, unique_tags)","아이템 이름을 키로, 개수를 값으로 하는 딕셔너리를 만들고 특정 아이템을 추가·제거하세요.","목록의 순서가 중요한지, 중복을 허용하는지, 이름으로 빠르게 찾을지 먼저 판단하세요."),
 L("py-functions-errors","Python 함수·모듈·예외와 파일","python","고급",27,"def, return, import, try/except, with와 파일 처리를 이해합니다.","함수는 반복 가능한 작업을 이름으로 묶습니다. 모듈은 관련 함수와 데이터를 파일 단위로 정리합니다. 예외 처리는 예상 가능한 실패를 명확하게 다루며, with는 파일처럼 닫아야 하는 자원을 안전하게 정리하는 패턴입니다.","반복되는 데이터 변환을 함수로 만들거나 설정 파일과 결과 보고서를 읽고 쓸 때 사용합니다.","from pathlib import Path\n\npath = Path(\"notes.txt\")\ntry:\n    with path.open(\"w\", encoding=\"utf-8\") as file:\n        file.write(\"오늘 배운 내용\")\nexcept OSError as error:\n    print(\"파일 작업 실패:\", error)","숫자를 입력받아 정수로 바꾸고 잘못된 입력이 오면 친절한 안내를 출력하는 함수를 작성하세요.","예외를 전부 무시하거나 파일을 열고 닫는 정리 작업을 빠뜨리지 마세요."),
 L("py-oop","Python 클래스와 객체지향 설계","python","고급",28,"클래스, 인스턴스, 속성, 메서드, 상속과 합성의 차이를 배웁니다.","클래스는 객체의 데이터와 동작을 함께 정의하는 설계도입니다. 인스턴스는 그 설계도로 만든 개별 객체입니다. 상속은 공통 동작을 확장하는 방법이지만, 모든 중복을 상속으로 해결할 필요는 없습니다. 객체끼리 역할을 나누고 합성으로 연결하면 변경에 유연한 구조가 되는 경우가 많습니다.","캐릭터, 아이템, 주문, 사용자처럼 상태와 동작이 함께 존재하는 개념을 모델링할 때 사용합니다.","class Character:\n    def __init__(self, name, hp):\n        self.name = name\n        self.hp = hp\n\n    def heal(self, amount):\n        self.hp += amount\n\nhero = Character(\"Dori\", 100)\nhero.heal(10)\nprint(hero.hp)","이름과 점수를 가진 Student 클래스를 만들고 점수 추가 메서드를 구현하세요.","처음부터 지나치게 많은 클래스를 만들지 말고, 실제로 함께 바뀌는 데이터와 동작인지 확인하세요."),
 L("algorithm-thinking","문제를 작은 단계로 분해하기","algorithm","입문",18,"요구사항, 입력, 처리, 출력, 예외 조건을 정의하는 습관을 배웁니다.","프로그래밍은 문법을 많이 아는 것보다 문제를 정확히 정의하는 데서 시작합니다. 먼저 필요한 입력과 원하는 출력, 반드시 지켜야 할 규칙을 적습니다. 큰 작업은 독립적인 작은 작업으로 나누고, 각 작업이 맞게 동작하는지 확인합니다.","돌이사이트의 새 기능이나 게임 시스템을 개발하기 전에 무엇을 만들고 무엇을 만들지 않을지 정할 때 사용합니다.","입력: 상품 가격과 수량\n처리: 가격 × 수량\n출력: 총액\n예외: 가격·수량이 음수이면 거부","일일 미션 기능을 입력·처리·출력과 예외 조건으로 나눠 5단계 설계 메모를 작성하세요.","바로 코딩부터 시작하면 빠뜨린 조건과 중복 작업이 늘어납니다."),
 L("complexity","알고리즘 시간·공간 복잡도","algorithm","고급",24,"Big O 표기법과 입력 크기에 따른 성능 차이를 이해합니다.","복잡도는 입력의 크기가 커질 때 작업량이나 메모리 사용량이 어떻게 증가하는지 설명합니다. O(1)은 입력 크기에 거의 영향받지 않는 작업, O(n)은 항목 수에 비례하는 작업, O(n²)은 두 겹 반복처럼 빠르게 커질 수 있는 작업을 나타냅니다. Big O는 정확한 실행 시간을 말하는 것이 아니라 증가 경향을 표현합니다.","대량의 사용자 목록, 검색, 정렬, 게임의 프레임 업데이트처럼 반복 작업이 많아질 때 구조를 비교합니다.","// O(n): 한 번 순회\nfor (const item of items) {\n  process(item);\n}\n// O(n²): 모든 쌍 비교\nfor (const a of items) for (const b of items) compare(a,b);","목록에서 중복값을 찾는 이중 반복 방식과 Set을 이용한 방식을 비교해 작업량을 설명하세요.","입력 크기와 실제 병목을 확인하지 않고 성능 최적화만 추측해서 하지 마세요."),
 L("data-structures","스택·큐·맵·트리와 자료구조 선택","algorithm","고급",26,"자료를 저장하고 찾고 처리하는 기본 구조를 비교합니다.","자료구조는 데이터를 어떤 관계와 순서로 저장할지 정하는 방법입니다. 스택은 마지막에 넣은 값을 먼저 꺼내고, 큐는 먼저 넣은 값을 먼저 꺼냅니다. Map은 키와 값을 연결하고, 트리는 계층 구조를 표현합니다. 구조를 고르면 가능한 연산과 성능 특성이 달라집니다.","실행 취소, 작업 대기열, 사용자별 조회, 파일 시스템, 메뉴 구조 등 요구되는 연산에 맞춰 선택합니다.","const queue = [];\nqueue.push(\"작업 A\");\nqueue.push(\"작업 B\");\nconst next = queue.shift();\nconst scores = new Map([[\"Dori\", 100]]);","최근 실행 취소 기능은 스택, 접수 순서대로 처리하는 기능은 큐로 모델링해 보세요.","데이터의 실제 사용 패턴보다 유행하는 구조를 먼저 선택하지 마세요."),
 L("recursion","재귀 함수와 종료 조건","algorithm","고급",22,"문제가 자기 자신을 더 작은 문제로 나누는 경우와 재귀의 종료 조건을 배웁니다.","재귀는 함수가 자신을 다시 호출하는 방법입니다. 각 호출은 더 작은 입력을 다뤄야 하고, 언젠가 호출을 멈추는 기저 조건이 있어야 합니다. 재귀는 트리 순회나 분할 정복 같은 문제를 자연스럽게 표현하지만 호출 깊이가 너무 커지면 스택 문제가 발생할 수 있습니다.","트리의 하위 항목 탐색, 폴더 구조 순회, 분할 정복 알고리즘에서 사용합니다. 반복문이 더 단순한 문제에는 반복문을 선택할 수 있습니다.","function factorial(n) {\n  if (n <= 1) return 1;\n  return n * factorial(n - 1);\n}\nconsole.log(factorial(5));","계층형 메뉴의 하위 메뉴 개수를 재귀적으로 세는 방법을 말로 먼저 설계하세요.","기저 조건이 없거나 입력이 줄지 않으면 무한 재귀가 발생합니다."),
 L("sql-basics","SQL로 데이터 조회·추가·수정","database","초급",22,"SELECT, WHERE, ORDER BY, INSERT, UPDATE와 DELETE의 의미를 배웁니다.","SQL은 관계형 데이터베이스에 질문하고 데이터를 조작하는 표준 질의 언어입니다. SELECT는 조회, WHERE는 조건, ORDER BY는 정렬을 담당합니다. UPDATE와 DELETE는 데이터를 변경하므로 대상 행을 확인하는 조건이 중요합니다. 실전에서는 권한과 트랜잭션, 백업 정책을 함께 고려합니다.","회원 목록, 주문 기록, 학습 기록, 게임 통계처럼 구조화된 데이터를 저장하고 조회할 때 사용합니다.","SELECT name, user_level\nFROM users\nWHERE user_level >= 10\nORDER BY name;\n\nUPDATE tasks\nSET status = 'done'\nWHERE id = 12;","연습용 테이블에서 완료된 미션만 조회하고 날짜순으로 정렬하는 SELECT 문을 작성하세요.","조건 없는 UPDATE나 DELETE는 많은 행에 영향을 줄 수 있으므로 실행 전 대상 범위를 확인해야 합니다."),
 L("relational-design","관계형 데이터 모델과 테이블 설계","database","중급",25,"기본 키, 외래 키, 일대다 관계, 정규화와 제약 조건을 배웁니다.","관계형 데이터베이스는 테이블과 행, 열로 데이터를 관리합니다. 기본 키는 각 행을 식별하고 외래 키는 다른 테이블의 행과 관계를 만듭니다. 같은 정보를 여러 곳에 중복 저장하면 수정할 때 불일치가 생기므로 정규화와 제약 조건을 활용합니다.","사용자와 프로필, 주문과 상품, 게임 매치와 플레이어 기록처럼 여러 개념이 관계를 맺는 데이터베이스를 설계할 때 필요합니다.","users(user_id PK, name)\nprofiles(user_id FK, avatar_url)\norders(order_id PK, user_id FK, created_at)","게시판의 users, posts, comments 테이블을 설계하고 각 테이블의 기본 키와 외래 키를 적어 보세요.","관계가 있는 데이터를 JSON 한 칸에 전부 몰아 넣으면 검색·무결성·동시 수정이 어려워질 수 있습니다."),
 L("joins-indexes","JOIN·인덱스·트랜잭션","database","고급",28,"JOIN으로 테이블을 연결하고 인덱스와 트랜잭션의 역할을 이해합니다.","JOIN은 공통 키를 기준으로 여러 테이블의 데이터를 연결합니다. 인덱스는 데이터를 더 빠르게 찾도록 돕지만 저장 공간과 쓰기 비용을 추가합니다. 트랜잭션은 여러 변경을 하나의 작업 단위로 묶어 모두 성공하거나 모두 취소되도록 도와줍니다. 인덱스는 실제 조회 패턴을 분석해 선택해야 합니다.","여러 테이블을 조회하거나 결제·재화 이동·재고 갱신처럼 중간 상태가 남으면 안 되는 작업을 설계할 때 사용합니다.","SELECT users.name, posts.title\nFROM users\nJOIN posts ON posts.user_id = users.user_id;\n\nCREATE INDEX posts_user_id_idx ON posts(user_id);","게시글과 작성자 테이블을 JOIN하고 user_id로 자주 조회할 때 인덱스가 필요한 이유를 설명하세요.","모든 컬럼에 인덱스를 만드는 것은 좋은 최적화가 아닙니다. 읽기와 쓰기 비용을 함께 고려하세요."),
 L("auth-rls","인증·인가·서버 권한과 RLS","database","고급",30,"로그인 인증과 권한 확인의 차이, 최소 권한, 서버 검증과 행 수준 보안을 이해합니다.","인증(Authentication)은 사용자가 누구인지 확인하고, 인가(Authorization)는 그 사용자가 어떤 작업을 해도 되는지 판단합니다. 화면에서 관리자 버튼을 숨기는 것은 편의 기능일 뿐 보안 경계가 아닙니다. 민감한 변경은 서버가 세션과 권한을 검증해야 합니다. PostgreSQL의 Row Level Security는 데이터 행 단위 접근 규칙을 적용할 수 있습니다.","관리자 도구, 계정별 데이터, 잔액·보상·학습 진도 등 사용자의 소유권이 중요한 기능을 만들 때 사용합니다.","-- 개념 예시: 현재 로그인 사용자가 소유한 행만 접근 허용\n-- 실제 정책은 테이블·함수·권한 구조를 확인한 뒤 작성해야 합니다.\nCREATE POLICY \"owner reads own rows\"\nON notes FOR SELECT\nUSING (auth.uid() = user_id);","일반 사용자와 관리자의 권한을 비교해 UI, 서버, 데이터베이스에서 각각 어떤 검증이 필요한지 정리하세요.","브라우저 코드에 서비스 역할 키를 넣거나, 사용자가 보내는 is_admin 값을 그대로 믿으면 안 됩니다."),
 L("git-workflow","Git과 GitHub로 변경 이력 관리","tooling","초급",24,"저장소, 커밋, 브랜치, 병합과 Pull Request를 배웁니다.","Git은 파일 변경 이력을 기록하는 분산 버전 관리 도구입니다. 커밋은 변경의 한 시점을 기록하고, 브랜치는 작업을 독립적으로 진행하게 해 줍니다. Pull Request는 변경 내용을 비교하고 검토한 뒤 합치는 협업 흐름입니다.","사이트 기능을 수정하거나 게임을 업데이트할 때 이전 버전으로 돌아가고 코드 리뷰를 받기 위해 사용합니다.","git status\ngit switch -c feature/profile-card\ngit add .\ngit commit -m \"Add profile card\"\ngit push -u origin feature/profile-card","작은 HTML 파일 변경을 브랜치에서 커밋하고 GitHub에 올린 뒤 변경 내용이 무엇인지 요약해 보세요.","큰 작업을 검증 없이 한 커밋에 몰아 넣거나 비밀 키를 커밋하지 마세요."),
 L("devtools-debug","브라우저 개발자 도구로 디버깅하기","tooling","중급",22,"Console, Elements, Network, Sources와 반응형 검사 기능을 익힙니다.","디버깅은 오류가 난 위치와 원인을 관찰해 가설을 검증하는 과정입니다. Console은 오류와 로그, Elements는 실제 DOM과 CSS, Network는 요청·응답·상태 코드, Sources는 중단점과 실행 흐름을 확인합니다. 화면이 안 바뀌면 콘솔 오류, 이벤트 등록, 요청 응답, CSS 적용 순서로 조사할 수 있습니다.","이미지가 안 보이거나 버튼이 동작하지 않거나, 모바일 화면이 깨지는 문제를 재현하고 원인을 좁힐 때 사용합니다.","console.log(\"현재 값\", value);\nconsole.table(items);\n// 개발자 도구의 Sources에서 줄 번호를 눌러 중단점을 설정할 수 있습니다.","고장 난 버튼을 가정하고 Elements에서 요소 존재 여부, Console에서 오류, Network에서 파일 응답을 차례로 확인하는 절차를 적으세요.","원인을 확인하지 않고 코드를 여러 곳 동시에 바꾸면 실제 문제를 찾기 더 어려워집니다."),
 L("typescript","TypeScript로 데이터 형태를 명확히 하기","tooling","중급",26,"타입, 인터페이스, 유니온, 제네릭과 타입 좁히기를 배웁니다.","TypeScript는 JavaScript에 정적 타입 검사 기능을 더하는 언어입니다. 코드를 실행하기 전에 값의 형태와 함수의 입력·출력에 관한 오류를 찾도록 돕습니다. 타입은 실행 중 데이터 검증을 자동으로 해 주는 보안 기능이 아니므로 외부 입력은 별도로 확인해야 합니다.","규모가 커지는 웹 앱, 여러 개발자가 함께 쓰는 코드, API 데이터 구조가 복잡한 프로젝트에서 유지보수성을 높일 때 사용합니다.","type User = { id:string; name:string; level:number };\nfunction isAdmin(user:User):boolean {\n  return user.level >= 10;\n}\nconst dori:User = { id:\"u1\", name:\"Dori\", level:10 };","사용자 객체의 타입을 정의하고 user_level이 숫자가 아닌 경우를 컴파일 단계에서 찾도록 작성하세요.","타입 선언만으로 서버 데이터가 안전하다고 생각하지 말고 런타임 검증을 병행하세요."),
 L("react-components","React 컴포넌트와 상태 설계","tooling","고급",30,"컴포넌트, props, state, 이벤트, 리스트와 상태 끌어올리기를 이해합니다.","React는 UI를 컴포넌트라는 재사용 가능한 단위로 나누는 JavaScript 라이브러리입니다. props는 부모가 자식에게 전달하는 데이터이고 state는 시간이 지나며 바뀌는 UI 상태입니다. 상태가 바뀌면 React는 필요한 화면을 다시 계산합니다. 컴포넌트의 책임을 작게 나누고 상태를 소유해야 하는 위치를 신중하게 선택합니다.","대화형 대시보드, 검색 결과, 복잡한 폼, 반복되는 UI를 구성할 때 적합합니다. 기존 정적 HTML 프로젝트에 무조건 도입할 필요는 없습니다.","function Counter() {\n  const [count, setCount] = useState(0);\n  return <button onClick={() => setCount(count + 1)}>{count}</button>;\n}","카운터 컴포넌트를 설계하고 count 상태가 어디에 있어야 하는지 설명하세요.","상태를 필요 이상으로 여러 곳에 복제하거나 렌더링 중 직접 변경하지 마세요."),
 L("http-rest","HTTP 요청과 REST API 설계","backend","중급",25,"메서드, 상태 코드, 헤더, JSON과 API 리소스 설계를 학습합니다.","HTTP는 클라이언트와 서버가 요청과 응답을 주고받는 프로토콜입니다. GET은 조회, POST는 생성이나 처리, PUT/PATCH는 수정, DELETE는 삭제에 주로 사용합니다. 상태 코드는 요청 결과를 요약하고 JSON은 구조화된 데이터를 전달합니다. REST는 리소스를 중심으로 URI와 HTTP 의미를 일관되게 사용하는 설계 스타일입니다.","웹 화면과 서버 데이터를 연결하거나, 여러 클라이언트가 같은 기능을 사용하게 할 때 API를 설계합니다.","GET /api/users/42\nPATCH /api/users/42\nContent-Type: application/json\n{\"name\":\"Dori\"}","사용자 프로필 조회·수정 API의 메서드, URL, 요청 본문과 응답 상태를 설계해 보세요.","서버 오류, 권한 거부, 잘못된 입력을 모두 200 성공으로 응답하지 마세요."),
 L("node-api","Node.js 서버와 비동기 요청","backend","고급",28,"JavaScript 런타임, 간단한 HTTP 서버, 라우트와 환경 변수 개념을 익힙니다.","Node.js는 브라우저 밖에서 JavaScript를 실행하는 런타임입니다. 서버 프로그램, CLI 도구, 빌드 도구 등을 만들 수 있습니다. 서버는 요청을 받아 검증하고 데이터 계층과 상호작용한 뒤 응답을 보냅니다. 환경 변수는 배포 환경의 설정을 코드와 분리하는 데 사용합니다.","JavaScript 언어를 공유해 서버 API를 만들거나 자동화 도구를 작성할 때 사용합니다.","import { createServer } from \"node:http\";\nconst server = createServer((request, response) => {\n  response.writeHead(200, {\"content-type\":\"text/plain; charset=utf-8\"});\n  response.end(\"Hello from Node.js\");\n});\nserver.listen(3000);","API 서버의 요청 처리→입력 검증→데이터 조회→응답 흐름을 다이어그램으로 그려 보세요.","브라우저에 노출되는 프런트엔드 코드와 서버 전용 비밀 설정을 섞지 마세요."),
 L("validation-security","입력 검증·오류 처리·웹 보안 기초","backend","고급",27,"신뢰 경계, 서버 측 검증, 출력 인코딩과 비밀 정보 관리를 학습합니다.","모든 외부 입력은 신뢰할 수 없는 값으로 취급합니다. 브라우저 검증은 사용성을 높이지만 사용자는 요청을 직접 만들 수 있으므로 서버에서 다시 검증해야 합니다. HTML에 사용자 문구를 출력할 때는 문맥에 맞게 인코딩해야 합니다. 키와 비밀번호는 코드나 저장소가 아니라 보호된 서버 설정에 둡니다.","회원가입, 게시글, 댓글, 관리자 도구, API와 데이터 변경 기능을 개발할 때 기본으로 적용합니다.","function validateNickname(value) {\n  return typeof value === \"string\" && value.trim().length >= 2 && value.length <= 20;\n}\n// 서버에서도 같은 규칙을 검증해야 합니다.","게시글 작성 API에서 빈 문자열, 너무 긴 문자열, 잘못된 타입을 어떻게 처리할지 표로 정의하세요.","클라이언트에서 버튼을 숨기거나 입력창을 비활성화하는 것만으로 권한을 보호할 수 없습니다."),
 L("testing-quality","테스트와 코드 품질 관리","quality","중급",25,"단위 테스트, 통합 테스트, 회귀 테스트와 자동 검사의 역할을 배웁니다.","테스트는 코드가 기대한 결과를 내는지 반복적으로 확인하는 방법입니다. 단위 테스트는 작은 함수나 모듈을 확인하고, 통합 테스트는 여러 구성 요소의 연결을 확인하며, 회귀 테스트는 수정으로 기존 기능이 망가지지 않았는지 확인합니다. 자동화된 검사는 사람이 매번 놓칠 수 있는 규칙을 일관되게 확인합니다.","결제·권한·저장·게임 라운드처럼 작은 변경이 큰 문제로 이어질 수 있는 기능을 수정하기 전에 사용합니다.","import assert from \"node:assert/strict\";\nfunction total(price, count) { return price * count; }\nassert.equal(total(120, 3), 360);","가상의 가격 계산 함수에 정상 입력, 0, 음수, 잘못된 타입에 대한 테스트를 설계하세요.","테스트가 통과했다고 모든 실제 브라우저·휴대폰·서버 동작이 검증된 것은 아닙니다."),
 L("performance-accessibility","성능·접근성·사용성 검사","quality","고급",26,"핵심 성능 지표, 이미지 최적화, 키보드 사용과 의미 있는 HTML을 배웁니다.","빠른 사이트는 사용자가 기다리는 시간을 줄이고, 접근 가능한 사이트는 다양한 방식으로 콘텐츠를 이용할 수 있게 합니다. 이미지 크기와 요청 수를 줄이고, 화면이 늦게 나타나는 원인을 측정합니다. 버튼과 링크의 의미, 키보드 포커스, 입력 레이블, 색상 대비를 함께 점검합니다.","사이트가 느리거나 휴대폰에서 사용하기 어렵거나, 많은 사용자가 다양한 환경에서 기능을 이용해야 할 때 적용합니다.","<button type=\"button\" aria-label=\"메뉴 열기\">☰</button>\n<img src=\"hero.webp\" alt=\"돌이사이트 소개 화면\" loading=\"lazy\" width=\"800\" height=\"500\">","한 페이지에서 이미지 용량, 키보드 탭 순서, 대체 텍스트, 포커스 표시를 점검하는 체크리스트를 작성하세요.","접근성을 출시 직전에 덧붙이는 것으로 생각하지 말고 설계 단계부터 포함하세요."),
 L("deployment-pwa","빌드·호스팅·CI/CD·PWA 배포","quality","고급",30,"정적 호스팅, 빌드 산출물, 환경 설정, CI와 서비스 워커를 이해합니다.","배포는 로컬에서 만든 결과물을 사용자가 접근할 수 있는 호스팅 환경에 게시하는 과정입니다. 빌드는 소스와 자산을 배포 가능한 형태로 준비합니다. CI는 변경 때마다 검사와 빌드를 자동 실행하고, CD는 검증된 결과를 배포합니다. PWA는 웹 앱에 설치 가능성, 앱 매니페스트와 서비스 워커 기반 오프라인 경험을 더합니다.","GitHub Pages 같은 정적 호스팅, 프런트엔드 빌드, 모바일 설치 경험과 자동 배포 파이프라인을 만들 때 사용합니다.","개발 → Git 브랜치 → Pull Request → 자동 검사 → 병합 → 빌드 → 배포 → 실제 주소 확인","작은 정적 사이트를 GitHub Pages에 올리고, 배포된 주소에서 링크·이미지·모바일 레이아웃을 다시 점검하세요.","빌드 성공과 실제 배포 성공은 다릅니다. 운영 URL과 브라우저 캐시까지 확인해야 합니다."),
 L("game-loop","게임 루프·입력·상태 업데이트","game","중급",26,"게임의 시간 흐름과 입력 처리, 상태 갱신, 렌더링을 분리합니다.","게임은 반복적으로 입력을 읽고, 게임 상태를 업데이트하고, 화면을 그리는 구조를 사용합니다. requestAnimationFrame은 브라우저의 화면 갱신 주기에 맞춰 렌더링할 수 있습니다. 시간 차이를 계산하면 프레임 속도가 달라져도 이동량을 안정적으로 맞출 수 있습니다. 상태와 그리기를 분리하면 디버깅이 쉬워집니다.","실시간 움직임이 있는 2D·3D 게임, 애니메이션, 시뮬레이션을 만들 때 필요합니다.","function frame(now) {\n  const delta = Math.min((now - previous) / 1000, 0.05);\n  previous = now;\n  updateGame(delta);\n  renderGame();\n  requestAnimationFrame(frame);\n}","작은 점을 화면에서 일정 속도로 이동시키는 루프를 설계하고 delta time이 필요한 이유를 설명하세요.","화면을 그리는 코드에 모든 규칙을 섞거나 프레임 수만큼 고정 이동하면 기기별 속도가 달라질 수 있습니다."),
 L("game-input-collision","게임 입력·충돌·좌표계","game","고급",27,"키보드·터치 입력, 좌표, 거리 계산과 간단한 충돌 판정을 이해합니다.","게임 입력은 키보드·마우스·터치처럼 여러 장치에서 들어옵니다. 내부 입력 상태를 표준화하면 게임 로직은 장치 차이를 덜 신경 써도 됩니다. 2D 원 충돌은 두 중심 사이의 거리와 반지름 합을 비교해 판단할 수 있습니다. 화면 좌표와 월드 좌표를 구분해야 카메라 이동에서 혼란을 줄일 수 있습니다.","플레이어 조작, 버튼, 발사체, 아이템 수집, 장애물 판정 등 게임 상호작용을 만들 때 사용합니다.","const dx = a.x - b.x;\nconst dy = a.y - b.y;\nconst touching = dx*dx + dy*dy <= (a.r + b.r) ** 2;","마우스 클릭과 터치 입력을 하나의 action 상태로 정리하는 방법을 의사 코드로 작성하세요.","화면 픽셀 좌표를 게임 월드 좌표라고 가정하지 말고 변환 규칙을 분리하세요."),
 L("canvas-game","Canvas 그래픽과 렌더링 최적화","game","고급",26,"Canvas 2D 컨텍스트, 그리기 순서, 스프라이트와 기초 최적화를 배웁니다.","Canvas는 JavaScript로 픽셀 기반 그림을 그릴 수 있는 HTML 요소입니다. 매 프레임 캔버스를 지우고 배경과 오브젝트를 순서대로 그리는 식으로 사용할 수 있습니다. 자주 바뀌지 않는 배경은 미리 그려 두거나 이미지 자산으로 준비해 작업을 줄일 수 있습니다.","간단한 2D 게임, 그래프, 시각화, 자유로운 그래픽 표현을 만들 때 적합합니다.","const canvas = document.querySelector(\"canvas\");\nconst ctx = canvas.getContext(\"2d\");\nctx.fillStyle = \"#286b91\";\nctx.fillRect(20, 20, 90, 60);","캔버스에 움직이는 원을 그리고 requestAnimationFrame을 이용해 프레임마다 위치를 갱신해 보세요.","캔버스 크기와 CSS 표시 크기를 혼동하면 흐릿하게 보이거나 좌표가 어긋날 수 있습니다.")
];
const ROADMAP = [
 {name:"컴퓨터와 웹의 언어",ids:["computer-files","web-map","editor-workflow","terminal-basics"],note:"코드를 쓰기 전 환경과 원리"},
 {name:"웹 문서의 구조",ids:["html-structure","semantic-html","links-media","forms-accessibility"],note:"HTML로 의미 있는 페이지 만들기"},
 {name:"화면과 디자인",ids:["css-cascade","css-box-model","flex-layout","grid-layout","responsive-design","css-motion"],note:"CSS로 자연스러운 UI 구성"},
 {name:"프로그래밍의 핵심",ids:["js-values","js-control-flow","js-functions","js-arrays-objects","py-first","py-control"],note:"변수·조건·함수·자료구조"},
 {name:"동작과 데이터",ids:["js-dom-events","js-async","js-modules-storage","py-collections","py-functions-errors","py-oop"],note:"화면 동작과 실제 데이터 처리"},
 {name:"CS와 데이터베이스",ids:["algorithm-thinking","complexity","data-structures","recursion","sql-basics","relational-design","joins-indexes","auth-rls"],note:"문제 해결과 데이터 구조"},
 {name:"현대 앱 개발",ids:["git-workflow","devtools-debug","typescript","react-components","http-rest","node-api","validation-security"],note:"팀 개발·프런트엔드·서버"},
 {name:"실전 엔지니어링",ids:["testing-quality","performance-accessibility","deployment-pwa","game-loop","game-input-collision","canvas-game"],note:"검증·배포·게임 제작"}
];
const QUIZZES = [
 {tier:"basic",track:"foundation",q:"HTML·CSS·JavaScript 파일의 역할을 올바르게 연결한 것은?",o:["HTML 구조 · CSS 표현 · JavaScript 동작","HTML 데이터베이스 · CSS 서버 · JavaScript 이미지","HTML 운영체제 · CSS 메모리 · JavaScript 브라우저","세 파일은 완전히 같은 역할이다"],a:0,e:"HTML은 문서 구조, CSS는 스타일, JavaScript는 상호작용과 프로그램 로직을 담당합니다."},
 {tier:"basic",track:"foundation",q:"웹 브라우저가 서버와 주고받는 요청·응답의 대표 프로토콜은?",o:["HTTP","PNG","CSV","GPU"],a:0,e:"HTTP는 브라우저와 서버가 웹 리소스를 요청하고 응답하는 프로토콜입니다."},
 {tier:"basic",track:"html",q:"사용자에게 보이는 페이지 콘텐츠가 들어가는 HTML 요소는?",o:["head","body","title","meta"],a:1,e:"body에는 브라우저 화면에 표시되는 페이지 콘텐츠를 둡니다."},
 {tier:"basic",track:"html",q:"이미지를 설명하는 대체 텍스트 속성은?",o:["href","src","alt","role"],a:2,e:"alt는 이미지의 목적과 정보를 텍스트로 전달합니다."},
 {tier:"basic",track:"html",q:"폼 입력과 label을 연결하는 방법은?",o:["label의 for와 input의 id를 일치","label의 href와 input의 src를 일치","input에 title을 두 번 작성","모든 입력을 placeholder로만 설명"],a:0,e:"label의 for 값은 연결할 input의 id와 같아야 합니다."},
 {tier:"basic",track:"css",q:"CSS에서 안쪽 여백을 설정하는 속성은?",o:["margin","padding","outline","gapless"],a:1,e:"padding은 콘텐츠와 테두리 사이의 안쪽 여백입니다."},
 {tier:"basic",track:"css",q:"Flexbox를 활성화하는 선언은?",o:["position:flex","display:flex","layout:flex","flex:display"],a:1,e:"부모 요소에 display:flex를 지정하면 자식 요소가 flex item이 됩니다."},
 {tier:"basic",track:"css",q:"작은 화면에 맞춘 스타일 규칙을 작성할 때 사용하는 기능은?",o:["미디어 쿼리","SQL JOIN","DNS","JSON.parse"],a:0,e:"@media 조건으로 화면 특성에 따라 스타일을 바꿀 수 있습니다."},
 {tier:"basic",track:"javascript",q:"재할당하지 않을 변수 선언에 기본적으로 권장되는 키워드는?",o:["var","const","return","static"],a:1,e:"const는 변수 이름에 새 값을 다시 할당하지 않을 때 적합합니다."},
 {tier:"basic",track:"javascript",q:"함수에서 호출한 곳으로 결과를 돌려주는 키워드는?",o:["break","yield","return","switch"],a:2,e:"return은 함수 실행 결과를 호출자에게 전달합니다."},
 {tier:"basic",track:"javascript",q:"배열에서 조건에 맞는 항목만 새 배열로 만드는 메서드는?",o:["filter","push","join","sort"],a:0,e:"filter는 조건 함수가 참인 원소로 새 배열을 만듭니다."},
 {tier:"basic",track:"python",q:"Python에서 코드 블록을 구분하는 기본 규칙은?",o:["중괄호","들여쓰기","세미콜론만","대괄호"],a:1,e:"Python은 들여쓰기로 코드 블록을 구분합니다."},
 {tier:"basic",track:"python",q:"Python에서 화면에 값을 출력하는 기본 함수는?",o:["echo","writeLine","print","displayText"],a:2,e:"print()는 값을 텍스트 스트림에 출력합니다."},
 {tier:"basic",track:"database",q:"SQL에서 조건에 맞는 행을 조회할 때 사용하는 절은?",o:["WHERE","ORDER","GROUPNAME","CREATE"],a:0,e:"WHERE 절은 조회할 행을 조건으로 제한합니다."},
 {tier:"basic",track:"tooling",q:"Git에서 현재 작업 디렉터리의 변경 상태를 확인하는 명령은?",o:["git push","git status","git merge","git clone"],a:1,e:"git status는 수정된 파일과 스테이징 상태 등을 보여 줍니다."},
 {tier:"basic",track:"game",q:"브라우저 게임에서 화면을 반복 갱신할 때 흔히 사용하는 API는?",o:["requestAnimationFrame","localStorage.clear","window.prompt","document.write"],a:0,e:"requestAnimationFrame은 브라우저의 화면 갱신 주기에 맞춰 콜백을 실행합니다."},
 {tier:"basic",track:"quality",q:"사용자가 키보드로 버튼에 접근할 때 도움을 주는 요소는?",o:["outline 제거","보이는 포커스 표시","모든 버튼을 div로 만들기","탭 순서 무시"],a:1,e:"키보드 포커스를 시각적으로 표시하면 현재 위치를 이해하기 쉽습니다."},
 {tier:"advanced",track:"css",q:"고정 폭 카드가 모바일에서 화면 밖으로 넘치는 문제를 줄이는 설계는?",o:["모든 카드에 width:900px","minmax와 유연한 열 크기","모든 콘텐츠에 position:absolute","overflow:hidden만 추가"],a:1,e:"Grid의 minmax와 유연한 컨테이너 폭은 화면 크기에 적응하는 레이아웃을 만듭니다."},
 {tier:"advanced",track:"css",q:"CSS 선택자 우선순위 문제를 해결할 때 가장 좋은 첫 접근은?",o:["!important를 모든 선언에 추가","명시도와 적용 출처, 선언 순서를 확인","스타일 파일을 무작정 복사","인라인 스타일로 전부 변경"],a:1,e:"캐스케이드의 출처·중요도·명시도·순서를 확인한 뒤 가장 작은 범위로 수정합니다."},
 {tier:"advanced",track:"javascript",q:"외부 API 요청에서 네트워크 오류와 HTTP 오류를 함께 다루는 방법으로 적절한 것은?",o:["fetch는 404도 자동 throw하므로 catch만 작성","response.ok를 확인하고 예외 처리","상태 코드를 무시","응답을 항상 문자열로 믿기"],a:1,e:"fetch는 HTTP 404 같은 응답에서도 Promise가 resolve될 수 있으므로 response.ok를 직접 확인해야 합니다."},
 {tier:"advanced",track:"javascript",q:"브라우저에서 사용자 입력을 일반 텍스트로 표시하는 데 더 안전한 기본 선택은?",o:["textContent","사용자 값을 그대로 innerHTML","eval","document.write"],a:0,e:"textContent는 입력 문자열을 HTML로 해석하지 않고 텍스트로 설정합니다."},
 {tier:"advanced",track:"javascript",q:"async 함수가 반환하는 값의 형태는?",o:["항상 문자열","Promise","DOM 노드","CSS 선언"],a:1,e:"async 함수는 반환값이 일반 값이어도 Promise로 감싸 반환합니다."},
 {tier:"advanced",track:"python",q:"Python에서 파일을 안전하게 열고 자동으로 닫는 대표 구조는?",o:["with","goto","switch","deferless"],a:0,e:"with 문은 컨텍스트 관리자를 통해 작업이 끝날 때 자원을 정리합니다."},
 {tier:"advanced",track:"algorithm",q:"정렬되지 않은 배열 전체를 한 번 순회하는 단순 탐색의 시간 복잡도는 보통?",o:["O(1)","O(log n)","O(n)","O(n²)"],a:2,e:"최악의 경우 항목을 모두 확인해야 하므로 입력 크기에 비례하는 O(n)입니다."},
 {tier:"advanced",track:"algorithm",q:"FIFO 규칙으로 동작하는 자료구조는?",o:["스택","큐","트리","그래프"],a:1,e:"큐는 먼저 들어온 항목이 먼저 나가는 First In, First Out 구조입니다."},
 {tier:"advanced",track:"database",q:"인덱스에 관한 설명으로 옳은 것은?",o:["모든 경우에 쓰기 속도까지 향상","검색을 빠르게 도울 수 있지만 저장·쓰기 비용이 추가","데이터 중복을 자동으로 모두 제거","권한 검증을 대신"],a:1,e:"인덱스는 읽기 성능을 개선할 수 있지만 저장 공간과 데이터 변경 비용이 추가됩니다."},
 {tier:"advanced",track:"database",q:"관계형 데이터베이스에서 외래 키의 주된 목적은?",o:["행 간 관계와 참조 무결성 표현","화면 색상 지정","비밀번호 암호화","HTTP 압축"],a:0,e:"외래 키는 다른 테이블의 키를 참조해 관계를 표현하고 무결성을 유지합니다."},
 {tier:"advanced",track:"tooling",q:"TypeScript를 사용하는 핵심 이점은?",o:["브라우저 서버를 자동 생성","정적 타입 검사로 개발 중 일부 오류를 미리 발견","모든 런타임 검증을 제거","JavaScript 실행을 금지"],a:1,e:"TypeScript는 JavaScript에 정적 타입 검사를 추가하지만 런타임 입력 검증을 대체하지 않습니다."},
 {tier:"advanced",track:"tooling",q:"React에서 화면 변화에 따라 다시 렌더링되도록 관리하는 데이터는?",o:["state","CSS selector","DNS record","git branch"],a:0,e:"state는 컴포넌트의 시간에 따른 UI 상태를 관리합니다."},
 {tier:"advanced",track:"backend",q:"HTTP에서 부분 수정을 표현할 때 흔히 사용하는 메서드는?",o:["GET","PATCH","TRACE","HEAD"],a:1,e:"PATCH는 리소스의 일부 변경을 표현할 때 주로 사용합니다."},
 {tier:"advanced",track:"quality",q:"단위 테스트와 통합 테스트의 차이로 알맞은 것은?",o:["둘 다 실제 사용자 테스트만 의미","단위 테스트는 작은 단위를, 통합 테스트는 구성 요소 연결을 확인","단위 테스트는 UI 디자인만 확인","통합 테스트는 문서 문법만 확인"],a:1,e:"테스트 범위가 다릅니다. 여러 수준을 조합해야 기능 신뢰도를 높일 수 있습니다."},
 {tier:"advanced",track:"quality",q:"prefers-reduced-motion을 존중하는 이유는?",o:["사이트 색상을 바꾸기 위해","사용자가 움직임 감소를 선호하는 환경 설정을 반영하기 위해","서버 요청을 줄이기 위해서만","폰트 크기를 자동 설정하기 위해"],a:1,e:"움직임에 민감하거나 줄이기를 원하는 사용자가 불필요한 애니메이션 없이 이용하도록 돕습니다."},
 {tier:"advanced",track:"game",q:"게임 루프에서 delta time을 사용하는 주된 이유는?",o:["프레임률이 다른 기기에서도 시간 기준 움직임을 유지","모든 그래픽을 CSS로 변환","데이터베이스를 저장","게임 파일을 압축"],a:0,e:"프레임당 고정 이동이 아니라 경과 시간에 따른 업데이트를 하면 기기별 프레임 차이를 완화할 수 있습니다."},
 {tier:"advanced",track:"foundation",q:"브라우저 Network 탭이 가장 직접적으로 보여 주는 내용은?",o:["요청 주소, 상태 코드, 전송 시간","모든 소스의 저작권","운영체제의 커널 코드","사용자 암호"],a:0,e:"Network 패널은 네트워크 요청과 응답을 관찰하는 기본 도구입니다."},
 {tier:"practical",track:"foundation",q:"페이지에서 이미지가 보이지 않습니다. 가장 먼저 확인할 합리적인 순서는?",o:["모든 CSS를 삭제","Network 상태 코드와 실제 파일 경로, Console 오류 확인","페이지 전체를 새로 제작","이미지 크기를 무조건 0으로 설정"],a:1,e:"파일 경로와 요청 결과, 브라우저 오류를 확인하면 원인 범위를 빠르게 좁힐 수 있습니다."},
 {tier:"practical",track:"html",q:"화면에는 입력 안내 문구가 보이지만 스크린 리더가 입력 목적을 명확히 읽지 못합니다. 가장 적절한 수정은?",o:["placeholder 문구만 길게 작성","label 요소를 input과 연결","입력 요소를 이미지로 교체","테두리를 두껍게 설정"],a:1,e:"label과 input을 연결하면 입력 목적을 프로그램적으로 전달할 수 있습니다."},
 {tier:"practical",track:"css",q:"모바일에서 두 카드가 겹칩니다. 가장 먼저 할 일은?",o:["z-index를 무조건 999999로","실제 컨테이너 폭과 레이아웃 규칙을 확인하고 반응형 열로 변경","모든 텍스트를 숨김","페이지를 확대 고정"],a:1,e:"문제의 원인이 고정 폭인지, Grid/Flex 규칙인지 확인하고 콘텐츠에 맞는 반응형 구조로 수정해야 합니다."},
 {tier:"practical",track:"javascript",q:"관리자 메뉴를 CSS로 숨겼지만 주소를 직접 입력하면 관리자 페이지에 접근됩니다. 올바른 해결 방향은?",o:["주소를 복잡하게 변경","서버에서 매 요청의 세션과 관리자 권한을 검증","버튼 색을 바꾸기","브라우저 캐시를 삭제"],a:1,e:"UI 숨김은 보안이 아닙니다. 권한이 필요한 리소스와 작업은 서버에서 검증해야 합니다."},
 {tier:"practical",track:"javascript",q:"비동기 조회가 실패했는데 화면에는 계속 '불러오는 중'이 표시됩니다. 개선으로 적절한 것은?",o:["오류를 숨기기","catch에서 오류 상태를 표시하고 finally에서 로딩 상태 정리","요청을 무한 반복","사용자에게 새로고침만 강요"],a:1,e:"성공·실패 상태를 나누고 finally 등에서 공통 정리를 하면 무한 로딩을 방지할 수 있습니다."},
 {tier:"practical",track:"python",q:"숫자 목록에서 평균을 구하는 프로그램이 빈 목록에서 0으로 나누기 오류가 납니다. 올바른 설계는?",o:["빈 목록을 무시","입력 목록이 비었는지 먼저 확인하고 정의된 결과나 안내를 반환","예외를 모두 숨김","무조건 100으로 나눔"],a:1,e:"경계 조건을 명시적으로 처리해야 합니다. 빈 목록의 평균은 별도 정책이 필요합니다."},
 {tier:"practical",track:"algorithm",q:"사용자 수가 크게 늘어 목록에서 중복을 찾는 이중 반복이 느려졌습니다. 중복 검출의 일반적인 개선 방법은?",o:["중첩 반복을 더 추가","Set 또는 해시 기반 구조를 사용해 한 번 순회","모든 데이터를 화면에 먼저 그림","배열의 글꼴을 변경"],a:1,e:"해시 기반 집합은 평균적으로 빠른 포함 여부 검사를 제공해 중복 탐색을 선형 시간에 가깝게 만들 수 있습니다."},
 {tier:"practical",track:"database",q:"가상 재화를 두 계정 사이에서 옮기는 도중 한쪽만 차감되고 다른 쪽이 추가되지 않을 수 있습니다. 필요한 설계는?",o:["두 요청을 아무 순서로 처리","서버 검증과 원자적 트랜잭션으로 묶기","화면에서 잔액 텍스트만 변경","localStorage만 사용"],a:1,e:"잔액 이동은 하나의 원자적 작업이어야 합니다. 서버가 권한과 잔액을 검증하고 트랜잭션으로 처리해야 합니다."},
 {tier:"practical",track:"tooling",q:"새 기능을 main에 바로 넣기 전에 검토와 자동 테스트를 거치려면 어떤 흐름이 적절한가요?",o:["main에 무조건 커밋","기능 브랜치 → Pull Request → 검사 → 검토 → 병합","파일을 메신저로만 전송","테스트 파일 삭제"],a:1,e:"브랜치와 Pull Request는 변경을 분리하고 검토·자동 검사를 진행하기 좋은 기본 흐름입니다."},
 {tier:"practical",track:"backend",q:"브라우저 코드에 데이터베이스 관리자 비밀 키를 넣으면 안 되는 가장 중요한 이유는?",o:["파일 크기가 커져서","브라우저 코드는 사용자가 내려받아 확인할 수 있어 비밀을 숨길 수 없어서","CSS와 충돌해서","모바일에서만 실행되므로"],a:1,e:"클라이언트에 전달된 비밀은 비밀이 아닙니다. 보호된 서버 환경에서 보관해야 합니다."},
 {tier:"practical",track:"backend",q:"API가 사용자의 닉네임을 저장하기 전에 필요한 작업은?",o:["클라이언트 검증만 믿기","서버에서 타입·길이·허용 규칙과 권한을 확인","요청 본문을 검사하지 않기","오류 응답을 숨기기"],a:1,e:"모든 외부 입력은 서버에서 검증하고 사용자가 해당 작업을 할 수 있는지도 확인해야 합니다."},
 {tier:"practical",track:"quality",q:"CI 빌드는 통과했지만 새 페이지에서 404가 발생합니다. 다음 확인 항목은?",o:["실제 배포 산출물에 파일과 경로가 포함됐는지, 대소문자와 상대 경로가 맞는지","프로젝트 로고의 색상","컴퓨터 바탕화면","사용자 프로필 사진"],a:0,e:"검사와 배포 산출물은 별도 단계입니다. 파일 포함 여부와 실제 경로를 운영 URL에서 확인해야 합니다."},
 {tier:"practical",track:"quality",q:"웹 페이지가 빠르지만 키보드로 주요 메뉴를 사용할 수 없습니다. 출시 전 우선 수정은?",o:["접근성은 무시","의미 있는 버튼·링크와 키보드 포커스, 조작 순서를 개선","애니메이션만 추가","메뉴를 이미지로 변경"],a:1,e:"속도만으로 품질이 완성되지 않습니다. 핵심 기능은 키보드 사용자도 사용할 수 있어야 합니다."},
 {tier:"practical",track:"game",q:"게임 캐릭터가 고성능 PC에서는 빠르고 저사양 휴대폰에서는 느립니다. 원인과 개선은?",o:["기기마다 정상이라 방치","프레임당 고정 이동을 확인하고 delta time 기반 업데이트 적용","화면 배경 제거","버튼 크기만 축소"],a:1,e:"프레임당 이동량은 기기 성능에 따라 달라집니다. 경과 시간에 비례해 상태를 갱신해야 합니다."},
 {tier:"practical",track:"game",q:"게임 화면에 현재 점수는 갱신되지만 재시작 뒤 초기화되지 않습니다. 무엇을 먼저 정의해야 할까요?",o:["저장할 데이터와 일시적 상태의 경계, 저장 시점과 복원 절차","버튼 모양","배경 색상","화면 애니메이션 길이"],a:0,e:"상태의 수명과 저장 정책을 먼저 정한 다음 localStorage나 서버 저장을 선택해야 합니다."}
];
const LANGUAGES = [
 {name:"HTML",kind:"web",family:"마크업",desc:"웹 문서의 구조와 의미를 정의합니다.",use:"모든 웹 페이지의 콘텐츠 구조",sample:"<main><h1>제목</h1></main>"},
 {name:"CSS",kind:"web",family:"스타일시트",desc:"색상, 간격, 레이아웃, 애니메이션을 표현합니다.",use:"웹 UI 디자인과 반응형 화면",sample:".card { display:grid; gap:1rem; }"},
 {name:"JavaScript",kind:"programming",family:"동적·멀티 패러다임",desc:"브라우저와 서버에서 상호작용과 로직을 구현합니다.",use:"웹 앱, 서버, 도구, 게임",sample:"const answer = 42;"},
 {name:"TypeScript",kind:"programming",family:"정적 타입 JavaScript",desc:"JavaScript에 타입 검사와 개발 도구 지원을 더합니다.",use:"규모가 커지는 웹 애플리케이션",sample:"type User = { name:string };"},
 {name:"Python",kind:"programming",family:"고급·범용",desc:"간결한 문법과 풍부한 생태계를 가진 범용 언어입니다.",use:"자동화, 데이터, AI, 서버, 교육",sample:"print('Hello, world!')"},
 {name:"Java",kind:"programming",family:"객체지향·가상 머신",desc:"플랫폼 독립적인 실행 환경과 성숙한 생태계를 제공합니다.",use:"기업 서버, 대규모 시스템, Android 생태계",sample:"System.out.println(\"Hello\");"},
 {name:"C",kind:"programming",family:"절차형·저수준",desc:"메모리와 하드웨어에 가까운 제어가 가능한 언어입니다.",use:"운영체제, 임베디드, 시스템 라이브러리",sample:"printf(\"Hello\\n\");"},
 {name:"C++",kind:"programming",family:"멀티 패러다임",desc:"저수준 제어와 고성능 추상화를 함께 제공합니다.",use:"게임 엔진, 그래픽, 고성능 응용",sample:"std::cout << \"Hello\";"},
 {name:"C#",kind:"programming",family:".NET·객체지향",desc:"현대적인 언어 기능과 .NET 플랫폼을 제공합니다.",use:"Unity 게임, 데스크톱, 서버",sample:"Console.WriteLine(\"Hello\");"},
 {name:"Go",kind:"programming",family:"컴파일·동시성",desc:"단순한 문법과 동시성 도구를 갖춘 언어입니다.",use:"네트워크 서비스, 클라우드 도구, 백엔드",sample:"fmt.Println(\"Hello\")"},
 {name:"Rust",kind:"programming",family:"시스템·메모리 안전성",desc:"소유권과 타입 시스템으로 메모리 안전성을 강화합니다.",use:"시스템 도구, 성능이 중요한 서비스",sample:"println!(\"Hello\");"},
 {name:"PHP",kind:"programming",family:"서버 측 스크립트",desc:"웹 서버에서 동작하는 서버 측 개발에 널리 사용됩니다.",use:"웹 백엔드, CMS, Laravel",sample:"echo \"Hello\";"},
 {name:"Ruby",kind:"programming",family:"객체지향·동적",desc:"표현력 있는 문법과 개발 생산성을 중시합니다.",use:"웹 서비스, 자동화, Rails",sample:"puts \"Hello\""},
 {name:"Swift",kind:"programming",family:"Apple 플랫폼",desc:"Apple 플랫폼을 위한 안전하고 빠른 언어입니다.",use:"iOS, macOS, watchOS 앱",sample:"print(\"Hello\")"},
 {name:"Kotlin",kind:"programming",family:"정적 타입·JVM",desc:"간결한 문법과 Java 상호운용성을 제공합니다.",use:"Android 앱, JVM 서버",sample:"println(\"Hello\")"},
 {name:"Dart",kind:"programming",family:"클라이언트 앱",desc:"Flutter와 함께 여러 플랫폼 UI를 개발하는 데 쓰입니다.",use:"Android·iOS·웹·데스크톱 앱",sample:"print('Hello');"},
 {name:"R",kind:"programming",family:"통계·데이터",desc:"통계 계산과 데이터 시각화 생태계가 강합니다.",use:"통계 분석, 연구, 시각화",sample:"mean(c(2, 4, 6))"},
 {name:"Julia",kind:"programming",family:"수치 계산",desc:"과학 계산과 수치 처리 성능을 목표로 설계됐습니다.",use:"수학, 과학, 수치 최적화",sample:"println(2 + 3)"},
 {name:"MATLAB",kind:"programming",family:"수치·공학",desc:"행렬 중심 수치 계산과 공학 모델링 도구입니다.",use:"신호 처리, 제어, 공학 연구",sample:"mean([1 2 3])"},
 {name:"Scala",kind:"programming",family:"JVM·함수형",desc:"객체지향과 함수형 패러다임을 결합합니다.",use:"데이터 처리, JVM 서비스",sample:"val total = List(1,2,3).sum"},
 {name:"Haskell",kind:"programming",family:"순수 함수형",desc:"순수 함수와 강한 타입 시스템을 중심으로 합니다.",use:"함수형 사고, 언어 연구, 특수 시스템",sample:"double x = x * 2"},
 {name:"Elixir",kind:"programming",family:"함수형·분산",desc:"Erlang VM 위에서 동시성과 복원력을 제공합니다.",use:"실시간 서비스, 분산 애플리케이션",sample:"IO.puts(\"Hello\")"},
 {name:"Erlang",kind:"programming",family:"동시성·내결함성",desc:"가벼운 프로세스와 메시지 전달을 지원합니다.",use:"통신·실시간 분산 서비스",sample:"io:format(\"Hello~n\")."},
 {name:"Clojure",kind:"programming",family:"Lisp 계열",desc:"불변 데이터와 함수형 프로그래밍을 강조합니다.",use:"데이터 변환, JVM·JavaScript 환경",sample:"(println \"Hello\")"},
 {name:"F#",kind:"programming",family:".NET·함수형",desc:"함수형 중심의 정적 타입 언어입니다.",use:"데이터 처리, .NET 백엔드",sample:"printfn \"Hello\""},
 {name:"OCaml",kind:"programming",family:"함수형·정적 타입",desc:"강력한 타입 추론과 패턴 매칭을 제공합니다.",use:"컴파일러, 언어 도구, 연구",sample:"print_endline \"Hello\""},
 {name:"Fortran",kind:"programming",family:"과학 계산",desc:"수치 계산 분야에서 오래 사용된 컴파일 언어입니다.",use:"기상·물리·고성능 과학 계산",sample:"print *, 'Hello'"},
 {name:"COBOL",kind:"programming",family:"업무 처리",desc:"업무 데이터 처리 시스템에서 사용되는 언어입니다.",use:"금융·행정의 레거시 시스템",sample:"DISPLAY 'HELLO'."},
 {name:"Assembly",kind:"programming",family:"어셈블리",desc:"프로세서 명령을 사람이 읽을 수 있는 기호로 표현합니다.",use:"저수준 시스템, 임베디드, 컴파일러 학습",sample:"; 아키텍처에 따라 문법이 다릅니다"},
 {name:"Zig",kind:"programming",family:"시스템",desc:"명시적 제어와 시스템 프로그래밍을 지향합니다.",use:"시스템 도구, 성능 중심 코드",sample:"std.debug.print(\"Hello\", .{});"},
 {name:"Lua",kind:"programming",family:"경량 스크립트",desc:"작은 크기와 임베딩 편의성이 특징입니다.",use:"게임 스크립트, 임베디드 설정",sample:"print(\"Hello\")"},
 {name:"Perl",kind:"programming",family:"텍스트 처리",desc:"문자열과 텍스트 처리 자동화에 쓰입니다.",use:"시스템 스크립트, 텍스트 처리",sample:"print \"Hello\\n\";"},
 {name:"Objective-C",kind:"programming",family:"Apple·객체지향",desc:"기존 Apple 플랫폼 코드베이스에서 볼 수 있습니다.",use:"레거시 macOS·iOS 유지보수",sample:"NSLog(@\"Hello\");"},
 {name:"Visual Basic .NET",kind:"programming",family:".NET",desc:"Visual Basic 문법으로 .NET 애플리케이션을 만듭니다.",use:"기존 업무 도구와 .NET 유지보수",sample:"Console.WriteLine(\"Hello\")"},
 {name:"Groovy",kind:"programming",family:"JVM 스크립트",desc:"JVM에서 간결한 스크립트와 자동화를 지원합니다.",use:"빌드 자동화, Gradle 스크립트",sample:"println 'Hello'"},
 {name:"SQL",kind:"data",family:"질의 언어",desc:"관계형 데이터베이스에서 데이터를 조회·변경합니다.",use:"데이터 저장, 분석, 조회",sample:"SELECT * FROM users;"},
 {name:"PL/pgSQL",kind:"data",family:"데이터베이스 절차 언어",desc:"PostgreSQL 함수와 서버 측 로직을 작성합니다.",use:"DB 함수, 트랜잭션 로직",sample:"BEGIN RETURN NEW; END;"},
 {name:"GraphQL",kind:"data",family:"API 질의 언어",desc:"클라이언트가 필요한 데이터 모양을 선언합니다.",use:"여러 데이터 관계를 조회하는 API",sample:"{ user { name } }"},
 {name:"JSON",kind:"data",family:"데이터 형식",desc:"객체와 배열을 표현해 프로그램 사이에 데이터를 전달합니다.",use:"API 응답, 설정 파일, 저장 데이터",sample:"{\"name\":\"Dori\",\"level\":10}"},
 {name:"XML",kind:"data",family:"마크업·데이터",desc:"태그 기반으로 계층적인 데이터를 표현합니다.",use:"문서, 설정, 일부 기업 시스템",sample:"<user><name>Dori</name></user>"},
 {name:"YAML",kind:"data",family:"설정 형식",desc:"들여쓰기 기반으로 사람이 읽기 쉬운 설정을 작성합니다.",use:"CI 설정, 앱 설정, 배포 구성",sample:"name: dori\nlevel: 10"},
 {name:"Markdown",kind:"web",family:"경량 마크업",desc:"일반 텍스트에 제목과 목록 같은 문서 구조를 표현합니다.",use:"README, 개발 문서, 메모",sample:"# 제목\n- 목록"},
 {name:"Bash",kind:"shell",family:"명령 셸",desc:"Unix 계열 환경에서 명령 실행과 자동화를 지원합니다.",use:"리눅스 서버, 스크립트, CI",sample:"echo \"Hello\""},
 {name:"PowerShell",kind:"shell",family:"명령 셸",desc:"Windows 관리와 자동화를 위한 객체 기반 셸입니다.",use:"Windows 개발 환경, 관리 작업",sample:"Write-Output \"Hello\""},
 {name:"React",kind:"framework",family:"UI 라이브러리",desc:"컴포넌트와 상태를 사용해 사용자 인터페이스를 구성합니다.",use:"복잡한 대화형 웹 UI",sample:"function App(){ return <h1>Hello</h1>; }"},
 {name:"Vue",kind:"framework",family:"프로그레시브 UI 프레임워크",desc:"반응형 데이터와 컴포넌트로 UI를 만듭니다.",use:"웹 앱과 점진적 화면 개선",sample:"<template><h1>Hello</h1></template>"},
 {name:"Svelte",kind:"framework",family:"컴파일 기반 UI 프레임워크",desc:"컴포넌트 코드를 빌드 과정에서 효율적인 JavaScript로 변환합니다.",use:"가벼운 웹 UI, 인터랙티브 사이트",sample:"<h1>Hello</h1>"},
 {name:"Angular",kind:"framework",family:"웹 애플리케이션 프레임워크",desc:"타입 기반 도구와 구조화된 앱 개발 방식을 제공합니다.",use:"규모가 큰 기업용 웹 앱",sample:"@Component({ selector:'app-root' })"},
 {name:"Next.js",kind:"framework",family:"React 기반 프레임워크",desc:"React 앱의 라우팅, 렌더링, 서버 기능을 통합합니다.",use:"React 기반 웹 서비스",sample:"export default function Page(){ return <h1>Home</h1> }"},
 {name:"Astro",kind:"framework",family:"콘텐츠 중심 웹 프레임워크",desc:"필요한 UI만 선택적으로 클라이언트에서 실행하는 구조를 지원합니다.",use:"문서, 블로그, 콘텐츠 사이트",sample:"---\nconst title = 'Hello';\n---"},
 {name:"Node.js",kind:"framework",family:"JavaScript 런타임",desc:"브라우저 밖에서 JavaScript를 실행합니다.",use:"API 서버, CLI, 빌드 도구",sample:"console.log(process.version)"},
 {name:"Django",kind:"framework",family:"Python 웹 프레임워크",desc:"관리자 화면과 데이터 모델 등 웹 개발 구성 요소를 제공합니다.",use:"Python 기반 데이터 중심 웹 앱",sample:"path('', views.home)"},
 {name:"FastAPI",kind:"framework",family:"Python API 프레임워크",desc:"타입 힌트와 자동 문서화를 활용한 API 개발 도구입니다.",use:"Python REST API와 서비스",sample:"@app.get('/health')"},
 {name:"Spring",kind:"framework",family:"Java 서버 프레임워크",desc:"의존성 주입과 웹 서버 등 기업 앱 구성 요소를 제공합니다.",use:"Java 기업용 서버",sample:"@RestController"},
 {name:".NET",kind:"framework",family:"개발 플랫폼",desc:"C# 등으로 웹·데스크톱·클라우드 앱을 개발합니다.",use:"기업 앱, API, Windows 도구",sample:"app.MapGet(\"/\", () => \"Hello\");"},
 {name:"Flutter",kind:"framework",family:"멀티 플랫폼 UI SDK",desc:"Dart로 여러 플랫폼 UI를 하나의 코드베이스에서 개발합니다.",use:"모바일·웹·데스크톱 앱",sample:"MaterialApp(home: Text('Hello'))"},
 {name:"Laravel",kind:"framework",family:"PHP 웹 프레임워크",desc:"라우팅, ORM, 인증 등 웹 앱 개발 기능을 제공합니다.",use:"PHP 기반 서비스와 API",sample:"Route::get('/', fn() => 'Hello');"},
 {name:"Ruby on Rails",kind:"framework",family:"Ruby 웹 프레임워크",desc:"규칙 기반으로 웹 앱의 반복 작업을 줄입니다.",use:"데이터 중심 웹 서비스",sample:"resources :posts"}
];
const PROJECTS = [
 {id:"p01",name:"첫 번째 개인 소개 페이지",level:"입문",time:"1~2시간",desc:"나를 소개하는 하나의 웹 페이지를 완성합니다. 문서 구조와 기본 스타일을 실제로 연결합니다.",tags:["HTML","CSS","접근성"],steps:["index.html 문서 구조 작성","제목·소개·링크·이미지 추가","CSS 파일 연결과 색상·간격 정리","모바일 화면과 키보드 이동 확인"]},
 {id:"p02",name:"반응형 카드 대시보드",level:"입문",time:"2~3시간",desc:"여러 개의 정보를 카드로 배치하고 작은 화면에서도 읽기 쉬운 대시보드를 만듭니다.",tags:["HTML","CSS Grid","Flexbox"],steps:["카드에 필요한 데이터 정의","Grid로 카드 목록 배치","화면 폭에 따라 열 개수 조절","빈 상태와 긴 텍스트 확인"]},
 {id:"p03",name:"할 일 관리 앱",level:"입문",time:"3~4시간",desc:"할 일 추가·완료·삭제와 브라우저 저장 기능을 구현합니다.",tags:["JavaScript","DOM","localStorage"],steps:["할 일 데이터 구조 정의","입력 폼과 이벤트 연결","완료·삭제·필터 구현","새로고침 후 데이터 복원"]},
 {id:"p04",name:"기초 Python 데이터 분석",level:"입문",time:"2~3시간",desc:"간단한 점수 데이터를 정리하고 평균·최댓값·분포를 계산합니다.",tags:["Python","리스트","함수"],steps:["연습 데이터 준비","계산 함수를 분리","잘못된 입력과 빈 데이터 처리","결과를 읽기 쉬운 문장으로 출력"]},
 {id:"p05",name:"퀴즈 시험 시스템",level:"중급",time:"4~6시간",desc:"문제 목록과 보기, 채점, 해설, 시험 기록을 갖춘 브라우저 퀴즈를 만듭니다.",tags:["JavaScript","배열","상태 관리"],steps:["문제 데이터 형식 정의","선택 상태를 관리","채점과 해설 화면 작성","결과 기록과 재응시 구현"]},
 {id:"p06",name:"개인 포트폴리오 웹사이트",level:"중급",time:"1~2일",desc:"프로젝트 소개, 기술 스택, 연락 링크와 반응형 내비게이션을 갖춘 사이트를 제작합니다.",tags:["HTML","CSS","JavaScript"],steps:["목표 사용자와 콘텐츠 구성","시맨틱 HTML로 화면 작성","반응형 디자인과 모션 추가","접근성·성능 검사 후 배포"]},
 {id:"p07",name:"API 데이터 탐색 대시보드",level:"중급",time:"1~2일",desc:"외부 API에서 데이터를 가져와 로딩·오류·빈 상태를 구분해 보여 줍니다.",tags:["Fetch","JSON","비동기"],steps:["API 응답 구조 확인","fetch와 response.ok 처리","로딩·성공·오류 상태 구현","검색과 필터 기능 추가"]},
 {id:"p08",name:"SQL 기반 게시판 설계",level:"중급",time:"1~2일",desc:"사용자·게시글·댓글 데이터를 관계형 테이블로 설계하고 조회를 작성합니다.",tags:["SQL","JOIN","데이터 모델링"],steps:["엔터티와 관계를 도식화","기본 키·외래 키 지정","게시글·댓글 조회 JOIN 작성","제약 조건과 인덱스 검토"]},
 {id:"p09",name:"TypeScript로 만든 설정 관리 도구",level:"중급",time:"1~2일",desc:"설정값을 타입으로 정의하고 유효성 검사와 저장 기능을 구현합니다.",tags:["TypeScript","타입","테스트"],steps:["설정 타입 정의","외부 입력 런타임 검사","설정 수정 함수 작성","정상·오류 케이스 테스트"]},
 {id:"p10",name:"관리자용 학습 관리 서비스",level:"고급",time:"3~5일",desc:"강의 카탈로그·학습 상태·시험 결과를 가진 관리자 전용 웹 서비스를 설계합니다.",tags:["JavaScript","Supabase","권한"],steps:["사용자 흐름과 데이터 모델 설계","서버 기반 관리자 권한 확인","진도·평가 데이터를 저장","모바일·권한·오류 상태 테스트"]},
 {id:"p11",name:"2D 미니 게임",level:"고급",time:"3~5일",desc:"Canvas와 게임 루프로 플레이어 이동, 점수, 충돌과 재시작을 구현합니다.",tags:["JavaScript","Canvas","게임 루프"],steps:["게임 상태와 좌표계 정의","입력 처리와 delta time 적용","오브젝트와 충돌 판정","점수·승패·재시작 상태 구현"]},
 {id:"p12",name:"돌이사이트 기능 개선 프로젝트",level:"고급",time:"1~2주",desc:"기존 페이지의 실제 문제를 분석하고 작은 범위의 개선을 설계·테스트·배포합니다.",tags:["Git","테스트","배포"],steps:["사용자 문제와 현재 동작 재현","요구사항과 완료 기준 작성","브랜치에서 구현·자동 검사","PR 검토·배포·실제 기기 확인"]}
];
const RESOURCES = [
 {type:"WEB STANDARDS",name:"MDN 웹 개발 학습",desc:"HTML, CSS, JavaScript, 접근성, 도구와 실전 연습을 초보자 과정부터 단계적으로 설명하는 무료 문서입니다.",url:"https://developer.mozilla.org/ko/docs/Learn_web_development",label:"MDN 공식 학습 자료"},
 {type:"HTML · CSS · JS",name:"MDN 웹 기술 가이드",desc:"각 웹 기술의 개념·사용법·API를 필요할 때 찾아볼 수 있는 참조 자료입니다.",url:"https://developer.mozilla.org/en-US/docs/Web",label:"기술별 레퍼런스"},
 {type:"PYTHON",name:"파이썬 공식 자습서",desc:"Python 문법, 자료구조, 모듈, 입출력, 예외와 클래스에 대한 공식 안내입니다.",url:"https://docs.python.org/ko/3/tutorial/",label:"공식 한국어 자습서"},
 {type:"JAVASCRIPT",name:"JavaScript Guide · MDN",desc:"문법과 객체, 함수, 비동기 처리, 모듈 등 언어의 핵심 개념을 다루는 안내서입니다.",url:"https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide",label:"JavaScript 가이드"},
 {type:"TYPESCRIPT",name:"TypeScript Handbook",desc:"기초 타입부터 함수·객체·제네릭·모듈까지 TypeScript를 이해하는 공식 핸드북입니다.",url:"https://www.typescriptlang.org/docs/handbook/",label:"공식 핸드북"},
 {type:"REACT",name:"React Learn",desc:"컴포넌트, props, state, 이벤트, 상태 공유 등 실제 React 앱의 기본 구조를 배웁니다.",url:"https://react.dev/learn",label:"공식 React 학습"},
 {type:"BACKEND",name:"Node.js Learn",desc:"서버·파일 시스템·비동기 처리·테스트·패키지 관리와 진단 자료를 제공합니다.",url:"https://nodejs.org/learn",label:"공식 Node.js 학습"},
 {type:"PYTHON IN BROWSER",name:"Pyodide 사용 안내",desc:"브라우저의 WebAssembly 환경에서 Python을 실행하는 방법과 패키지 사용법을 확인합니다.",url:"https://pyodide.org/en/stable/usage/index.html",label:"브라우저 Python 문서"},
 {type:"GIT · FREE BOOK",name:"Pro Git 책",desc:"버전 관리부터 브랜치·원격 저장소까지 다루는 공개 온라인 도서입니다. 원문 사이트의 라이선스와 판본을 확인하세요.",url:"https://git-scm.com/book/ko/v2",label:"무료 온라인 도서"},
 {type:"OPEN BOOK",name:"Eloquent JavaScript",desc:"프로그래밍 기초, 브라우저, Node.js를 예제와 함께 설명하는 공개 온라인 도서입니다.",url:"https://eloquentjavascript.net/",label:"온라인 프로그래밍 책"},
 {type:"OPEN BOOK",name:"Think Python",desc:"초보자를 위한 Python 개념과 프로그램 설계를 단계별로 연습할 수 있는 공개 교재입니다.",url:"https://allendowney.github.io/ThinkPython/",label:"온라인 Python 교재"},
 {type:"WEB APP",name:"web.dev Learn PWA",desc:"웹 앱 매니페스트, 서비스 워커, 설치 가능성, 오프라인 경험을 학습하는 과정입니다.",url:"https://web.dev/learn/pwa/",label:"PWA 실전 과정"}
];

function getLesson(id) { return LESSONS.find(item => item.id === id) || LESSONS[0]; }
function getTrack(id) { return TRACKS.find(item => item.id === id) || TRACKS[0]; }
function getNextLesson() { return LESSONS.find(item => !state.completed.includes(item.id)) || LESSONS[0]; }
function updateProgress() {
  const total = window.DoriAcademyLibrary?.getStats().learningGroupCount || 1280;
  const done = new Set(state.journey?.passedGroups || []).size;
  const percent = total ? Math.round(done / total * 100) : 0;
  if ($("sideProgressValue")) $("sideProgressValue").textContent = percent + "%";
  if ($("sideProgressBar")) $("sideProgressBar").style.width = percent + "%";
  if ($("sideProgressCaption")) $("sideProgressCaption").textContent = done ? done.toLocaleString("ko-KR") + "개 학습 단원을 통과했어요." : "첫 번째 학습 단원부터 시작해 보세요.";
  if ($("statProgress")) $("statProgress").innerHTML = percent + "<small>%</small>";
  if ($("mainProgressBar")) $("mainProgressBar").style.width = percent + "%";
  if ($("statProgressMeta")) $("statProgressMeta").textContent = done.toLocaleString("ko-KR") + " / " + total.toLocaleString("ko-KR") + "개 학습 단원 통과";
  if ($("statLessons")) $("statLessons").textContent = done.toLocaleString("ko-KR");
  if ($("statPassed")) $("statPassed").textContent = state.scores.filter(s => s.passed).length;
  if ($("statProjects")) $("statProjects").textContent = Object.values(state.projects).filter(p => p && p.started && !p.done).length;
}
function setView(view) {
  const known = ["overview","journey","catalog","concepts","lesson","studio","question-bank","quizzes","projects","languages","library"];
  if (!known.includes(view)) view = "overview";
  currentView = view;
  document.querySelectorAll(".academy-view").forEach(node => node.classList.toggle("active", node.id === "view-" + view));
  document.querySelectorAll(".nav-item").forEach(node => node.classList.toggle("active", node.dataset.view === view || (view === "lesson" && node.dataset.view === "catalog")));
  const labels = {overview:"OVERVIEW",journey:"LEARNING JOURNEY",catalog:"CURRICULUM",concepts:"KNOWLEDGE LIBRARY",lesson:"LESSON",studio:"CODE LAB","question-bank":"QUESTION BANK",quizzes:"ASSESSMENT",projects:"PROJECTS",languages:"LANGUAGE ATLAS",library:"REFERENCE LIBRARY"};
  $("breadcrumbCurrent").textContent = labels[view] || "OVERVIEW";
  $("academySidebar").classList.remove("open");
  $("academyScrim").classList.remove("show");
  window.scrollTo({top:0,behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
  if (view === "overview") renderOverview();
  if (view === "journey") renderJourney();
  if (view === "catalog") renderCatalog();
  if (view === "concepts") renderConceptBank();
  if (view === "question-bank") renderQuestionBank();
  if (view === "quizzes") { renderQuizHistory(); $("questionCount").textContent = (window.DoriAcademyLibrary?.getStats().questionCount || 0) + QUIZZES.length; }
  if (view === "projects") renderProjects();
  if (view === "languages") renderLanguages();
  if (view === "library") renderResources();
}
function renderOverview() {
  updateProgress();
  const done = state.completed.length;
  $("roadmapList").innerHTML = ROADMAP.map((phase,index) => {
    const finished = phase.ids.filter(id => state.completed.includes(id)).length;
    const percent = Math.round(finished / phase.ids.length * 100);
    return '<button class="roadmap-step ' + (percent === 100 ? "done" : "") + '" data-phase="' + index + '" type="button"><small>PHASE ' + String(index+1).padStart(2,"0") + ' · ' + percent + '%</small><strong>' + escapeHTML(phase.name) + '</strong><span>' + escapeHTML(phase.note) + '</span></button>';
  }).join("");
  $("roadmapList").querySelectorAll("[data-phase]").forEach(button => button.addEventListener("click", () => {
    currentTrack = "all";
    setView("catalog");
    const phase = ROADMAP[Number(button.dataset.phase)];
    $("lessonGrid").innerHTML = phase.ids.map(id => lessonCard(getLesson(id))).join("");
    bindLessonCards();
  }));
  const nextGroupIndex = getNextJourneyGroupIndex();
  const nextGroup = getAcademyLibrary().learningGroupAt(nextGroupIndex);
  if (nextGroup) {
    $("recommendedLesson").innerHTML = '<div class="recommended-card"><span class="rec-tag">CONTINUE YOUR LEARNING JOURNEY</span><h4>' + escapeHTML(nextGroup.topic.title) + ' · ' + escapeHTML(nextGroup.dimension.title) + '</h4><p>개념 10개를 학습하고 연결된 문제 10개를 통과하면 다음 단원이 열립니다.</p><button type="button" data-open-recommended-journey>이 학습 단원 시작하기 ↗</button></div>';
    $("recommendedLesson").querySelector("[data-open-recommended-journey]").addEventListener("click", () => { journeyViewingGroupIndex=null; journeyReviewConceptIndex=null; setView("journey"); });
  } else {
    $("recommendedLesson").innerHTML = '<div class="recommended-card"><span class="rec-tag">CURRICULUM COMPLETED</span><h4>모든 학습 단원을 통과했어요!</h4><p>이전 개념을 복습하거나 코드 실습실에서 프로젝트를 만들어 보세요.</p><button type="button" data-go="studio">코드 실습실 열기 ↗</button></div>';
    $("recommendedLesson").querySelector("[data-go]").addEventListener("click", () => setView("studio"));
  }
  $("trackGrid").innerHTML = TRACKS.slice(0,8).map(trackCard).join("");
  bindTrackCards();
  $("continueLearning").onclick = () => { journeyViewingGroupIndex=null; journeyReviewConceptIndex=null; setView("journey"); };
}
function trackCard(track) {
  const lessons = LESSONS.filter(item => item.track === track.id);
  const done = lessons.filter(item => state.completed.includes(item.id)).length;
  const progress = lessons.length ? Math.round(done / lessons.length * 100) : 0;
  return '<button class="track-card" style="--track-glow:' + track.color + '" data-track="' + track.id + '" type="button"><div class="track-top"><span class="track-icon">' + escapeHTML(track.icon) + '</span><small>' + escapeHTML(track.countLabel) + '</small></div><h3>' + escapeHTML(track.name) + '</h3><p>' + escapeHTML(track.description) + '</p><div class="track-meta"><span>' + lessons.length + '개 강의</span><span>' + progress + '% 완료</span></div><div class="progress-track"><i style="width:' + progress + '%"></i></div></button>';
}
function bindTrackCards() {
  document.querySelectorAll("[data-track]").forEach(button => button.addEventListener("click", () => {
    currentTrack = button.dataset.track;
    setView("catalog");
    renderCatalog();
  }));
}
function lessonCard(item) {
  const track = getTrack(item.track);
  const done = state.completed.includes(item.id);
  return '<button class="lesson-card" data-lesson="' + item.id + '" type="button"><div class="lesson-card-top"><small>' + escapeHTML(track.name) + '</small><span class="level-pill">' + escapeHTML(item.level) + '</span></div><h3>' + (done ? '✓ ' : '') + escapeHTML(item.title) + '</h3><p>' + escapeHTML(item.summary) + '</p><div class="lesson-card-bottom"><span>' + item.time + '분 · ' + (done ? '<span class="lesson-state">완료</span>' : '학습 가능') + '</span><span>열기 ↗</span></div></button>';
}
function bindLessonCards() { document.querySelectorAll("[data-lesson]").forEach(button => button.addEventListener("click", () => openLesson(button.dataset.lesson))); }
function renderCatalog() {
  $("catalogLessonCount").textContent = LESSONS.length;
  $("catalogTabs").innerHTML = '<button class="track-tab ' + (currentTrack === "all" ? "active" : "") + '" data-catalog-track="all" type="button">전체 과정</button>' + TRACKS.map(t => '<button class="track-tab ' + (currentTrack === t.id ? "active" : "") + '" data-catalog-track="' + t.id + '" type="button">' + escapeHTML(t.name) + '</button>').join("");
  $("catalogTabs").querySelectorAll("[data-catalog-track]").forEach(button => button.addEventListener("click", () => { currentTrack = button.dataset.catalogTrack; renderCatalog(); }));
  $("catalogTrackList").innerHTML = '<button class="catalog-track-button ' + (currentTrack==="all"?"active":"") + '" data-catalog-track="all" type="button"><span>전체 커리큘럼</span><small>' + LESSONS.length + '</small></button>' + TRACKS.map(t => '<button class="catalog-track-button ' + (currentTrack===t.id?"active":"") + '" data-catalog-track="' + t.id + '" type="button"><span>' + escapeHTML(t.name) + '</span><small>' + LESSONS.filter(l=>l.track===t.id).length + '</small></button>').join("");
  $("catalogTrackList").querySelectorAll("[data-catalog-track]").forEach(button => button.addEventListener("click", () => { currentTrack=button.dataset.catalogTrack; renderCatalog(); }));
  filterLessons();
  $("lessonSearch").oninput = filterLessons;
  $("levelFilter").onchange = filterLessons;
}
function filterLessons() {
  const query = $("lessonSearch").value.trim().toLowerCase();
  const level = $("levelFilter").value;
  const matches = LESSONS.filter(item => (currentTrack === "all" || item.track === currentTrack) && (level === "all" || item.level === level) && (!query || [item.title,item.summary,item.concept,item.when,getTrack(item.track).name].join(" ").toLowerCase().includes(query)));
  $("lessonGrid").innerHTML = matches.length ? matches.map(lessonCard).join("") : '<div class="empty-state">검색 조건에 맞는 강의가 없습니다. 다른 단어로 찾아보세요.</div>';
  bindLessonCards();
}
function openLesson(id) {
  const item = getLesson(id);
  state.currentLesson = item.id;
  saveState();
  setView("lesson");
  renderLesson(item);
}
function renderLesson(item) {
  const done = state.completed.includes(item.id);
  const track = getTrack(item.track);
  const index = LESSONS.findIndex(x => x.id === item.id);
  const prev = LESSONS[index-1];
  const next = LESSONS[index+1];
  $("lessonWorkspace").innerHTML =
    '<button class="lesson-back" id="lessonBack" type="button">← 전체 강의로 돌아가기</button>' +
    '<header class="lesson-header"><span class="eyebrow">' + escapeHTML(track.name) + ' · LESSON ' + String(index+1).padStart(2,"0") + '</span><h1>' + escapeHTML(item.title) + '</h1><p>' + escapeHTML(item.summary) + '</p><div class="lesson-meta"><span>' + escapeHTML(item.level) + '</span><span>예상 ' + item.time + '분</span><span>' + (done ? '학습 완료' : '학습 진행 전') + '</span></div></header>' +
    '<div class="lesson-columns"><article class="lesson-article">' +
    '<section class="lesson-section"><h2><span>01</span> 핵심 원리 이해하기</h2><p>' + escapeHTML(item.concept) + '</p></section>' +
    '<section class="lesson-section"><h2><span>02</span> 어떤 상황에서 사용할까?</h2><p>' + escapeHTML(item.when) + '</p></section>' +
    '<section class="lesson-section"><h2><span>03</span> 코드로 확인하기</h2><pre class="lesson-code"><code>' + escapeHTML(item.example) + '</code></pre><button class="academy-button ghost" id="sendToStudio" type="button" style="margin-top:12px">이 예제를 실습실로 가져가기 ↗</button></section>' +
    '<section class="lesson-section"><h2><span>04</span> 직접 해보는 실습 과제</h2><p>' + escapeHTML(item.practice) + '</p></section>' +
    '<section class="lesson-section"><h2><span>05</span> 자주 하는 실수와 점검</h2><p>' + escapeHTML(item.pitfall) + '</p></section></article>' +
    '<aside class="lesson-sidebar"><div class="lesson-action-card"><h3>학습 체크포인트</h3><p>개념을 읽는 것만으로 완료되지 않습니다. 예제를 직접 실행하고 실습 과제를 수행한 뒤 완료 처리하세요.</p><button class="academy-button primary" id="completeLesson" type="button">' + (done ? '완료 취소하기' : '이 강의 완료하기 ✓') + '</button></div>' +
    '<div class="lesson-action-card"><h3>나만의 학습 노트</h3><p>헷갈린 부분, 직접 찾은 오류, 추가로 공부할 내용을 적어 두세요.</p><textarea id="lessonNote" class="lesson-note" placeholder="오늘 배운 내용을 내 말로 정리해 보세요.">' + escapeHTML(state.notes[item.id] || "") + '</textarea><button class="academy-button ghost" id="saveLessonNote" type="button">노트 저장</button></div>' +
    '<div class="lesson-action-card"><h3>다음 단계</h3><p>이 개념을 이해했다면 다음 강의로 넘어가세요.</p><div class="lesson-nav-buttons">' + (prev ? '<button class="academy-button ghost" id="lessonPrev" type="button">이전</button>' : '') + (next ? '<button class="academy-button ghost" id="lessonNext" type="button">다음 ↗</button>' : '') + '</div></div>' +
    '<div class="lesson-action-card"><h3>관련 평가</h3><p>기본·심화·실전 문제로 이해도를 확인합니다.</p><button class="academy-button ghost" id="lessonQuiz" type="button">문제 풀기 ↗</button></div></aside></div>';
  $("lessonBack").onclick = () => setView("catalog");
  $("completeLesson").onclick = () => {
    if (state.completed.includes(item.id)) state.completed = state.completed.filter(x=>x!==item.id);
    else state.completed.push(item.id);
    saveState(); renderLesson(item); toast(state.completed.includes(item.id) ? "강의 완료 기록을 저장했어요." : "완료 상태를 취소했어요.");
  };
  $("saveLessonNote").onclick = () => { state.notes[item.id] = $("lessonNote").value; saveState(); toast("학습 노트를 저장했어요."); };
  $("sendToStudio").onclick = () => {
    const lower = item.track === "python" ? "python" : item.track === "html" ? "html" : item.track === "css" ? "css" : "js";
    currentEditor = lower;
    state.drafts[lower] = item.example;
    saveState(); setView("studio"); activateEditor(lower); toast("예제를 실습실 편집기에 가져왔어요.");
  };
  if ($("lessonPrev")) $("lessonPrev").onclick = () => openLesson(prev.id);
  if ($("lessonNext")) $("lessonNext").onclick = () => openLesson(next.id);
  $("lessonQuiz").onclick = () => { setView("quizzes"); startQuiz("basic", item.track); };
}
function activateEditor(language) {
  currentEditor = language;
  document.querySelectorAll(".studio-tab").forEach(button => {
    button.classList.toggle("active",button.dataset.editor===language);
    button.setAttribute("aria-selected",button.dataset.editor===language?"true":"false");
  });
  $("codeEditor").value = state.drafts[language] || "";
  $("editorFileName").textContent = ({html:"index.html",css:"style.css",js:"app.js",python:"main.py"})[language];
  $("editorLanguage").textContent = ({html:"HTML · LIVE PREVIEW",css:"CSS · LIVE PREVIEW",js:"JAVASCRIPT · LIVE PREVIEW",python:"PYTHON · WEBASSEMBLY"})[language];
  $("previewTitle").textContent = language === "python" ? "Python 실행 환경" : "브라우저 미리보기";
  $("codePreview").style.display = language === "python" ? "none" : "block";
  if (language !== "python") runWebPreview(false);
  else $("consoleOutput").textContent = "Python 코드를 작성하고 실행 버튼을 눌러 보세요.";
}
function appendConsole(message) {
  const output = $("consoleOutput");
  const old = output.textContent === "실행 결과가 여기에 표시됩니다." ? "" : output.textContent;
  output.textContent = (old + (old ? "\n" : "") + String(message)).slice(-12000);
}
function runWebPreview(showMessage = true) {
  const htmlCode = currentEditor === "html" ? $("codeEditor").value : state.drafts.html;
  const cssCode = currentEditor === "css" ? $("codeEditor").value : state.drafts.css;
  const jsCode = currentEditor === "js" ? $("codeEditor").value : state.drafts.js;
  const bridge = '<script>const send=(kind,args)=>parent.postMessage({type:"DORI_ACADEMY_PREVIEW",kind:kind,args:args.map(x=>{try{return typeof x==="string"?x:JSON.stringify(x)}catch(e){return String(x)}})},"*");console.log=(...a)=>send("log",a);console.warn=(...a)=>send("warn",a);console.error=(...a)=>send("error",a);window.addEventListener("error",e=>send("error",[e.message]));<\/script>';
  const documentSource = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + cssCode.replace(/<\/style/gi,"<\\/style") + '</style></head><body>' + htmlCode + bridge + '<script>' + jsCode.replace(/<\/script/gi,"<\\/script") + '<\/script></body></html>';
  $("consoleOutput").textContent = "웹 코드를 실행했어요. console.log 결과는 여기에 표시됩니다.";
  $("codePreview").srcdoc = documentSource;
  if (showMessage) toast("브라우저 미리보기를 갱신했어요.");
}
async function loadPyodide() {
  if (window.loadPyodide) return window.loadPyodide({ indexURL:"https://cdn.jsdelivr.net/pyodide/v314.0.8/full/" });
  const existing = document.querySelector('script[data-pyodide-loader="true"]');
  if (!existing) {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.js";
    script.dataset.pyodideLoader = "true";
    document.head.appendChild(script);
    await new Promise((resolve,reject) => { script.onload=resolve; script.onerror=()=>reject(new Error("Python 실행 환경을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.")); });
  } else if (!window.loadPyodide) {
    await new Promise((resolve,reject) => { existing.addEventListener("load",resolve,{once:true}); existing.addEventListener("error",()=>reject(new Error("Python 실행 환경을 불러오지 못했습니다.")),{once:true}); });
  }
  return window.loadPyodide({ indexURL:"https://cdn.jsdelivr.net/pyodide/v314.0.8/full/" });
}
async function runPython() {
  const button = $("runCode");
  button.disabled = true; button.textContent = "Python 준비 중…";
  $("consoleOutput").textContent = "브라우저 Python 실행 환경을 준비하고 있어요. 첫 실행에는 다운로드가 필요합니다.";
  try {
    if (!pyodidePromise) pyodidePromise = loadPyodide();
    const runtime = await pyodidePromise;
    runtime.setStdout({ batched:(line)=>appendConsole(line) });
    runtime.setStderr({ batched:(line)=>appendConsole("오류: " + line) });
    const result = await runtime.runPythonAsync($("codeEditor").value);
    if (result !== undefined && result !== null) appendConsole(String(result));
    if ($("consoleOutput").textContent.includes("준비하고 있어요")) $("consoleOutput").textContent = "실행이 완료됐어요. print()로 결과를 출력해 보세요.";
    toast("Python 실행이 완료됐어요.");
  } catch (error) {
    appendConsole(error.message || String(error));
    toast("Python 실행 중 오류가 발생했어요.");
  } finally {
    button.disabled = false; button.innerHTML = '▶ 실행하기 <kbd>Ctrl ↵</kbd>';
  }
}
function renderQuizHistory() {
  const rows = state.scores.slice().reverse().slice(0,12);
  $("quizHistory").innerHTML = rows.length ? rows.map(row => '<div class="history-row"><span>' + escapeHTML(row.label) + ' · ' + escapeHTML(new Date(row.at).toLocaleDateString("ko-KR")) + '</span><strong>' + row.score + '점 ' + (row.passed ? '통과' : '재도전') + '</strong></div>').join("") : '<p class="muted-empty">아직 저장된 평가 기록이 없습니다.</p>';
}
function startQuiz(tier, track = "all") {
  currentTier = tier;
  currentQuizMode = "legacy";
  currentQuizLabel = ({basic:"기본 평가",advanced:"심화 평가",practical:"실전 평가"})[tier] || "평가";
  const pool = QUIZZES.filter(q => q.tier === tier && (track === "all" || q.track === track));
  const source = pool.length >= 5 ? pool : QUIZZES.filter(q => q.tier === tier);
  currentQuestions = source.slice().sort(()=>Math.random()-.5).slice(0,Math.min(10,source.length));
  lastQuizResult = null;
  renderQuizForm(tier);
}
function renderQuizForm(tier) {
  const labels = {basic:"기본 문제",intermediate:"중급 문제",advanced:"고급 문제",practical:"실전 문제"};
  const desc = {basic:"핵심 문법과 개념을 정확하게 이해했는지 확인합니다.",intermediate:"동작 원리·구현·오류 분석과 테스트 판단을 확인합니다.",advanced:"보안·성능·구조 설계와 실전 트레이드오프를 평가합니다.",practical:"실제 개발 상황에서 문제를 분석하고 해결 방향을 고릅니다."};
  $("quizWorkspace").innerHTML = '<div class="quiz-head"><div><span class="eyebrow">LEVEL CHECKPOINT</span><h3>' + labels[tier] + '</h3><p class="muted-empty">' + desc[tier] + '</p></div><span class="panel-count">' + currentQuestions.length + ' QUESTIONS</span></div><form id="quizForm"><div class="quiz-question-list">' + currentQuestions.map((q,i) => '<article class="quiz-question"><small>QUESTION ' + String(i+1).padStart(2,"0") + ' · ' + escapeHTML(getTrack(q.track).name) + '</small><h4>' + escapeHTML(q.q) + '</h4><div class="quiz-options">' + q.o.map((option,j)=>'<label class="quiz-option"><input type="radio" name="q' + i + '" value="' + j + '"><span>' + String.fromCharCode(65+j) + '. ' + escapeHTML(option) + '</span></label>').join("") + '</div></article>').join("") + '</div><div class="quiz-submit-row"><p>70점 이상이면 이번 평가를 통과합니다.</p><button class="academy-button primary" type="submit">답안 제출하고 채점하기 ↗</button></div></form>';
  $("quizForm").addEventListener("submit",submitQuiz);
}
function submitQuiz(event) {
  event.preventDefault();
  const answers = currentQuestions.map((q,i) => {
    const selected = document.querySelector('input[name="q' + i + '"]:checked');
    return selected ? Number(selected.value) : -1;
  });
  const correct = currentQuestions.filter((q,i)=>answers[i]===q.a).length;
  const score = Math.round(correct / currentQuestions.length * 100);
  const passed = score >= 70;
  const record = { tier:currentTier, label:currentQuizLabel, score, passed, correct, total:currentQuestions.length, at:new Date().toISOString() };
  state.scores.push(record); state.scores = state.scores.slice(-100); saveState();
  renderQuizHistory();
  let review = currentQuestions.map((q,i) => '<div class="quiz-review"><h4>' + (answers[i]===q.a ? '✓ 정답' : '✕ 정답: ' + String.fromCharCode(65+q.a)) + ' · ' + escapeHTML(q.q) + '</h4><p>' + escapeHTML(q.e) + '</p></div>').join("");
  $("quizWorkspace").innerHTML = '<div class="quiz-result"><span class="eyebrow">ASSESSMENT RESULT</span><strong>' + score + '점 · ' + (passed ? '통과!' : '다시 도전해 보세요') + '</strong><p>' + correct + '개 정답 / ' + currentQuestions.length + '개 문항. ' + (passed ? '좋아요! 해설을 읽고 다음 수준에 도전하세요.' : '틀린 문제의 해설을 읽고 강의로 돌아가 복습해 보세요.') + '</p><div style="margin-top:13px"><button class="academy-button primary" id="retryQuiz" type="button">같은 수준 다시 풀기</button> <button class="academy-button ghost" id="nextTierQuiz" type="button">' + (currentTier==="basic"?"심화 문제":currentTier==="advanced"?"실전 문제":"기본 문제") + '</button></div>' + review + '</div>';
  $("retryQuiz").onclick = () => currentQuizMode === "library" ? startBankQuiz(currentTier, questionFilters.track) : startQuiz(currentTier);
  $("nextTierQuiz").textContent = currentQuizMode === "library"
    ? (currentTier === "basic" ? "중급 문제" : currentTier === "intermediate" ? "고급 문제" : "기본 문제")
    : (currentTier === "basic" ? "심화 문제" : currentTier === "advanced" ? "실전 문제" : "기본 문제");
  $("nextTierQuiz").onclick = () => {
    const next = currentTier === "basic" ? (currentQuizMode === "library" ? "intermediate" : "advanced") :
      currentTier === "intermediate" ? "advanced" : currentTier === "advanced" ? (currentQuizMode === "library" ? "basic" : "practical") : "basic";
    if (currentQuizMode === "library") startBankQuiz(next, questionFilters.track);
    else startQuiz(next);
  };
}

function getAcademyLibrary() {
  const library = window.DoriAcademyLibrary;
  if (!library) throw new Error("학습 자료를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.");
  return library;
}
function fillBankTrackSelect(id, currentValue) {
  const select = $(id);
  if (!select || select.dataset.ready === "true") return;
  const tracks = getAcademyLibrary().getStats().tracks;
  select.innerHTML = '<option value="all">모든 분야</option>' + tracks.map(track =>
    '<option value="' + escapeHTML(track.id) + '">' + escapeHTML(track.name) + '</option>').join("");
  select.value = currentValue || "all";
  select.dataset.ready = "true";
}
function renderBankStats() {
  const stats = getAcademyLibrary().getStats();
  $("conceptStatTotal").textContent = stats.conceptCount.toLocaleString("ko-KR");
  $("conceptSummaryTotal").textContent = stats.conceptCount.toLocaleString("ko-KR");
  $("conceptBasicCount").textContent = stats.conceptsByLevel["기본"].toLocaleString("ko-KR");
  $("conceptMiddleCount").textContent = stats.conceptsByLevel["중급"].toLocaleString("ko-KR");
  $("conceptAdvancedCount").textContent = stats.conceptsByLevel["고급"].toLocaleString("ko-KR");
  $("bankStatTotal").textContent = stats.questionCount.toLocaleString("ko-KR");
  $("bankSummaryTotal").textContent = stats.questionCount.toLocaleString("ko-KR");
  $("bankBasicCount").textContent = stats.questionsByLevel["기본"].toLocaleString("ko-KR");
  $("bankMiddleCount").textContent = stats.questionsByLevel["중급"].toLocaleString("ko-KR");
  $("bankAdvancedCount").textContent = stats.questionsByLevel["고급"].toLocaleString("ko-KR");
  $("questionCount").textContent = (stats.questionCount + QUIZZES.length).toLocaleString("ko-KR");
}
function renderConceptBank() {
  const library = getAcademyLibrary();
  fillBankTrackSelect("conceptTrackFilter", conceptFilters.track);
  renderBankStats();
  const result = library.getConceptPage({page:conceptPage,pageSize:BANK_PAGE_SIZE,query:conceptFilters.query,track:conceptFilters.track,level:conceptFilters.level});
  conceptTotal = result.total;
  conceptPage = result.page;
  $("conceptResultCount").textContent = result.total.toLocaleString("ko-KR") + "개 자료";
  $("conceptPageInfo").textContent = result.page.toLocaleString("ko-KR") + " / " + result.pageCount.toLocaleString("ko-KR");
  $("conceptPageSummary").textContent = result.page.toLocaleString("ko-KR") + "페이지 · 총 " + result.total.toLocaleString("ko-KR") + "개";
  $("conceptPrev").disabled = $("conceptPrevBottom").disabled = result.page <= 1;
  $("conceptNext").disabled = $("conceptNextBottom").disabled = result.page >= result.pageCount;
  $("conceptList").innerHTML = result.items.length ? result.items.map((item,index) => {
    const done = state.completedConcepts.includes(item.id);
    return '<details class="knowledge-card"><summary><span class="knowledge-number">' + String((result.page-1)*result.pageSize+index+1).padStart(4,"0") + '</span><span class="knowledge-summary-copy"><strong>' + escapeHTML(item.title) + '</strong><small>' + escapeHTML(item.trackName) + ' · ' + escapeHTML(item.level) + ' · ' + escapeHTML(item.scenario) + '</small></span><span class="knowledge-level">' + (done ? "완료 ✓" : escapeHTML(item.level)) + '</span></summary><div class="knowledge-card-body"><div class="knowledge-block"><strong>핵심 설명</strong><p>' + escapeHTML(item.summary) + '</p><p>' + escapeHTML(item.explanation) + '</p></div><div class="knowledge-block"><strong>어떤 상황에서 사용할까?</strong><p>' + escapeHTML(item.when) + '</p></div><div class="knowledge-block"><strong>코드 예제</strong><pre class="knowledge-code"><code>' + escapeHTML(item.example) + '</code></pre></div><div class="knowledge-block"><strong>주의할 점</strong><p>' + escapeHTML(item.pitfall) + '</p></div><div class="knowledge-block"><strong>검증 방법</strong><p>' + escapeHTML(item.verify) + '</p></div><div class="knowledge-block"><strong>실습 과제</strong><p>' + escapeHTML(item.practice) + '</p></div><div class="knowledge-actions"><span class="knowledge-completed">' + (done ? "내 학습 기록에 완료 표시됨" : "읽고 예제를 확인한 뒤 완료 표시하세요.") + '</span><button class="academy-button ' + (done?"ghost":"primary") + '" data-concept-done="' + item.id + '" type="button">' + (done?"완료 취소":"이 개념 학습 완료 ✓") + '</button></div></div></details>';
  }).join("") : '<div class="bank-empty">검색 조건에 맞는 개념 자료가 없습니다. 다른 검색어를 사용해 보세요.</div>';
  $("conceptList").querySelectorAll("[data-concept-done]").forEach(button => button.addEventListener("click", event => {
    event.preventDefault();
    const id = button.dataset.conceptDone;
    if (state.completedConcepts.includes(id)) state.completedConcepts = state.completedConcepts.filter(value=>value!==id);
    else state.completedConcepts.push(id);
    saveState();
    renderConceptBank();
    toast(state.completedConcepts.includes(id) ? "개념 학습을 완료로 기록했어요." : "완료 표시를 취소했어요.");
  }));
}
function renderQuestionBank() {
  const library = getAcademyLibrary();
  fillBankTrackSelect("bankTrackFilter", questionFilters.track);
  renderBankStats();
  const result = library.getQuestionPage({page:questionPage,pageSize:questionFilters.pageSize,query:questionFilters.query,track:questionFilters.track,level:questionFilters.level});
  questionTotal = result.total;
  questionPage = result.page;
  $("bankResultCount").textContent = result.total.toLocaleString("ko-KR") + "개 문제";
  $("bankPageInfo").textContent = result.page.toLocaleString("ko-KR") + " / " + result.pageCount.toLocaleString("ko-KR");
  $("bankPageSummary").textContent = result.page.toLocaleString("ko-KR") + "페이지 · 총 " + result.total.toLocaleString("ko-KR") + "개";
  $("bankPrev").disabled = $("bankPrevBottom").disabled = result.page <= 1;
  $("bankNext").disabled = $("bankNextBottom").disabled = result.page >= result.pageCount;
  $("bankQuestionList").innerHTML = result.items.length ? result.items.map((item,index) => {
    const questionId = item.id;
    return '<article class="question-bank-card" data-question-card="' + questionId + '"><details><summary><span class="knowledge-number">' + String((result.page-1)*result.pageSize+index+1).padStart(4,"0") + '</span><span class="question-summary-copy"><strong>' + escapeHTML(item.q) + '</strong><small>' + escapeHTML(item.trackName) + ' · ' + escapeHTML(item.topic) + ' · ' + escapeHTML(item.scenario) + '</small></span><span class="question-level">' + escapeHTML(item.tier) + '</span></summary><div class="question-card-body"><div class="question-option-list">' + item.o.map((option,optionIndex)=>'<label class="question-option"><input type="radio" name="' + questionId + '" value="' + optionIndex + '"><span>' + String.fromCharCode(65+optionIndex) + '. ' + escapeHTML(option) + '</span></label>').join("") + '</div><div class="question-check-row"><span class="bank-page-chip">' + escapeHTML(item.type) + '</span><button class="academy-button primary" data-grade-question="' + questionId + '" data-answer="' + item.a + '" data-explanation="' + escapeHTML(item.e) + '" type="button">답안 확인하기</button></div><div class="question-feedback" id="feedback-' + questionId + '" aria-live="polite"></div></div></details></article>';
  }).join("") : '<div class="bank-empty">검색 조건에 맞는 문제가 없습니다. 다른 분야나 난이도를 선택해 보세요.</div>';
  $("bankQuestionList").querySelectorAll("[data-grade-question]").forEach(button => button.addEventListener("click", () => {
    const id = button.dataset.gradeQuestion;
    const card = button.closest("[data-question-card]");
    const selected = card.querySelector('input[name="' + id + '"]:checked');
    const feedback = card.querySelector("#feedback-" + id);
    if (!selected) { toast("먼저 답을 선택해 주세요."); return; }
    const correct = Number(button.dataset.answer);
    const passed = Number(selected.value) === correct;
    const answerLabel = String.fromCharCode(65+correct);
    feedback.className = "question-feedback show " + (passed ? "correct" : "incorrect");
    feedback.innerHTML = '<strong>' + (passed ? "정답입니다! 잘 이해했어요." : "다시 확인해 보세요. 정답은 " + answerLabel + "번입니다.") + '</strong><p>정답 해설: ' + escapeHTML(button.dataset.explanation || '정답 해설을 불러오지 못했습니다.') + '</p>';
    button.textContent = passed ? "정답 확인 완료 ✓" : "해설 확인 완료";
    button.disabled = true;
  }));
}
function bindPager(previousIds,nextIds,setPage,render) {
  previousIds.forEach(id=>$(id).addEventListener("click",()=>{setPage(value=>Math.max(1,value-1));render();}));
  nextIds.forEach(id=>$(id).addEventListener("click",()=>{setPage(value=>value+1);render();}));
}
function bindLargeLibraryUI() {
  bindBankTrackSelect();
  let conceptSearchTimer = null;
  let questionSearchTimer = null;
  $("conceptSearch").addEventListener("input",()=>{clearTimeout(conceptSearchTimer);conceptSearchTimer=setTimeout(()=>{conceptFilters.query=$("conceptSearch").value;conceptPage=1;renderConceptBank();},180);});
  $("conceptTrackFilter").addEventListener("change",()=>{conceptFilters.track=$("conceptTrackFilter").value;conceptPage=1;renderConceptBank();});
  $("conceptLevelFilter").addEventListener("change",()=>{conceptFilters.level=$("conceptLevelFilter").value;conceptPage=1;renderConceptBank();});
  bindPager(["conceptPrev","conceptPrevBottom"],["conceptNext","conceptNextBottom"],fn=>{conceptPage=fn(conceptPage);},renderConceptBank);
  $("bankSearch").addEventListener("input",()=>{clearTimeout(questionSearchTimer);questionSearchTimer=setTimeout(()=>{questionFilters.query=$("bankSearch").value;questionPage=1;renderQuestionBank();},180);});
  $("bankTrackFilter").addEventListener("change",()=>{questionFilters.track=$("bankTrackFilter").value;questionPage=1;renderQuestionBank();});
  $("bankLevelFilter").addEventListener("change",()=>{questionFilters.level=$("bankLevelFilter").value;questionPage=1;renderQuestionBank();});
  $("bankPageSize").addEventListener("change",()=>{questionFilters.pageSize=Number($("bankPageSize").value);questionPage=1;renderQuestionBank();});
  bindPager(["bankPrev","bankPrevBottom"],["bankNext","bankNextBottom"],fn=>{questionPage=fn(questionPage);},renderQuestionBank);
  $("bankExamButton").addEventListener("click",()=>startBankQuiz(questionFilters.level==="all"?"기본":questionFilters.level,questionFilters.track));
}
function bindBankTrackSelect() {
  fillBankTrackSelect("conceptTrackFilter",conceptFilters.track);
  fillBankTrackSelect("bankTrackFilter",questionFilters.track);
}
function startBankQuiz(level, track) {
  const library = getAcademyLibrary();
  const koreanLevel = ({basic:"기본",intermediate:"중급",advanced:"고급"})[level] || level;
  const quizLevel = ({ "기본":"basic", "중급":"intermediate", "고급":"advanced" })[koreanLevel] || "basic";
  const questions = library.sampleQuestions(20,{level:koreanLevel,track});
  if (!questions.length) { toast("선택한 범위에 문제가 없습니다."); return; }
  currentTier = quizLevel;
  currentQuizMode = "library";
  currentQuizLabel = "문제은행 · " + koreanLevel + " · " + (track && track!=="all" ? (library.getStats().tracks.find(item=>item.id===track)?.name || track) : "전체 분야");
  currentQuestions = questions;
  renderQuizForm(quizLevel);
  setView("quizzes");
}
function getNextJourneyGroupIndex() {
  const library = getAcademyLibrary();
  const total = library.getStats().learningGroupCount;
  const passed = new Set(state.journey?.passedGroups || []);
  let index = 0;
  while (index < total && passed.has(library.learningGroupIdAt(index))) index++;
  state.journey.activeGroupIndex = index;
  return index;
}
function renderJourney() {
  const library = getAcademyLibrary();
  const total = library.getStats().learningGroupCount;
  const nextIndex = getNextJourneyGroupIndex();
  const index = Number.isInteger(journeyViewingGroupIndex) ? journeyViewingGroupIndex : nextIndex;
  const workspace = $("journeyWorkspace");
  $("journeyGroupCount").textContent = total.toLocaleString("ko-KR");
  $("journeyProgress").textContent = state.journey.passedGroups.length.toLocaleString("ko-KR") + " / " + total.toLocaleString("ko-KR") + "개 단원";
  if (index >= total) {
    workspace.innerHTML = '<div class="journey-complete"><span class="journey-kicker">CURRICULUM COMPLETED</span><div class="journey-complete-mark">✓</div><h2>전체 학습 여정을 완주했어요!</h2><p>1,280개 단원의 개념 학습과 관련 평가를 모두 통과했습니다. 이전에 배운 내용을 다시 복습하거나 코드 실습실에서 직접 프로젝트를 만들어 보세요.</p><button class="academy-button primary" type="button" data-journey-open-studio>코드 실습실 열기 ↗</button></div>';
    return;
  }
  const group = library.learningGroupAt(index);
  if (!group) {
    workspace.innerHTML = '<div class="bank-empty">학습 단원을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.</div>';
    return;
  }
  currentJourneyGroupIndex = index;
  const passed = new Set(state.journey.passedGroups || []).has(group.id);
  const learned = new Set(state.completedConcepts || []);
  const learnedCount = group.concepts.filter(item => learned.has(item.id)).length;
  const canQuiz = learnedCount === group.concepts.length || passed;
  const pct = Math.round((state.journey.passedGroups.length / total) * 100);
  workspace.innerHTML =
    '<div class="journey-heading"><div><span class="eyebrow">LEARNING UNIT ' + String(index + 1).padStart(4,"0") + ' / ' + total.toLocaleString("ko-KR") + '</span><h2>' + escapeHTML(group.topic.title) + '</h2><p>' + escapeHTML(group.dimension.title) + ' · ' + escapeHTML(group.topic.trackName) + ' · ' + escapeHTML(group.dimension.level) + '</p></div><span class="journey-status ' + (passed ? "is-passed" : "is-active") + '">' + (passed ? "평가 통과 ✓" : "현재 학습 단원") + '</span></div>' +
    '<div class="journey-unit-progress"><div><span>전체 학습 여정</span><strong>' + state.journey.passedGroups.length.toLocaleString("ko-KR") + ' / ' + total.toLocaleString("ko-KR") + '</strong></div><div class="progress-track"><i style="width:' + pct + '%"></i></div></div>' +
    '<div class="journey-instruction"><strong>이번 단원에서는 관련 개념 10개를 먼저 학습합니다.</strong><span>각 카드를 읽고 예제와 실습을 확인한 뒤 학습 완료를 표시하세요. 10개를 모두 완료하면 바로 아래의 관련 문제 10개가 열립니다.</span></div>' +
    '<div class="journey-concept-heading"><div><span class="eyebrow">STEP 01 · STUDY CONCEPTS</span><h3>먼저 알아야 할 개념</h3></div><strong>' + learnedCount + ' / ' + group.concepts.length + '</strong></div>' +
    '<div class="journey-concept-list">' + group.concepts.map((item,scenarioIndex) => {
      const done = learned.has(item.id);
      const open = journeyReviewConceptIndex === scenarioIndex;
      return '<article class="journey-concept-card ' + (done ? "is-learned" : "") + '" data-journey-concept-id="' + escapeHTML(item.id) + '">' +
        '<details id="journey-concept-' + index + '-' + scenarioIndex + '"' + (open ? " open" : "") + '><summary><span class="journey-concept-number">' + String(scenarioIndex + 1).padStart(2,"0") + '</span><span class="journey-concept-title"><strong>' + escapeHTML(item.title) + '</strong><small>' + escapeHTML(item.scenario) + ' · ' + escapeHTML(item.level) + '</small></span><span class="journey-learned-state">' + (done ? "학습 완료 ✓" : "개념 펼치기") + '</span></summary>' +
        '<div class="journey-concept-body"><div class="journey-content-block"><strong>핵심 설명</strong><p>' + escapeHTML(item.summary) + '</p><p>' + escapeHTML(item.explanation) + '</p></div>' +
        '<div class="journey-content-block"><strong>언제 사용할까?</strong><p>' + escapeHTML(item.when) + '</p></div>' +
        '<div class="journey-content-block"><strong>코드 예제</strong><pre class="knowledge-code"><code>' + escapeHTML(item.example) + '</code></pre></div>' +
        '<div class="journey-content-grid"><div class="journey-content-block"><strong>자주 하는 실수</strong><p>' + escapeHTML(item.pitfall) + '</p></div><div class="journey-content-block"><strong>검증 방법</strong><p>' + escapeHTML(item.verify) + '</p></div></div>' +
        '<div class="journey-content-block"><strong>직접 해보는 실습</strong><p>' + escapeHTML(item.practice) + '</p></div>' +
        '<div class="journey-concept-actions"><span>' + (done ? "이 개념은 학습 기록에 저장되어 있어요." : "예제와 실습 내용을 확인한 뒤 완료 표시하세요.") + '</span><button class="academy-button ' + (done ? "ghost" : "primary") + '" type="button" data-journey-learned="' + escapeHTML(item.id) + '">' + (done ? "완료 표시 취소" : "이 개념 학습 완료 ✓") + '</button></div></div></details></article>';
    }).join("") + '</div>' +
    '<section class="journey-quiz-gate ' + (canQuiz ? "is-unlocked" : "is-locked") + '"><div><span class="eyebrow">STEP 02 · RELATED QUIZ</span><h3>개념 연결 평가</h3><p>' + (canQuiz ? "이번 단원에서 배운 개념과 같은 순서로 연결된 문제 10개를 풀어 보세요." : "개념 카드 " + learnedCount + "개를 완료했어요. 남은 개념을 모두 학습하면 관련 평가가 열립니다.") + '</p></div><div class="journey-quiz-action"><span>' + learnedCount + ' / 10개 개념 학습 완료</span><button class="academy-button primary" type="button" data-journey-start-quiz="' + index + '"' + (canQuiz ? "" : " disabled") + '>' + (passed ? "이 단원 다시 평가하기 ↗" : "관련 문제 10개 풀기 ↗") + '</button></div></section>' +
    (passed && index + 1 < total ? '<div class="journey-next-row"><span>이 단원을 통과했어요. 다음 학습 단원을 진행할 수 있습니다.</span><button class="academy-button primary" type="button" data-journey-next>다음 개념 묶음으로 이동 ↗</button></div>' : "") +
    (passed && index !== nextIndex ? '<div class="journey-history-note">완료한 단원을 다시 보고 있어요. 현재 진행 중인 단원으로 돌아가려면 <button type="button" data-journey-next>학습 이어가기</button>를 누르세요.</div>' : "");
}
function startJourneyQuiz(index) {
  const group = getAcademyLibrary().learningGroupAt(index);
  if (!group) return;
  const learned = new Set(state.completedConcepts || []);
  const alreadyPassed = (state.journey.passedGroups || []).includes(group.id);
  if (!alreadyPassed && group.concepts.some(item => !learned.has(item.id))) {
    toast("관련 평가를 시작하기 전에 개념 10개를 모두 학습해 주세요.");
    return;
  }
  currentJourneyGroupIndex = index;
  journeyViewingGroupIndex = index;
  journeyReviewConceptIndex = null;
  currentQuizMode = "journey";
  currentQuizLabel = "학습 여정 · " + group.topic.title + " · " + group.dimension.title;
  currentTier = ({"기본":"basic","중급":"intermediate","고급":"advanced"})[group.dimension.level] || "basic";
  currentQuestions = group.questions;
  renderJourneyQuiz(group);
}
function renderJourneyQuiz(group) {
  $("journeyWorkspace").innerHTML =
    '<div class="journey-quiz-heading"><button class="text-button" type="button" data-journey-return>← 개념 묶음으로 돌아가기</button><span class="eyebrow">RELATED KNOWLEDGE CHECK</span><h2>' + escapeHTML(group.topic.title) + '</h2><p>' + escapeHTML(group.dimension.title) + ' · 배운 개념을 실제 상황에 적용해 보세요.</p><div class="journey-quiz-count">10 QUESTIONS · 70점 이상 통과</div></div>' +
    '<form id="journeyQuizForm"><div class="journey-question-list">' + group.questions.map((question,index) =>
      '<article class="journey-question"><div class="journey-question-meta"><span>QUESTION ' + String(index + 1).padStart(2,"0") + ' / 10</span><span>' + escapeHTML(question.type) + ' · ' + escapeHTML(question.tier) + '</span></div><h3>' + escapeHTML(question.q) + '</h3><div class="journey-question-options">' + question.o.map((option,optionIndex) =>
        '<label><input type="radio" name="journey-q-' + index + '" value="' + optionIndex + '"><span>' + String.fromCharCode(65 + optionIndex) + '. ' + escapeHTML(option) + '</span></label>'
      ).join("") + '</div></article>'
    ).join("") + '</div><div class="journey-submit-row"><p>모르는 문제는 비워 두어도 됩니다. 제출 후 정답과 해설, 연결 개념을 확인할 수 있어요.</p><button class="academy-button primary" type="submit">답안 제출하고 채점하기 ↗</button></div></form>';
  $("journeyQuizForm").addEventListener("submit", submitJourneyQuiz);
}
function submitJourneyQuiz(event) {
  event.preventDefault();
  const library = getAcademyLibrary();
  const index = currentJourneyGroupIndex;
  const group = library.learningGroupAt(index);
  if (!group) return;
  const answers = group.questions.map((question,questionIndex) => {
    const selected = document.querySelector('input[name="journey-q-' + questionIndex + '"]:checked');
    return selected ? Number(selected.value) : -1;
  });
  const correct = group.questions.filter((question,questionIndex) => answers[questionIndex] === question.a).length;
  const score = Math.round(correct / group.questions.length * 100);
  const passed = score >= 70;
  const record = {
    tier:currentTier, label:currentQuizLabel, score, passed, correct,
    total:group.questions.length, at:new Date().toISOString(),
    groupId:group.id, topicId:group.topic.id, dimensionId:group.dimension.id
  };
  state.scores.push(record);
  state.scores = state.scores.slice(-100);
  const attempt = {
    groupId:group.id, groupIndex:index, score, passed, answers,
    wrongQuestionIds:group.questions.filter((question,questionIndex) => answers[questionIndex] !== question.a).map(question => question.id),
    at:record.at
  };
  state.journey.attempts.push(attempt);
  state.journey.attempts = state.journey.attempts.slice(-500);
  if (passed && !state.journey.passedGroups.includes(group.id)) state.journey.passedGroups.push(group.id);
  state.journey.activeGroupIndex = getNextJourneyGroupIndex();
  saveState();
  const review = group.questions.map((question,questionIndex) => {
    const concept = group.concepts[questionIndex];
    const wasCorrect = answers[questionIndex] === question.a;
    const selectedText = answers[questionIndex] < 0 ? "답변하지 않음" : question.o[answers[questionIndex]];
    return '<article class="journey-review-card ' + (wasCorrect ? "is-correct" : "is-wrong") + '"><div class="journey-review-title"><strong>' + (wasCorrect ? "정답" : "복습 필요") + ' · ' + escapeHTML(question.q) + '</strong><span>' + String(questionIndex + 1).padStart(2,"0") + ' / 10</span></div><p><b>내 답:</b> ' + escapeHTML(selectedText) + '</p><p><b>정답:</b> ' + escapeHTML(question.o[question.a]) + '</p><p>' + escapeHTML(question.e) + '</p><button class="academy-button ghost" type="button" data-journey-review="' + questionIndex + '">연결된 개념 다시 보기 ↗</button><small>연결 개념: ' + escapeHTML(concept.title) + '</small></article>';
  }).join("");
  const nextIndex = state.journey.activeGroupIndex;
  const nextGroup = nextIndex < library.getStats().learningGroupCount ? library.learningGroupAt(nextIndex) : null;
  journeyViewingGroupIndex = index;
  $("journeyWorkspace").innerHTML =
    '<div class="journey-result ' + (passed ? "is-passed" : "is-failed") + '"><span class="eyebrow">LEARNING UNIT RESULT</span><div class="journey-result-score">' + score + '<small>점</small></div><h2>' + (passed ? "단원 평가를 통과했어요!" : "조금 더 복습해 볼까요?") + '</h2><p>' + correct + ' / ' + group.questions.length + '개 정답 · ' + (passed ? "이 단원이 완료되었고 다음 단원이 열렸어요." : "틀린 문제의 연결 개념을 다시 확인한 뒤 재도전할 수 있어요.") + '</p><div class="journey-result-progress">' + state.journey.passedGroups.length.toLocaleString("ko-KR") + ' / ' + library.getStats().learningGroupCount.toLocaleString("ko-KR") + '개 단원 통과</div></div>' +
    '<section class="journey-review-section"><div class="journey-concept-heading"><div><span class="eyebrow">STEP 03 · REVIEW</span><h3>정답과 오답 해설</h3></div><span>' + group.questions.length + '개 문항</span></div><div class="journey-review-list">' + review + '</div></section>' +
    '<div class="journey-result-actions">' +
      (passed && nextGroup ? '<button class="academy-button primary" type="button" data-journey-next>다음 개념 묶음: ' + escapeHTML(nextGroup.topic.title) + ' ↗</button>' : "") +
      (passed && !nextGroup ? '<button class="academy-button primary" type="button" data-journey-next>전체 학습 완료 화면 보기 ↗</button>' : "") +
      (!passed ? '<button class="academy-button primary" type="button" data-journey-retry="' + index + '">같은 단원 다시 평가하기</button>' : "") +
      '<button class="academy-button ghost" type="button" data-journey-return>개념 묶음으로 돌아가기</button>' +
    '</div>';
}

function renderProjects() {
  $("projectGrid").innerHTML = PROJECTS.filter(p=>projectFilter==="all"||p.level===projectFilter).map(project => {
    const status = state.projects[project.id] || {started:false,done:false,checks:[]};
    return '<article class="project-card"><div class="project-card-top"><span class="project-number">PROJECT / ' + project.id.toUpperCase() + '</span><span class="level-pill">' + project.level + '</span></div><h3>' + escapeHTML(project.name) + '</h3><p>' + escapeHTML(project.desc) + '</p><div class="project-tags">' + project.tags.map(tag=>'<span>'+escapeHTML(tag)+'</span>').join("") + '</div><div class="project-checks">' + project.steps.map((step,i)=>'<label><input type="checkbox" data-project-check="' + project.id + '" data-check-index="' + i + '" ' + (status.checks?.includes(i)?"checked":"") + '><span>' + escapeHTML(step) + '</span></label>').join("") + '</div><button class="academy-button ' + (status.done?"ghost":"primary") + '" data-project-start="' + project.id + '" type="button">' + (status.done?"완료 기록됨 ✓":status.started?"프로젝트 진행 중 · 상태 저장":"프로젝트 시작하기 ↗") + '</button></article>';
  }).join("");
  $("projectGrid").querySelectorAll("[data-project-check]").forEach(input => input.addEventListener("change", () => {
    const id=input.dataset.projectCheck, index=Number(input.dataset.checkIndex);
    const status=state.projects[id]||{started:true,done:false,checks:[]}; status.started=true;
    status.checks=status.checks||[];
    status.checks=input.checked?[...new Set([...status.checks,index])]:status.checks.filter(i=>i!==index);
    status.done=status.checks.length===PROJECTS.find(p=>p.id===id).steps.length;
    state.projects[id]=status; saveState(); renderProjects();
    if(status.done) toast("프로젝트 체크리스트를 모두 완료했어요!");
  }));
  $("projectGrid").querySelectorAll("[data-project-start]").forEach(button => button.addEventListener("click", () => {
    const id=button.dataset.projectStart, status=state.projects[id]||{started:true,done:false,checks:[]};
    status.started=true; state.projects[id]=status; saveState(); renderProjects(); toast("프로젝트 진행 상태를 저장했어요.");
  }));
  document.querySelectorAll("[data-project-level]").forEach(button=>button.classList.toggle("active",button.dataset.projectLevel===projectFilter));
}
function renderLanguages() {
  $("languageCount").textContent = LANGUAGES.length;
  $("languageGrid").innerHTML = LANGUAGES.map(languageCard).join("");
  $("languageSearch").oninput = filterLanguages;
  $("languageTypeFilter").onchange = filterLanguages;
}
function languageCard(lang) {
  const kinds={programming:"프로그래밍 언어",web:"웹 표현·마크업",data:"데이터·질의 형식",shell:"명령 셸",framework:"프레임워크·플랫폼"};
  return '<article class="language-card"><div class="language-card-top"><span class="language-type">' + (kinds[lang.kind]||lang.kind) + '</span><span class="panel-count">' + escapeHTML(lang.family) + '</span></div><h3>' + escapeHTML(lang.name) + '</h3><p>' + escapeHTML(lang.desc) + '</p><div class="lang-use">어떤 상황에서? ' + escapeHTML(lang.use) + '</div><code>' + escapeHTML(lang.sample) + '</code></article>';
}
function filterLanguages() {
  const query=$("languageSearch").value.trim().toLowerCase(), kind=$("languageTypeFilter").value;
  const rows=LANGUAGES.filter(lang=>(kind==="all"||lang.kind===kind)&&(!query||[lang.name,lang.family,lang.desc,lang.use].join(" ").toLowerCase().includes(query)));
  $("languageGrid").innerHTML=rows.length?rows.map(languageCard).join(""):'<div class="empty-state">검색 결과가 없습니다.</div>';
}
function renderResources() {
  $("resourceGrid").innerHTML = RESOURCES.map(resource => '<article class="resource-card"><small>' + escapeHTML(resource.type) + '</small><h3>' + escapeHTML(resource.name) + '</h3><p>' + escapeHTML(resource.desc) + '</p><a href="' + escapeHTML(resource.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHTML(resource.label) + ' ↗</a></article>').join("");
}
function applyTheme(theme) {
  state.theme=theme==="light"?"light":"dark";
  document.documentElement.dataset.theme=state.theme;
  $("themeToggle").textContent=state.theme==="dark"?"☼":"☾";
  $("themeToggle").title=state.theme==="dark"?"밝은 모드로 전환":"어두운 모드로 전환";
  saveState();
}
function bindUI() {
  if (academyUiBound) return;
  academyUiBound = true;
  document.querySelectorAll(".nav-item").forEach(button=>button.addEventListener("click",()=>setView(button.dataset.view)));
  document.querySelectorAll("[data-go]").forEach(button=>button.addEventListener("click",()=>setView(button.dataset.go)));
  $("themeToggle").addEventListener("click",()=>applyTheme(state.theme==="dark"?"light":"dark"));
  $("menuToggle").addEventListener("click",()=>{$("academySidebar").classList.add("open");$("academyScrim").classList.add("show");});
  $("sidebarClose").addEventListener("click",()=>{$("academySidebar").classList.remove("open");$("academyScrim").classList.remove("show");});
  $("academyScrim").addEventListener("click",()=>{$("academySidebar").classList.remove("open");$("academyScrim").classList.remove("show");});
  document.querySelectorAll("[data-tier]").forEach(button=>button.addEventListener("click",()=>startQuiz(button.dataset.tier)));
  bindLargeLibraryUI();
  $("journeyWorkspace").addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.journeyLearned) {
      const id = button.dataset.journeyLearned;
      const index = state.completedConcepts.indexOf(id);
      if (index >= 0) state.completedConcepts.splice(index,1);
      else state.completedConcepts.push(id);
      saveState();
      renderJourney();
      return;
    }
    if (button.dataset.journeyStartQuiz !== undefined) {
      startJourneyQuiz(Number(button.dataset.journeyStartQuiz));
      return;
    }
    if (button.hasAttribute("data-journey-next")) {
      journeyViewingGroupIndex=null;
      journeyReviewConceptIndex=null;
      setView("journey");
      return;
    }
    if (button.dataset.journeyRetry !== undefined) {
      startJourneyQuiz(Number(button.dataset.journeyRetry));
      return;
    }
    if (button.dataset.journeyReview !== undefined) {
      journeyViewingGroupIndex=currentJourneyGroupIndex;
      journeyReviewConceptIndex=Number(button.dataset.journeyReview);
      setView("journey");
      const details=$("journey-concept-"+currentJourneyGroupIndex+"-"+journeyReviewConceptIndex);
      if(details){
        details.open=true;
        details.scrollIntoView({behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});
      }
      return;
    }
    if (button.hasAttribute("data-journey-return")) {
      journeyViewingGroupIndex=currentJourneyGroupIndex;
      journeyReviewConceptIndex=null;
      setView("journey");
      return;
    }
    if (button.hasAttribute("data-journey-open-studio")) {
      setView("studio");
    }
  });
  document.querySelectorAll("[data-project-level]").forEach(button=>button.addEventListener("click",()=>{projectFilter=button.dataset.projectLevel;renderProjects();}));
  document.querySelectorAll("[data-editor]").forEach(button=>button.addEventListener("click",()=>{
    state.drafts[currentEditor]=$("codeEditor").value; saveState(); activateEditor(button.dataset.editor);
  }));
  $("codeEditor").addEventListener("input",()=>{state.drafts[currentEditor]=$("codeEditor").value;saveState();});
  $("codeEditor").addEventListener("keydown",event=>{
    if(event.key==="Tab"){event.preventDefault();const a=event.target.selectionStart,b=event.target.selectionEnd;event.target.setRangeText("  ",a,b,"end");event.target.dispatchEvent(new Event("input"));}
    if((event.ctrlKey||event.metaKey)&&event.key==="Enter")runCurrentCode();
  });
  $("runCode").addEventListener("click",runCurrentCode);
  $("resetEditor").addEventListener("click",()=>{state.drafts[currentEditor]=defaultDrafts[currentEditor];saveState();activateEditor(currentEditor);toast("예제 코드로 초기화했어요.");});
  $("copyCode").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("codeEditor").value);toast("코드를 복사했어요.");}catch(_){$("codeEditor").select();toast("코드를 선택했어요. Ctrl+C로 복사해 주세요.");}});
  $("clearConsole").addEventListener("click",()=>{$("consoleOutput").textContent="실행 결과가 여기에 표시됩니다.";});
  window.addEventListener("message",event=>{
    if(event.source!==$("codePreview").contentWindow||event.data?.type!=="DORI_ACADEMY_PREVIEW")return;
    const prefix=event.data.kind==="error"?"오류":event.data.kind==="warn"?"경고":"출력";
    appendConsole(prefix+": "+(event.data.args||[]).join(" "));
  });
  window.addEventListener("keydown",event=>{
    if(event.key==="/"&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||"")){event.preventDefault();if(currentView==="catalog")$("lessonSearch").focus();else if(currentView==="languages")$("languageSearch").focus();else{setView("catalog");setTimeout(()=>$("lessonSearch").focus(),50);}}
    if(event.key==="Escape"){$("academySidebar").classList.remove("open");$("academyScrim").classList.remove("show");}
  });
}
function runCurrentCode() {
  state.drafts[currentEditor]=$("codeEditor").value;saveState();
  if(currentEditor==="python")runPython();
  else runWebPreview();
}
async function verifyAdmin() {
  const generation=++authGeneration;
  $("gateTitle").textContent="관리자 권한을 확인하고 있어요.";
  $("gateMessage").textContent="로그인과 관리자 권한을 확인합니다.";
  $("academyGate").hidden=false;$("academyApp").hidden=true;
  try {
    if(!window.supabase||typeof window.supabase.createClient!=="function")throw new Error("인증 라이브러리를 불러오지 못했습니다.");
    if(!supabase){
      supabase=window.doriSupabase||window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
      window.doriSupabase=window.doriSupabase||supabase;
    }
    if(typeof window.DoriAdminAuth?.inspect!=="function")throw new Error("공통 관리자 인증 모듈을 불러오지 못했습니다.");
    if(typeof supabase.auth?.onAuthStateChange!=="function")throw new Error("로그인 상태 변경을 감시할 수 없습니다.");
    if(!authSubscription){
      const {data:listener}=supabase.auth.onAuthStateChange((event)=>{
        if(event==="SIGNED_IN"||event==="SIGNED_OUT"||event==="TOKEN_REFRESHED"||event==="USER_UPDATED")queueMicrotask(()=>{void verifyAdmin();});
      });
      authSubscription=listener?.subscription||null;
    }
    await window.DoriAdminAuth.completeEmailVerification(supabase);
    const access=await window.DoriAdminAuth.inspect(supabase);
    if(generation!==authGeneration)return;
    if(access.status==="signed_out"){
      $("gateTitle").textContent="로그인이 필요합니다.";
      $("gateMessage").textContent="돌이사이트에서 관리자 계정으로 로그인한 다음 다시 입장해 주세요.";
      return;
    }
    if(access.status!=="authorized"){
      $("gateTitle").textContent="관리자 권한이 없습니다.";
      $("gateMessage").textContent="이 학습 공간은 is_admin 권한과 레벨 10 이상이 확인된 계정만 이용할 수 있습니다.";
      return;
    }
    $("academyGate").hidden=true;$("academyApp").hidden=false;
    applyTheme(state.theme);bindUI();updateProgress();renderOverview();activateEditor("html");
  }catch(error){
    console.error("[DORI ACADEMY] Access check failed:",error);
    if(generation===authGeneration){$("gateTitle").textContent="권한을 확인할 수 없습니다."; $("gateMessage").textContent="연결 또는 인증 확인에 실패했습니다. 다시 시도해 주세요. ("+(error.message||"오류")+")";}
  }
}
$("gateRetry").addEventListener("click",verifyAdmin);
verifyAdmin();
})();