"use strict";
const root = document.documentElement;
const body = document.body;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function getStoredTheme() {
    try {
        const value = localStorage.getItem('theme');
        return value === 'light' || value === 'dark' ? value : null;
    }
    catch {
        return null;
    }
}
function setTheme(theme) {
    if (theme === 'light')
        root.setAttribute('data-theme', 'light');
    else
        root.removeAttribute('data-theme');
    const button = document.getElementById('themeBtn');
    if (button) {
        const light = theme === 'light';
        button.textContent = light ? '☀' : '☾';
        button.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
        button.setAttribute('aria-pressed', String(light));
    }
    try {
        localStorage.setItem('theme', theme);
    }
    catch { /* storage is optional */ }
}
function initTheme() {
    const initial = getStoredTheme() ?? 'dark';
    setTheme(initial);
    document.getElementById('themeBtn')?.addEventListener('click', () => {
        setTheme(root.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
    });
}
function initHeader() {
    const topbar = document.getElementById('topbar');
    if (!topbar)
        return;
    const update = () => { topbar.classList.toggle('scrolled', window.scrollY > 8); };
    update();
    window.addEventListener('scroll', () => { update(); }, { passive: true });
}
function initPageState() {
    body.classList.add('js-ready', 'page-ready');
}
function initPageTransitions() {
    if (reduceMotion)
        return;
    document.querySelectorAll('a[href]').forEach((link) => {
        const href = link.getAttribute('href');
        if (!href || href.startsWith('#') || /^(https?:|mailto:|tel:)/i.test(href))
            return;
        if (link.target === '_blank' || link.hasAttribute('download'))
            return;
        link.addEventListener('click', (event) => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
                return;
            event.preventDefault();
            body.classList.remove('page-ready');
            body.classList.add('page-exit');
            window.setTimeout(() => { window.location.href = href; }, 220);
        });
    });
}
function initScrollProgress() {
    if (reduceMotion)
        return;
    const progress = document.createElement('div');
    progress.id = 'scroll-progress';
    progress.setAttribute('aria-hidden', 'true');
    body.appendChild(progress);
    let ticking = false;
    const update = () => {
        const documentElement = document.documentElement;
        const max = documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? window.scrollY / max : 0;
        progress.style.transform = `scaleX(${ratio})`;
        ticking = false;
    };
    window.addEventListener('scroll', () => {
        if (ticking)
            return;
        ticking = true;
        requestAnimationFrame(update);
    }, { passive: true });
    update();
}
function initReveal() {
    const targets = document.querySelectorAll('[data-reveal]');
    if (reduceMotion || !('IntersectionObserver' in window))
        return;
    targets.forEach((el) => el.classList.add('pre-reveal'));
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting)
                return;
            entry.target.classList.remove('pre-reveal');
            observer.unobserve(entry.target);
        });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    targets.forEach((el) => observer.observe(el));
}
function initMotionReveal(scope = document) {
    if (reduceMotion || !('IntersectionObserver' in window))
        return;
    const targets = scope.querySelectorAll('.index-row, .index-row-static, .case-media, .case-text > *, footer .footer-grid > *');
    if (!targets.length)
        return;
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting)
                return;
            const target = entry.target;
            target.classList.add('is-visible');
            observer.unobserve(target);
        });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    targets.forEach((el, index) => {
        el.classList.add('motion-reveal');
        el.style.setProperty('--motion-delay', `${Math.min((index % 6) * 45, 225)}ms`);
        observer.observe(el);
    });
}
function projectRow(project) {
    const row = document.createElement('a');
    row.className = 'index-row';
    row.href = project.href;
    row.dataset.category = project.category;
    row.innerHTML = `
    <span class="index-num">${project.number}</span>
    <div class="index-main"><h3>${escapeHtml(project.title)}</h3><p>${escapeHtml(project.description)}</p></div>
    <span class="index-tag">${escapeHtml(project.category)}</span>
    <span class="index-thumb"><img src="${escapeHtml(project.image)}" alt="" loading="lazy"></span>
  `;
    return row;
}
function escapeHtml(value) {
    return value.replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char] ?? char);
}
async function getProjects() {
    const candidates = ['/api/projects', 'data/projects.json'];
    for (const url of candidates) {
        try {
            const response = await fetch(url, { headers: { Accept: 'application/json' } });
            if (!response.ok)
                continue;
            const data = await response.json();
            if (!Array.isArray(data))
                continue;
            return data;
        }
        catch {
            // Static hosting may not expose the API. Try the JSON source next.
        }
    }
    return null;
}
async function initProjectData() {
    const list = document.querySelector('[data-project-list]');
    if (!list)
        return;
    const projects = await getProjects();
    if (!projects?.length) {
        initProjectFilter(list);
        return;
    }
    const fragment = document.createDocumentFragment();
    projects.forEach((project) => fragment.appendChild(projectRow(project)));
    list.replaceChildren(fragment);
    list.setAttribute('data-filterable', '');
    initProjectFilter(list);
    initMotionReveal(list);
}
function initProjectFilter(list = document.querySelector('.index-list[data-filterable]') ?? document.body) {
    if (!list.matches('.index-list'))
        return;
    if (list.previousElementSibling?.classList.contains('filter-bar'))
        return;
    const rows = Array.from(list.querySelectorAll('.index-row'));
    if (!rows.length)
        return;
    const categories = ['All', ...Array.from(new Set(rows.map((row) => row.dataset.category).filter(Boolean)))];
    const bar = document.createElement('div');
    bar.className = 'filter-bar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Filter projects');
    categories.forEach((category) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `filter-btn${category === 'All' ? ' active' : ''}`;
        button.textContent = category;
        button.dataset.filter = category;
        button.setAttribute('aria-pressed', String(category === 'All'));
        bar.appendChild(button);
    });
    list.parentNode?.insertBefore(bar, list);
    bar.addEventListener('click', (event) => {
        const target = event.target;
        if (!(target instanceof HTMLButtonElement))
            return;
        const selected = target.dataset.filter ?? 'All';
        bar.querySelectorAll('.filter-btn').forEach((button) => {
            const active = button === target;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
        });
        rows.forEach((row) => {
            const visible = selected === 'All' || row.dataset.category === selected;
            row.classList.toggle('project-card-hidden', !visible);
        });
    });
}
function init() {
    initTheme();
    initHeader();
    initPageState();
    initPageTransitions();
    initScrollProgress();
    initReveal();
    initMotionReveal();
    const projectList = document.querySelector('.index-list[data-project-list]');
    if (projectList) {
        void initProjectData();
    }
    else {
        initProjectFilter();
    }
}
document.addEventListener('DOMContentLoaded', init, { once: true });
