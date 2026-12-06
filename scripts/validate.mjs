import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const failures = [];
const htmlFiles = fs.readdirSync(root).filter((file) => file.endsWith('.html')).sort();
const requiredFiles = [
  'index.html', 'projects.html', 'generic.html', 'elements.html', '404.html',
  'assets/css/main.css', 'assets/main.js', 'src/main.ts', 'data/projects.json', 'robots.txt', 'sitemap.xml', 'vercel.json', 'project-iot.html', 'images/project-iot.svg',
];

for (const file of requiredFiles) {
  if (!fs.existsSync(path.join(root, file))) failures.push(`Required file is missing: ${file}`);
}

const idsByFile = new Map();
for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const title = html.match(/<title>(.*?)<\/title>/is)?.[1]?.trim();
  const main = /<main\b[^>]*\bid=["']main["']/i.test(html);
  if (!title) failures.push(`${file}: missing page title`);
  if (!main) failures.push(`${file}: missing main landmark with id="main"`);

  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/gi)].map((match) => match[1]);
  const seen = new Set();
  ids.forEach((id) => {
    if (seen.has(id)) failures.push(`${file}: duplicate id="${id}"`);
    seen.add(id);
  });
  idsByFile.set(file, seen);
}

for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const refs = [...html.matchAll(/\b(?:href|src|poster)=["']([^"']+)["']/gi)].map((match) => match[1]);
  for (const ref of refs) {
    if (/^(?:https?:|mailto:|tel:|javascript:|data:|\/\/)/i.test(ref)) continue;
    const [pathPart = '', hash = ''] = ref.split('#', 2);
    const cleanPath = pathPart.split('?')[0];
    const target = path.resolve(root, cleanPath || file);
    if (!fs.existsSync(target)) {
      failures.push(`${file}: missing local reference ${ref}`);
      continue;
    }
    if (hash && target.toString().endsWith('.html')) {
      const targetRelative = path.relative(root, target);
      const ids = idsByFile.get(targetRelative) ?? new Set();
      if (!ids.has(decodeURIComponent(hash))) failures.push(`${file}: missing anchor ${ref}`);
    }
  }
  if (html.includes('G-XXXXXXXXXX')) failures.push(`${file}: analytics placeholder was left in the page`);
  if (/href=["']https:\/\/github\.com\/zidan["']/i.test(html)) failures.push(`${file}: GitHub profile URL points to the wrong account`);
}

const projectsPath = path.join(root, 'data/projects.json');
if (fs.existsSync(projectsPath)) {
  let projects;
  try { projects = JSON.parse(fs.readFileSync(projectsPath, 'utf8')); }
  catch (error) { failures.push(`data/projects.json: invalid JSON (${error.message})`); projects = []; }
  if (!Array.isArray(projects)) failures.push('data/projects.json must contain an array');
  else {
    const projectIds = new Set();
    for (const project of projects) {
      if (!project.id || projectIds.has(project.id)) failures.push(`data/projects.json: missing or duplicate project id ${project.id ?? '(empty)'}`);
      projectIds.add(project.id);
      for (const field of ['number', 'title', 'description', 'category', 'href', 'image']) {
        if (typeof project[field] !== 'string' || !project[field].trim()) failures.push(`data/projects.json: ${project.id ?? 'unknown'} has an invalid ${field}`);
      }
      for (const field of ['href', 'image']) {
        if (typeof project[field] === 'string' && !fs.existsSync(path.resolve(root, project[field]))) {
          failures.push(`data/projects.json: ${project.id ?? 'unknown'} references missing ${field} ${project[field]}`);
        }
      }
    }
  }
}

const cssPath = path.join(root, 'assets/css/main.css');
if (fs.existsSync(cssPath)) {
  const css = fs.readFileSync(cssPath, 'utf8');
  if (!css.startsWith(':root') && !css.startsWith('@import url("./main-extra.css");:root')) failures.push('assets/css/main.css: expected the root tokens or the bundled secondary stylesheet import');
  if (css.includes('[data-theme="light"]')) failures.push('assets/css/main.css: the light theme should not be shipped');
}

const jsPath = path.join(root, 'assets/main.js');
if (fs.existsSync(jsPath)) {
  const js = fs.readFileSync(jsPath, 'utf8');
  if (!js.includes('initNavigation') || !js.includes('initProjectBrowser')) failures.push('assets/main.js: generated frontend bundle is missing required behavior');
}


// SEO: every indexable page has a self-referencing canonical and a useful description.
for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  if (!html.includes('name="description"')) failures.push(file + ': missing meta description');
  if (file !== '404.html' && !html.includes('rel="canonical"')) failures.push(file + ': missing canonical URL');
  if (file === '404.html' && !html.includes('noindex')) failures.push('404.html: should not be indexed');
  if (html.includes('class="brand"')) failures.push(file + ': obsolete top-left wordmark remains');
}
const homeHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
if (!homeHtml.includes('application/ld+json') || !homeHtml.includes('"@type": "Person"')) {
  failures.push('index.html: missing Person structured data');
}
const sitemapPath = path.join(root, 'sitemap.xml');
if (fs.existsSync(sitemapPath)) {
  const sitemap = fs.readFileSync(sitemapPath, 'utf8');
  const sitemapUrls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  if (!sitemapUrls.length) failures.push('sitemap.xml: no URLs found');
  if (sitemapUrls.some((url) => !url.startsWith('https://zidanz.my.id/'))) failures.push('sitemap.xml: contains a non-canonical host');
  for (const url of sitemapUrls) {
    const pathname = new URL(url).pathname;
    const file = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (!fs.existsSync(path.join(root, file))) failures.push('sitemap.xml: URL has no local page ' + url);
  }
}
const redirectsPath = path.join(root, 'vercel.json');
if (fs.existsSync(redirectsPath)) {
  try {
    const config = JSON.parse(fs.readFileSync(redirectsPath, 'utf8'));
    for (const redirect of config.redirects || []) {
      const target = redirect.destination ? redirect.destination.replace(/^\//, '') : '';
      if (target && !fs.existsSync(path.join(root, target))) failures.push('vercel.json: redirect target is missing ' + redirect.destination);
    }
  } catch (error) {
    failures.push('vercel.json: invalid JSON (' + error.message + ')');
  }
}
if (fs.existsSync(projectsPath)) {
  try {
    const projects = JSON.parse(fs.readFileSync(projectsPath, 'utf8'));
    const projectsHtml = fs.readFileSync(path.join(root, 'projects.html'), 'utf8');
    const cards = [...projectsHtml.matchAll(/data-project-card\b/g)].length;
    if (cards !== projects.length) failures.push('projects.html: ' + cards + ' cards do not match ' + projects.length + ' JSON project records');
    const indexCards = [...homeHtml.matchAll(/class="project-card\b/g)].length;
    if (indexCards !== projects.length) failures.push('index.html: ' + indexCards + ' featured cards do not match ' + projects.length + ' JSON project records');
    for (const project of projects) {
      if (!projectsHtml.includes('data-category="' + project.category + '"')) failures.push('projects.html: missing filter category ' + project.category);
    }
  } catch (error) {
    failures.push('project catalogue checks failed (' + error.message + ')');
  }
}

if (failures.length) {
  console.error(`Validation failed with ${failures.length} issue(s):`);
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exit(1);
}

console.log(`Validated ${htmlFiles.length} HTML pages, local references, anchors, project data, and frontend assets.`);
