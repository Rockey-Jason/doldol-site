import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (relativePath) => readFileSync(path.join(root, relativePath), "utf8");
const html = read("index.html");
const css = read("css/home.css");
const publicLandingCss = read("css/public-landing.css");
const worker = read("sw.js");

const globalProfile = read("js/dori-global-profile.js");
assert.match(globalProfile, /document\.currentScript\s*\|\|\s*document\.querySelector\(['"]script\[data-dori-global-profile\]['"]\)/,
  "The profile must derive its site root from its own injected script URL.");
assert.match(globalProfile, /function configureAccountLink\(anchor, path\)[\s\S]*?anchor\.dataset\.noTransition\s*=\s*"true"[\s\S]*?event\.preventDefault\(\)[\s\S]*?window\.location\.assign\(destination\)/,
  "Profile login/signup links must bypass page-transition interception and navigate directly.");
assert.equal((globalProfile.match(/configureAccountLink\(login, "login\.html"\)/g) || []).length, 2,
  "Both standalone and legacy profile menus must route login to login.html.");
assert.equal((globalProfile.match(/configureAccountLink\(signup, "signin\.html"\)/g) || []).length, 2,
  "Both standalone and legacy profile menus must route signup to signin.html.");
const githubPagesProfileRoot = new URL("../", "https://rockey-jason.github.io/doldol-site/js/dori-global-profile.js").href;
const cloudflareProfileRoot = new URL("../", "https://doldol.pages.dev/js/dori-global-profile.js").href;
assert.equal(new URL("login.html", githubPagesProfileRoot).href, "https://rockey-jason.github.io/doldol-site/login.html",
  "The profile login route must retain the GitHub Pages project base path.");
assert.equal(new URL("login.html", cloudflareProfileRoot).href, "https://doldol.pages.dev/login.html",
  "The profile login route must work on the Cloudflare root domain.");
assert.ok(worker.includes('js/dori-global-profile.js?v=20261231-global-profile-auth-nav-2'),
  "The installed PWA app shell must cache the current global profile navigation code.");


const navOpen = html.match(/<nav class="dori-search-discovery"[^>]*>/);
const navMatch = html.match(/<nav class="dori-search-discovery"[^>]*>([\s\S]*?)<\/nav>/);
assert.ok(navOpen && navMatch, "Homepage service discovery navigation must exist.");
assert.match(navOpen[0], /aria-labelledby="dori-discovery-title"/, "Navigation must have an accessible name.");
const nav = navMatch[1];
assert.match(nav, /<h2 id="dori-discovery-title">/, "Navigation must have a visible section heading.");

const groups = [...nav.matchAll(/<section class="dori-search-discovery-group"[^>]*>([\s\S]*?)<\/section>/g)];
assert.ok(groups.length >= 5, "Service links must be grouped into at least five categories.");

const groupNames = [];
const hrefs = [];
for (const [, groupHtml] of groups) {
  const heading = groupHtml.match(/<h3 id="[^"]+">([^<]+)<\/h3>/);
  assert.ok(heading, "Every service group must have a heading.");
  groupNames.push(heading[1].trim());

  const list = groupHtml.match(/<ul class="dori-search-discovery-links">([\s\S]*?)<\/ul>/);
  assert.ok(list, "Every service group must use a semantic link list.");
  const links = [...list[1].matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)];
  assert.ok(links.length > 0, "Every service group must have at least one link.");

  for (const [, href, label] of links) {
    assert.ok(href.startsWith("./"), "Service links must be site-relative.");
    assert.ok(!href.startsWith("../"), "Service links must remain inside the site.");
    hrefs.push(href);

    const relativeTarget = href.slice(2).split(/[?#]/, 1)[0];
    const absoluteTarget = path.resolve(root, relativeTarget || ".");
    assert.ok(existsSync(absoluteTarget), "Service link target must exist: " + href);
    if (statSync(absoluteTarget).isDirectory()) {
      assert.ok(existsSync(path.join(absoluteTarget, "index.html")), "Directory route must have index.html: " + href);
    }
  }
}
assert.equal(new Set(groupNames).size, groupNames.length, "Service group headings must be unique.");
assert.equal(new Set(hrefs).size, hrefs.length, "Service destinations must not be duplicated.");
assert.ok(hrefs.length >= 20, "Service discovery must expose at least 20 established routes.");

const description = html.match(/<meta name="description" content="([^"]+)">/);
assert.ok(description && description[1].length >= 70, "Homepage description must be meaningful.");
assert.match(html, /<link rel="canonical" href="https:\/\/rockey-jason\.github\.io\/doldol-site\/">/);
assert.match(html, /<meta property="og:image:alt" content="[^"]+">/);

const homeCssVersion = html.match(/href="css\/home\.css\?v=([^"]+)"/)?.[1];
assert.ok(homeCssVersion, "Homepage stylesheet must use an explicit version.");
assert.ok(worker.includes("css/home.css?v=" + homeCssVersion), "Service worker must cache the exact homepage stylesheet version.");
const publicLandingVersion = html.match(/href="css\/public-landing\.css\?v=([^"]+)"/)?.[1];
assert.ok(publicLandingVersion, "Logged-out homepage must load its dedicated landing stylesheet.");
assert.ok(worker.includes("css/public-landing.css?v=" + publicLandingVersion), "Service worker must cache the exact public landing stylesheet version.");
assert.ok(html.includes('id="공개소개랜딩"'), "A separate public landing section must exist.");
assert.ok(html.includes('href="./signin.html"') && html.includes('href="./login.html"'), "Public landing must link to the existing signup and login pages.");
assert.match(html, /<body class="인증확인중">/, "Private homepage content must wait until the initial auth state is known.");
assert.ok(html.includes('document.body.classList.remove("인증확인중")'), "Auth UI must release the pending state after session resolution.");
assert.match(publicLandingCss, /body\.로그아웃상태 #공개소개랜딩/, "Public landing must be shown only for logged-out visitors.");
assert.match(publicLandingCss, /prefers-reduced-motion:\s*reduce/, "Public landing animations must respect reduced-motion preferences.");
assert.match(publicLandingCss, /:focus-visible/, "Public landing links must retain visible keyboard focus.");
assert.match(css, /@media\s*\(max-width:\s*460px\)/, "Grouped navigation needs a narrow-screen layout.");
assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/, "Homepage motion must respect reduced-motion preferences.");
assert.match(css, /:focus-visible/, "Homepage navigation must expose keyboard focus.");
assert.match(css, /--accent:\s*#d9bd82/i, "Homepage brand accent must use the navy-and-gold palette.");

console.log("Homepage experience validation passed: " + groups.length + " categories, " + hrefs.length + " valid internal links, responsive/accessibility/SEO/cache checks passed.");
