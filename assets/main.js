"use strict";
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function initNavigation() {
    const header = document.getElementById('topbar');
    const toggle = document.getElementById('navToggle');
    const menu = document.getElementById('siteNav');
    const currentPage = document.body.dataset.page;
    if (!header || !toggle || !menu)
        return;
    const closeMenu = () => {
        menu.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Open navigation');
    };
    toggle.addEventListener('click', () => {
        const isOpen = toggle.getAttribute('aria-expanded') === 'true';
        menu.classList.toggle('is-open', !isOpen);
        toggle.setAttribute('aria-expanded', String(!isOpen));
        toggle.setAttribute('aria-label', isOpen ? 'Open navigation' : 'Close navigation');
    });
    menu.querySelectorAll('a').forEach((link) => {
        if (link.dataset.pageLink === currentPage)
            link.setAttribute('aria-current', 'page');
        link.addEventListener('click', closeMenu);
    });
    document.addEventListener('pointerdown', (event) => {
        if (event.target instanceof Node && !header.contains(event.target))
            closeMenu();
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            closeMenu();
            toggle.focus();
        }
    });
    window.addEventListener('resize', () => {
        if (window.innerWidth > 720)
            closeMenu();
    }, { passive: true });
}
function initScrollEffects() {
    const header = document.getElementById('topbar');
    const progress = document.createElement('div');
    progress.id = 'scroll-progress';
    progress.setAttribute('aria-hidden', 'true');
    document.body.appendChild(progress);
    let framePending = false;
    const update = () => {
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        const amount = scrollable > 0 ? window.scrollY / scrollable : 0;
        progress.style.transform = `scaleX(${Math.min(1, Math.max(0, amount))})`;
        header?.classList.toggle('is-scrolled', window.scrollY > 12);
        framePending = false;
    };
    const requestUpdate = () => {
        if (framePending)
            return;
        framePending = true;
        window.requestAnimationFrame(update);
    };
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate, { passive: true });
    update();
}
function initReveals() {
    const elements = Array.from(document.querySelectorAll('.reveal'));
    if (!elements.length)
        return;
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
        elements.forEach((element) => element.classList.add('is-visible'));
        return;
    }
    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting)
                return;
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });
    elements.forEach((element, index) => {
        element.style.setProperty('--reveal-delay', `${Math.min(index % 4, 3) * 65}ms`);
        observer.observe(element);
    });
}
function initProjectBrowser() {
    const cards = Array.from(document.querySelectorAll('[data-project-card]'));
    const buttons = Array.from(document.querySelectorAll('[data-filter]'));
    const search = document.querySelector('[data-project-search]');
    const count = document.querySelector('[data-project-count]');
    const emptyState = document.querySelector('[data-empty-state]');
    if (!cards.length || !buttons.length)
        return;
    let activeCategory = 'All';
    let query = '';
    const render = () => {
        let visible = 0;
        cards.forEach((card) => {
            const categoryMatches = activeCategory === 'All' || card.dataset.category === activeCategory;
            const text = `${card.dataset.search ?? ''} ${card.textContent ?? ''}`.toLocaleLowerCase();
            const queryMatches = !query || text.includes(query);
            const show = categoryMatches && queryMatches;
            card.classList.toggle('is-hidden', !show);
            if (show)
                visible += 1;
        });
        if (count)
            count.textContent = `Showing ${visible} of ${cards.length} projects`;
        emptyState?.classList.toggle('is-visible', visible === 0);
    };
    buttons.forEach((button) => {
        button.addEventListener('click', () => {
            activeCategory = button.dataset.filter ?? 'All';
            buttons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
            render();
        });
    });
    search?.addEventListener('input', () => {
        query = search.value.trim().toLocaleLowerCase();
        render();
    });
    render();
}
function initCardSpotlights() {
    if (prefersReducedMotion || !window.matchMedia('(hover: hover) and (pointer: fine)').matches)
        return;
    document.querySelectorAll('[data-spotlight]').forEach((card) => {
        card.addEventListener('pointermove', (event) => {
            const bounds = card.getBoundingClientRect();
            card.style.setProperty('--spot-x', `${event.clientX - bounds.left}px`);
            card.style.setProperty('--spot-y', `${event.clientY - bounds.top}px`);
        });
    });
}
function initFooterYear() {
    const year = String(new Date().getFullYear());
    document.querySelectorAll('[data-year]').forEach((element) => {
        element.textContent = year;
    });
}
function init() {
    initNavigation();
    initScrollEffects();
    initReveals();
    initProjectBrowser();
    initCardSpotlights();
    initFooterYear();
}
document.addEventListener('DOMContentLoaded', init, { once: true });
