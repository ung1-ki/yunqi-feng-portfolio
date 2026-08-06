(function () {
    'use strict';

    const SCRIPT_PAGE_COUNT = 11;
    const scriptPage = document.getElementById('script-page');
    const shell = document.getElementById('script-flip-shell');
    const bookElement = document.getElementById('script-flipbook');
    const loadingElement = document.getElementById('script-flip-loading');
    const loadingProgress = document.getElementById('script-flip-load-progress');
    const pageStatus = document.getElementById('script-page-status');
    const firstButton = document.getElementById('script-first-page');
    const previousButton = document.getElementById('script-prev-page');
    const nextButton = document.getElementById('script-next-page');
    const lastButton = document.getElementById('script-last-page');
    const pageViewer = document.getElementById('script-page-viewer');
    const pageViewerStage = document.getElementById('script-page-viewer-stage');
    const pageViewerFrame = document.getElementById('script-page-viewer-frame');
    const pageViewerLabel = document.getElementById('script-page-viewer-label');
    const pageViewerClose = document.getElementById('script-page-viewer-close');
    const PDF_URL = './scripts/A%20Love%20in%20Tavis.pdf';

    let pageFlip = null;
    let isInitializing = false;
    let isInitialized = false;
    let viewerCloseTimer = null;
    let viewerTrigger = null;
    let pagePointer = null;
    let pencilCursor = null;
    let pencilCursorFrame = 0;
    let pencilCursorX = -100;
    let pencilCursorY = -100;

    if (!scriptPage || !shell || !bookElement) return;

    function setLoadingProgress(loaded, total) {
        if (!loadingProgress) return;
        const percent = total > 0 ? Math.round((loaded / total) * 100) : 100;
        loadingProgress.textContent = `${percent}%`;
    }

    function waitForScriptImages() {
        const images = Array.from(bookElement.querySelectorAll('img'));
        let loaded = 0;

        images.forEach((image) => {
            image.loading = 'eager';
            image.fetchPriority = 'high';
        });

        setLoadingProgress(loaded, images.length);

        return Promise.all(images.map((image) => new Promise((resolve) => {
            let settled = false;

            const finish = () => {
                if (settled) return;
                settled = true;

                const decode = typeof image.decode === 'function' && image.naturalWidth
                    ? image.decode().catch(() => undefined)
                    : Promise.resolve();

                decode.then(() => {
                    loaded += 1;
                    setLoadingProgress(loaded, images.length);
                    resolve();
                });
            };

            if (image.complete) {
                finish();
                return;
            }

            image.addEventListener('load', finish, { once: true });
            image.addEventListener('error', finish, { once: true });
        })));
    }

    function getSpreadLabel(index, physicalPageCount) {
        if (index <= 0) return `Cover · 1 / ${SCRIPT_PAGE_COUNT}`;
        if (index >= physicalPageCount - 1) return `Back cover · ${SCRIPT_PAGE_COUNT} / ${SCRIPT_PAGE_COUNT}`;

        const firstVisiblePage = Math.min(index + 1, SCRIPT_PAGE_COUNT);
        const secondVisiblePage = Math.min(index + 2, SCRIPT_PAGE_COUNT);

        if (firstVisiblePage === secondVisiblePage) {
            return `Page ${firstVisiblePage} / ${SCRIPT_PAGE_COUNT}`;
        }

        return `Pages ${firstVisiblePage}-${secondVisiblePage} / ${SCRIPT_PAGE_COUNT}`;
    }

    function updateControls(index) {
        if (!pageFlip) return;

        const pageCount = pageFlip.getPageCount();
        const atStart = index <= 0;
        const atEnd = index >= pageCount - 1;

        shell.dataset.bookPosition = atStart ? 'cover' : atEnd ? 'back' : 'spread';

        if (pageStatus) pageStatus.textContent = getSpreadLabel(index, pageCount);
        if (firstButton) firstButton.disabled = atStart;
        if (previousButton) previousButton.disabled = atStart;
        if (nextButton) nextButton.disabled = atEnd;
        if (lastButton) lastButton.disabled = atEnd;
    }

    function isPageViewerOpen() {
        return Boolean(pageViewer && !pageViewer.hidden);
    }

    function hidePencilCursor() {
        if (!pencilCursor) return;
        pencilCursor.classList.remove('is-visible', 'is-pressed');
    }

    function updatePencilCursorPosition() {
        pencilCursorFrame = 0;
        if (!pencilCursor) return;
        pencilCursor.style.setProperty('--pencil-x', `${pencilCursorX}px`);
        pencilCursor.style.setProperty('--pencil-y', `${pencilCursorY}px`);
    }

    function isPointerOverBookPage(event) {
        const target = event.target instanceof Element ? event.target : null;
        const page = target?.closest('.page');
        return Boolean(page && bookElement.contains(page));
    }

    function bindPencilCursor() {
        const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
        if (!finePointer.matches || reduceMotion.matches || pencilCursor) return;

        pencilCursor = document.createElement('div');
        pencilCursor.className = 'script-pencil-cursor';
        pencilCursor.setAttribute('aria-hidden', 'true');
        pencilCursor.innerHTML = [
            '<span class="script-pencil-cursor__lead"></span>',
            '<span class="script-pencil-cursor__wood"></span>',
            '<span class="script-pencil-cursor__body"></span>',
            '<span class="script-pencil-cursor__ferrule"></span>',
            '<span class="script-pencil-cursor__eraser"></span>'
        ].join('');
        document.body.appendChild(pencilCursor);
        document.body.classList.add('script-pencil-cursor-enabled');

        bookElement.addEventListener('pointerenter', (event) => {
            if (event.pointerType !== 'mouse' || isPageViewerOpen() || !isPointerOverBookPage(event)) return;
            pencilCursorX = event.clientX;
            pencilCursorY = event.clientY;
            updatePencilCursorPosition();
            pencilCursor.classList.add('is-visible');
        });

        bookElement.addEventListener('pointermove', (event) => {
            if (event.pointerType !== 'mouse' || isPageViewerOpen()) return;
            if (!isPointerOverBookPage(event)) {
                hidePencilCursor();
                return;
            }
            pencilCursorX = event.clientX;
            pencilCursorY = event.clientY;
            pencilCursor.classList.add('is-visible');
            if (!pencilCursorFrame) {
                pencilCursorFrame = requestAnimationFrame(updatePencilCursorPosition);
            }
        });

        bookElement.addEventListener('pointerleave', hidePencilCursor);
        bookElement.addEventListener('pointerdown', (event) => {
            if (event.button === 0 && event.pointerType === 'mouse') {
                pencilCursor.classList.add('is-pressed');
            }
        }, true);

        window.addEventListener('pointermove', (event) => {
            if (event.pointerType !== 'mouse') return;
            if (!isPointerOverBookPage(event) || !scriptPage.classList.contains('active')) {
                hidePencilCursor();
            }
        }, true);

        window.addEventListener('pointerup', () => pencilCursor?.classList.remove('is-pressed'), true);
        window.addEventListener('pointercancel', () => pencilCursor?.classList.remove('is-pressed'), true);
        window.addEventListener('blur', hidePencilCursor);
    }

    function openPageViewer(image) {
        if (!pageViewer || !pageViewerFrame || !pageViewerClose || !image) return;

        const page = image.closest('.page');
        const pageIndex = Number(page?.dataset.page);
        if (!Number.isInteger(pageIndex) || pageIndex < 0 || pageIndex >= SCRIPT_PAGE_COUNT) return;

        if (viewerCloseTimer) {
            window.clearTimeout(viewerCloseTimer);
            viewerCloseTimer = null;
        }

        viewerTrigger = image;
        hidePencilCursor();
        pageViewerFrame.src = `${PDF_URL}#page=${pageIndex + 1}&zoom=page-width`;
        if (pageViewerLabel) {
            pageViewerLabel.textContent = pageIndex === 0 ? 'Cover preview' : `Page ${pageIndex} preview`;
        }

        pageViewer.hidden = false;
        document.body.classList.add('script-page-viewer-open');
        requestAnimationFrame(() => {
            pageViewer.classList.add('is-open');
            pageViewerClose.focus({ preventScroll: true });
        });
    }

    function closePageViewer() {
        if (!pageViewer || !pageViewerFrame || pageViewer.hidden) return;

        pageViewer.classList.remove('is-open');
        document.body.classList.remove('script-page-viewer-open');

        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        viewerCloseTimer = window.setTimeout(() => {
            pageViewer.hidden = true;
            pageViewerFrame.src = 'about:blank';
            viewerCloseTimer = null;

            if (viewerTrigger instanceof HTMLElement && viewerTrigger.isConnected) {
                viewerTrigger.focus({ preventScroll: true });
            }
            viewerTrigger = null;
        }, reduceMotion ? 0 : 240);
    }

    function bindPageViewer() {
        if (!pageViewer || !pageViewerFrame || !pageViewerClose) return;

        if (pageViewer.parentElement !== document.body) {
            document.body.appendChild(pageViewer);
        }

        bookElement.addEventListener('pointerdown', (event) => {
            if (event.button !== 0 || isPageViewerOpen()) return;

            const image = event.target instanceof Element ? event.target.closest('.script-image') : null;
            if (!image) return;

            pagePointer = {
                image,
                x: event.clientX,
                y: event.clientY,
                moved: false
            };
        }, true);

        window.addEventListener('pointermove', (event) => {
            if (!pagePointer) return;
            const distance = Math.hypot(event.clientX - pagePointer.x, event.clientY - pagePointer.y);
            if (distance > 8) pagePointer.moved = true;
        }, true);

        window.addEventListener('pointerup', () => {
            if (!pagePointer) return;
            const pointer = pagePointer;
            pagePointer = null;

            if (!pointer.moved && scriptPage.classList.contains('active')) {
                requestAnimationFrame(() => openPageViewer(pointer.image));
            }
        }, true);

        window.addEventListener('pointercancel', () => {
            pagePointer = null;
        }, true);

        pageViewerClose.addEventListener('click', closePageViewer);
        pageViewer.addEventListener('click', (event) => {
            if (event.target === pageViewer || event.target === pageViewerStage) closePageViewer();
        });

        window.addEventListener('keydown', (event) => {
            if (!isPageViewerOpen()) return;

            if (event.key === 'Escape') {
                event.preventDefault();
                closePageViewer();
            }

            if (event.key === 'Tab') {
                event.preventDefault();
                pageViewerClose.focus({ preventScroll: true });
            }
        });
    }

    function bindControls() {
        firstButton?.addEventListener('click', () => pageFlip?.flip(0, 'top'));
        previousButton?.addEventListener('click', () => pageFlip?.flipPrev('top'));
        nextButton?.addEventListener('click', () => pageFlip?.flipNext('top'));
        lastButton?.addEventListener('click', () => {
            if (!pageFlip) return;
            pageFlip.flip(pageFlip.getPageCount() - 1, 'top');
        });

        window.addEventListener('keydown', (event) => {
            if (!isInitialized || !scriptPage.classList.contains('active')) return;
            if (isPageViewerOpen()) return;
            if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;

            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                pageFlip?.flipPrev('top');
            }

            if (event.key === 'ArrowRight') {
                event.preventDefault();
                pageFlip?.flipNext('top');
            }

            if (event.key === 'Home') {
                event.preventDefault();
                pageFlip?.flip(0, 'top');
            }

            if (event.key === 'End' && pageFlip) {
                event.preventDefault();
                pageFlip.flip(pageFlip.getPageCount() - 1, 'top');
            }
        });
    }

    async function initializeFlipbook() {
        if (isInitialized || isInitializing || !scriptPage.classList.contains('active')) return;

        isInitializing = true;
        shell.classList.add('is-loading');

        try {
            await waitForScriptImages();

            if (!window.St || typeof window.St.PageFlip !== 'function') {
                throw new Error('PageFlip library is unavailable.');
            }

            const pages = bookElement.querySelectorAll('.page');

            pageFlip = new window.St.PageFlip(bookElement, {
                width: 500,
                height: 667,
                size: 'stretch',
                minWidth: 360,
                maxWidth: 420,
                minHeight: 440,
                maxHeight: 560,
                drawShadow: true,
                flippingTime: 920,
                usePortrait: false,
                startZIndex: 10,
                autoSize: true,
                maxShadowOpacity: 0.42,
                showCover: true,
                useMouseEvents: true,
                showPageCorners: true,
                disableFlipByClick: true
            });

            pageFlip.on('init', (event) => {
                isInitialized = true;
                isInitializing = false;
                shell.classList.remove('is-loading');
                shell.classList.add('is-ready');
                if (loadingElement) loadingElement.hidden = true;
                updateControls(event.data.page);
            });

            pageFlip.on('flip', (event) => {
                updateControls(event.data);
            });

            pageFlip.on('changeState', (event) => {
                shell.dataset.flipState = event.data;
            });

            pageFlip.loadFromHTML(pages);
            bindControls();
            bindPageViewer();
            bindPencilCursor();
        } catch (error) {
            isInitializing = false;
            shell.classList.remove('is-loading');
            shell.classList.add('has-error');
            if (loadingElement) {
                loadingElement.hidden = false;
                loadingElement.querySelector('span').textContent = 'Unable to prepare screenplay';
            }
            console.error(error);
        }
    }

    function scheduleInitialization() {
        if (!scriptPage.classList.contains('active')) return;
        requestAnimationFrame(() => requestAnimationFrame(initializeFlipbook));
    }

    const pageVisibilityObserver = new MutationObserver(() => {
        if (!scriptPage.classList.contains('active')) hidePencilCursor();
        scheduleInitialization();
    });
    pageVisibilityObserver.observe(scriptPage, { attributes: true, attributeFilter: ['class'] });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleInitialization, { once: true });
    } else {
        scheduleInitialization();
    }
})();
