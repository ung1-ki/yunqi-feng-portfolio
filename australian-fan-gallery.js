(function () {
    'use strict';

    const root = document.querySelector('[data-australian-fan]');
    const page = document.getElementById('australian-page');
    const contentArea = document.getElementById('content-area');
    if (!root || !page) return;

    const stage = root.querySelector('.australian-fan-stage');
    const cards = Array.from(root.querySelectorAll('.australian-fan-card'));
    const previousButton = root.querySelector('[data-australian-prev]');
    const nextButton = root.querySelector('[data-australian-next]');
    const dotsRoot = root.querySelector('[data-australian-dots]');
    const activeTitle = root.querySelector('[data-australian-title]');
    const modal = root.querySelector('[data-australian-modal]');
    const modalPlayer = root.querySelector('.australian-video-modal-player');
    const modalCloseButton = root.querySelector('.australian-video-modal-close');
    const modalCloseTargets = Array.from(root.querySelectorAll('[data-australian-close]'));
    const modalProgress = root.querySelector('[data-australian-progress]');
    const modalTime = root.querySelector('[data-australian-time]');
    const modalSound = root.querySelector('[data-australian-sound]');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const compactScreen = window.matchMedia('(max-width: 767px)');

    if (
        !stage || !cards.length || !previousButton || !nextButton || !dotsRoot
        || !modal || !modalPlayer || !modalCloseButton || !modalProgress || !modalTime || !modalSound
    ) return;

    let currentIndex = 0;
    let hoverIndex = -1;
    let fanDragging = false;
    let dragLastX = 0;
    let dragTravel = 0;
    let pendingDragX = 0;
    let dragOffset = 0;
    let dragVelocity = 0;
    let dragLastTime = 0;
    let dragFrameId = 0;
    let currentFanStep = 100;
    let pointerCardIndex = -1;
    let suppressCardClick = false;
    let resizeFrame = 0;
    let modalOpenIndex = -1;
    let modalGeneration = 0;
    let progressDragging = false;
    let pendingProgressRatio = null;
    let requestedProgressRatio = null;
    let progressFrameId = 0;
    let lastFocusedElement = null;

    const dots = cards.map(function (card, index) {
        const dot = document.createElement('button');
        dot.className = 'australian-fan-dot';
        dot.type = 'button';
        dot.setAttribute('aria-label', '切换到视频 ' + (index + 1));
        dot.addEventListener('click', function () {
            setCurrent(index);
        });
        dotsRoot.appendChild(dot);
        return dot;
    });

    function pageIsActive() {
        return page.classList.contains('active');
    }

    function signedOffset(index) {
        const count = cards.length;
        const half = Math.floor(count / 2);
        let difference = index - currentIndex;

        if (difference > half) difference -= count;
        if (difference < -half) difference += count;
        return difference;
    }

    function renderLayout() {
        const mobile = compactScreen.matches;
        const stageWidth = Math.max(stage.clientWidth, 320);
        const step = Math.max(
            mobile ? 62 : 88,
            Math.min(mobile ? 88 : 148, stageWidth / (mobile ? 5.2 : 9.15))
        );
        currentFanStep = step;

        cards.forEach(function (card, index) {
            const offset = signedOffset(index) + dragOffset;
            const distance = Math.abs(offset);
            const hovered = index === hoverIndex;
            const x = offset * step;
            const fanDrop = Math.pow(distance, 1.46) * (mobile ? 6.4 : 9.2);
            const y = fanDrop - (hovered ? (mobile ? 5 : 8) : 0);
            const rotation = offset * (mobile ? 6.2 : 6.8);
            const baseScale = Math.max(0.78, 1 - distance * (mobile ? 0.038 : 0.036));
            const scale = baseScale + (hovered ? 0.035 : 0);

            card.style.setProperty('--fan-x', x.toFixed(2) + 'px');
            card.style.setProperty('--fan-y', y.toFixed(2) + 'px');
            card.style.setProperty('--fan-rotation', rotation.toFixed(2) + 'deg');
            card.style.setProperty('--fan-scale', scale.toFixed(3));
            card.style.zIndex = hovered ? '220' : String(120 - distance);
            card.classList.toggle('is-current', index === currentIndex);
            card.classList.toggle('is-hovered', hovered);
            card.setAttribute('aria-pressed', index === currentIndex ? 'true' : 'false');
        });

        dots.forEach(function (dot, index) {
            dot.classList.toggle('is-current', index === currentIndex);
            dot.setAttribute('aria-current', index === currentIndex ? 'true' : 'false');
        });

        updateActiveTitle();
    }

    function updateActiveTitle() {
        if (!activeTitle) return;
        const title = cards[currentIndex].dataset.title || '';
        activeTitle.textContent = title + ' · 单击打开';
    }

    function ensureVideoSource(video) {
        if (!video || video.getAttribute('src')) return;
        const source = video.dataset.src;
        if (!source) return;
        video.src = source;
        video.load();
    }

    function pauseVideos() {
        cards.forEach(function (card) {
            const video = card.querySelector('video');
            if (video && !video.paused) video.pause();
            card.classList.remove('is-playing');
        });
    }

    function playCard(index) {
        if (!pageIsActive() || document.hidden || reducedMotion.matches) return;
        const card = cards[index];
        const video = card && card.querySelector('video');
        if (!video) return;

        pauseVideos();
        ensureVideoSource(video);
        video.muted = true;
        video.playsInline = true;
        card.classList.add('is-playing');

        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(function () {
                card.classList.remove('is-playing');
            });
        }
    }

    function resumeCurrentVideo() {
        playCard(currentIndex);
    }

    function setCurrent(index) {
        currentIndex = (index + cards.length) % cards.length;
        hoverIndex = -1;
        renderLayout();
        resumeCurrentVideo();
    }

    function formatTime(seconds) {
        if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
        const minutes = Math.floor(seconds / 60);
        const remainder = Math.floor(seconds % 60);
        return String(minutes).padStart(2, '0') + ':' + String(remainder).padStart(2, '0');
    }

    function updateModalProgress() {
        const duration = modalPlayer.duration;
        const currentTime = modalPlayer.currentTime;
        if (requestedProgressRatio !== null && Number.isFinite(duration) && duration > 0) {
            modalProgress.value = String(Math.round(requestedProgressRatio * 1000));
            modalTime.textContent = '正在加载中 · ' + Math.round(requestedProgressRatio * 100) + '%';
            return;
        }
        if (!progressDragging && Number.isFinite(duration) && duration > 0) {
            modalProgress.value = String(Math.round(currentTime / duration * 1000));
        }
        modalTime.textContent = formatTime(currentTime) + ' / ' + formatTime(duration);
    }

    function openModal(index) {
        const card = cards[index];
        const previewVideo = card && card.querySelector('video');
        const source = previewVideo && previewVideo.dataset.src;
        if (!card || !previewVideo || !source) return;

        const resumeTime = Number.isFinite(previewVideo.currentTime) ? previewVideo.currentTime : 0;
        currentIndex = index;
        hoverIndex = -1;
        renderLayout();
        pauseVideos();

        modalGeneration += 1;
        modalOpenIndex = index;
        lastFocusedElement = document.activeElement;
        modalPlayer.poster = previewVideo.getAttribute('poster') || '';
        modalPlayer.src = source;
        modalPlayer.muted = false;
        modalPlayer.volume = 1;
        modalProgress.value = '0';
        pendingProgressRatio = null;
        requestedProgressRatio = null;
        modalSound.textContent = '声音开启';
        modal.classList.add('is-open');
        modal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('australian-modal-open');

        const beginPlayback = function () {
            if (resumeTime > 0 && Number.isFinite(modalPlayer.duration)) {
                modalPlayer.currentTime = Math.min(resumeTime, Math.max(0, modalPlayer.duration - 0.25));
            }
            const playPromise = modalPlayer.play();
            if (playPromise && typeof playPromise.catch === 'function') {
                playPromise.catch(function () {
                    modalPlayer.muted = true;
                    modalSound.textContent = '声音关闭';
                    modalPlayer.play().catch(function () {});
                });
            }
        };

        if (modalPlayer.readyState >= 1) beginPlayback();
        else modalPlayer.addEventListener('loadedmetadata', beginPlayback, { once: true });
        modalCloseButton.focus({ preventScroll: true });
    }

    function closeModal(options) {
        if (modalOpenIndex < 0) return;
        const settings = options || {};
        const generation = ++modalGeneration;
        modalPlayer.pause();
        pendingProgressRatio = null;
        requestedProgressRatio = null;
        modal.classList.remove('is-open');
        modal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('australian-modal-open');
        modalOpenIndex = -1;

        window.setTimeout(function () {
            if (generation !== modalGeneration || modal.classList.contains('is-open')) return;
            modalPlayer.removeAttribute('src');
            modalPlayer.load();
            modalPlayer.removeAttribute('poster');
            modalProgress.value = '0';
            modalTime.textContent = '00:00 / 00:00';
        }, 380);

        if (settings.restoreFocus !== false && lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
            lastFocusedElement.focus({ preventScroll: true });
        }
        lastFocusedElement = null;

        if (settings.resumePreview !== false && pageIsActive()) {
            window.setTimeout(resumeCurrentVideo, 420);
        }
    }

    cards.forEach(function (card, index) {
        const video = card.querySelector('video');

        card.addEventListener('mouseenter', function () {
            if (compactScreen.matches) return;
            hoverIndex = index;
            renderLayout();
        });

        card.addEventListener('mouseleave', function () {
            if (hoverIndex !== index) return;
            hoverIndex = -1;
            renderLayout();
        });

        card.addEventListener('focus', function () {
            hoverIndex = index;
            renderLayout();
        });

        card.addEventListener('blur', function () {
            if (hoverIndex === index) hoverIndex = -1;
            renderLayout();
        });

        card.addEventListener('click', function () {
            if (suppressCardClick) return;
            openModal(index);
        });

        if (video) {
            video.addEventListener('error', function () {
                card.classList.add('is-unavailable');
                card.classList.remove('is-playing');
            });
            video.addEventListener('canplay', function () {
                card.classList.remove('is-unavailable');
            });
        }
    });

    previousButton.addEventListener('click', function () {
        setCurrent(currentIndex - 1);
    });

    nextButton.addEventListener('click', function () {
        setCurrent(currentIndex + 1);
    });

    stage.addEventListener('keydown', function (event) {
        if (event.key === 'ArrowLeft') {
            event.preventDefault();
            setCurrent(currentIndex - 1);
        }
        if (event.key === 'ArrowRight') {
            event.preventDefault();
            setCurrent(currentIndex + 1);
        }
    });

    function flushFanDrag() {
        if (dragFrameId) {
            cancelAnimationFrame(dragFrameId);
            dragFrameId = 0;
        }
        if (!pendingDragX) return;

        dragOffset += pendingDragX / Math.max(currentFanStep, 1);
        pendingDragX = 0;

        while (dragOffset <= -1) {
            currentIndex = (currentIndex + 1) % cards.length;
            dragOffset += 1;
        }
        while (dragOffset >= 1) {
            currentIndex = (currentIndex - 1 + cards.length) % cards.length;
            dragOffset -= 1;
        }
        renderLayout();
    }

    function scheduleFanDrag() {
        if (!dragFrameId) dragFrameId = requestAnimationFrame(flushFanDrag);
    }

    stage.addEventListener('pointerdown', function (event) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        fanDragging = true;
        dragLastX = event.clientX;
        dragTravel = 0;
        pendingDragX = 0;
        dragOffset = 0;
        dragVelocity = 0;
        dragLastTime = event.timeStamp;
        pointerCardIndex = cards.indexOf(event.target.closest('.australian-fan-card'));
        stage.classList.add('is-dragging');
        pauseVideos();
        stage.setPointerCapture(event.pointerId);
    });

    stage.addEventListener('pointermove', function (event) {
        if (!fanDragging) return;
        const deltaX = event.clientX - dragLastX;
        const deltaTime = Math.max(1, event.timeStamp - dragLastTime);
        dragLastX = event.clientX;
        dragLastTime = event.timeStamp;
        dragTravel += Math.abs(deltaX);
        pendingDragX += deltaX;
        const instantVelocity = deltaX / Math.max(currentFanStep, 1) / deltaTime;
        dragVelocity = dragVelocity * 0.62 + instantVelocity * 0.38;
        scheduleFanDrag();

        if (event.cancelable) event.preventDefault();
    });

    function finishPointer(event) {
        if (!fanDragging) return;
        flushFanDrag();
        fanDragging = false;
        stage.classList.remove('is-dragging');

        if (stage.hasPointerCapture(event.pointerId)) {
            stage.releasePointerCapture(event.pointerId);
        }

        const wasDrag = dragTravel > 7;
        const clickedCardIndex = pointerCardIndex;
        const projectedOffset = dragOffset + dragVelocity * 145;

        if (wasDrag && event.type !== 'pointercancel') {
            if (projectedOffset < -0.18) currentIndex = (currentIndex + 1) % cards.length;
            if (projectedOffset > 0.18) currentIndex = (currentIndex - 1 + cards.length) % cards.length;
        }

        dragOffset = 0;
        pendingDragX = 0;
        dragVelocity = 0;
        dragTravel = 0;
        pointerCardIndex = -1;
        renderLayout();

        suppressCardClick = true;
        if (!wasDrag && event.type !== 'pointercancel' && clickedCardIndex >= 0) {
            openModal(clickedCardIndex);
        } else if (pageIsActive()) {
            window.setTimeout(resumeCurrentVideo, 180);
        }
        window.setTimeout(function () {
            suppressCardClick = false;
        }, 0);
    }

    stage.addEventListener('pointerup', finishPointer);
    stage.addEventListener('pointercancel', finishPointer);

    modalCloseTargets.forEach(function (target) {
        target.addEventListener('click', function () {
            closeModal();
        });
    });

    function flushProgressSeek() {
        if (progressFrameId) {
            cancelAnimationFrame(progressFrameId);
            progressFrameId = 0;
        }
        if (pendingProgressRatio === null) return;
        const duration = modalPlayer.duration;
        if (Number.isFinite(duration) && duration > 0) {
            requestedProgressRatio = pendingProgressRatio;
            modalPlayer.currentTime = pendingProgressRatio * duration;
        }
        pendingProgressRatio = null;
    }

    function scheduleProgressSeek() {
        if (!progressFrameId) progressFrameId = requestAnimationFrame(flushProgressSeek);
    }

    function seekFromPointer(event) {
        const bounds = modalProgress.getBoundingClientRect();
        if (!bounds.width) return;
        const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
        modalProgress.value = String(Math.round(ratio * 1000));
        pendingProgressRatio = ratio;
        requestedProgressRatio = ratio;
        const duration = modalPlayer.duration;
        if (Number.isFinite(duration) && duration > 0) {
            modalTime.textContent = formatTime(ratio * duration) + ' / ' + formatTime(duration);
        }
        scheduleProgressSeek();
    }

    modalProgress.addEventListener('pointerdown', function (event) {
        event.preventDefault();
        progressDragging = true;
        modalProgress.setPointerCapture(event.pointerId);
        seekFromPointer(event);
    });

    modalProgress.addEventListener('pointermove', function (event) {
        if (!progressDragging) return;
        seekFromPointer(event);
    });

    function seekFromProgress() {
        const duration = modalPlayer.duration;
        if (!Number.isFinite(duration) || duration <= 0) return;
        requestedProgressRatio = Number(modalProgress.value) / 1000;
        modalPlayer.currentTime = requestedProgressRatio * duration;
    }

    modalProgress.addEventListener('input', function () {
        progressDragging = true;
        seekFromProgress();
        updateModalProgress();
    });

    function finishProgressDrag(event) {
        if (event && Number.isInteger(event.pointerId) && typeof event.clientX === 'number') {
            seekFromPointer(event);
        }
        flushProgressSeek();
        if (event && Number.isInteger(event.pointerId) && modalProgress.hasPointerCapture(event.pointerId)) {
            modalProgress.releasePointerCapture(event.pointerId);
        }
        seekFromProgress();
        progressDragging = false;
        window.setTimeout(updateModalProgress, 0);
    }

    modalProgress.addEventListener('pointerup', finishProgressDrag);
    modalProgress.addEventListener('pointercancel', finishProgressDrag);
    modalProgress.addEventListener('change', finishProgressDrag);
    modalPlayer.addEventListener('timeupdate', updateModalProgress);
    modalPlayer.addEventListener('loadedmetadata', updateModalProgress);
    modalPlayer.addEventListener('seeked', function () {
        if (requestedProgressRatio === null) {
            updateModalProgress();
            return;
        }

        const duration = modalPlayer.duration;
        const targetTime = requestedProgressRatio * duration;
        const tolerance = Math.max(0.75, duration * 0.015);
        if (Number.isFinite(targetTime) && Math.abs(modalPlayer.currentTime - targetTime) <= tolerance) {
            requestedProgressRatio = null;
        }
        updateModalProgress();
    });

    modalSound.addEventListener('click', function () {
        modalPlayer.muted = !modalPlayer.muted;
        modalSound.textContent = modalPlayer.muted ? '声音关闭' : '声音开启';
        if (modalPlayer.paused) modalPlayer.play().catch(function () {});
    });

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && modalOpenIndex >= 0) {
            event.preventDefault();
            closeModal();
        }
    });

    const pageObserver = new MutationObserver(function () {
        const active = pageIsActive();
        if (contentArea) contentArea.classList.toggle('australian-mode', active);
        if (active) {
            renderLayout();
            window.setTimeout(resumeCurrentVideo, 360);
        } else {
            closeModal({ restoreFocus: false, resumePreview: false });
            pauseVideos();
        }
    });
    pageObserver.observe(page, { attributes: true, attributeFilter: ['class'] });

    document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
            pauseVideos();
            if (modalOpenIndex >= 0) modalPlayer.pause();
        } else if (pageIsActive()) {
            if (modalOpenIndex >= 0) modalPlayer.play().catch(function () {});
            else resumeCurrentVideo();
        }
    }, { passive: true });

    window.addEventListener('resize', function () {
        if (resizeFrame) cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(renderLayout);
    }, { passive: true });

    reducedMotion.addEventListener('change', function () {
        if (reducedMotion.matches) pauseVideos();
        else resumeCurrentVideo();
    });

    renderLayout();
}());
