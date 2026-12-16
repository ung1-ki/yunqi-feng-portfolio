document.addEventListener('DOMContentLoaded', function initPath() {
    const gallery = document.querySelector('[data-weibo-path-gallery]');
    const page = document.getElementById('weibo-page');
    const contentArea = document.getElementById('content-area');

    if (!gallery || !page) {
        return;
    }

    const compact = window.matchMedia('(max-width: 767px), (max-width: 900px) and (pointer: coarse)');
    if (compact.matches && page.querySelector('.wb-mobile[data-ready]')) {
        compact.addEventListener('change', function startDesktop() {
            if (compact.matches) return;
            compact.removeEventListener('change', startDesktop);
            initPath();
        });
        return;
    }

    const svg = gallery.querySelector('.weibo-path-svg');
    const path = gallery.querySelector('.weibo-path-line');
    const seedItems = Array.from(gallery.querySelectorAll('.weibo-path-item'));
    const videoDrawer = gallery.querySelector('[data-weibo-video-drawer]');
    const videoDrawerToggle = videoDrawer ? videoDrawer.querySelector('.weibo-video-drawer-toggle') : null;
    const videoDrawerContent = videoDrawer ? videoDrawer.querySelector('.weibo-video-drawer-content') : null;
    const drawerVideos = videoDrawer ? Array.from(videoDrawer.querySelectorAll('video[data-src]')) : [];

    for (let repeatIndex = 1; repeatIndex < 5; repeatIndex += 1) {
        seedItems.forEach(function (seedItem) {
            const clone = seedItem.cloneNode(true);
            const cloneImage = clone.querySelector('img');
            clone.setAttribute('aria-hidden', 'true');
            clone.setAttribute('tabindex', '-1');
            clone.removeAttribute('aria-label');
            if (cloneImage) {
                cloneImage.alt = '';
            }
            gallery.appendChild(clone);
        });
    }

    const items = Array.from(gallery.querySelectorAll('.weibo-path-item'));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobileLayout = window.matchMedia('(max-width: 767px)');
    const initialReadyCount = mobileLayout.matches ? 10 : 16;
    let galleryImagesReady = false;
    let galleryImagesPromise = null;
    let galleryImagesCompleted = 0;
    let galleryImagesTotal = 0;
    const galleryProgressListeners = [];

    function publishGalleryProgress() {
        const progress = galleryImagesTotal
            ? galleryImagesCompleted / galleryImagesTotal * 100
            : 0;

        galleryProgressListeners.forEach(function (listener) {
            listener(progress);
        });
    }

    function registerGalleryProgress(listener) {
        if (typeof listener !== 'function') {
            return;
        }

        if (!galleryProgressListeners.includes(listener)) {
            galleryProgressListeners.push(listener);
        }

        listener(galleryImagesReady ? 100 : (
            galleryImagesTotal ? galleryImagesCompleted / galleryImagesTotal * 100 : 0
        ));
    }

    function waitForGalleryImage(image) {
        return new Promise(function (resolve) {
            const finish = function () {
                if (typeof image.decode !== 'function' || !image.naturalWidth) {
                    resolve();
                    return;
                }

                image.decode().catch(function () {
                    return undefined;
                }).then(resolve);
            };

            if (image.complete) {
                finish();
                return;
            }

            image.addEventListener('load', finish, { once: true });
            image.addEventListener('error', resolve, { once: true });
        });
    }

    function prepareWeiboGalleryImages(reportProgress) {
        registerGalleryProgress(reportProgress);

        if (galleryImagesReady) {
            return Promise.resolve();
        }

        if (galleryImagesPromise) {
            return galleryImagesPromise;
        }

        const galleryImages = items.map(function (item) {
            return item.querySelector('img');
        }).filter(Boolean);

        galleryImagesTotal = galleryImages.length;
        galleryImagesCompleted = 0;

        items.forEach(function (item, index) {
            const image = item.querySelector('img');
            if (!image) {
                return;
            }

            image.loading = 'eager';
            image.fetchPriority = index < 8
                ? 'high'
                : (index < initialReadyCount ? 'auto' : 'low');
        });

        galleryImagesPromise = Promise.all(galleryImages.map(function (image) {
            return waitForGalleryImage(image).then(function () {
                galleryImagesCompleted += 1;
                publishGalleryProgress();
            });
        })).then(function () {
            galleryImagesReady = true;
            gallery.classList.add('is-media-ready');
            publishGalleryProgress();
        });

        return galleryImagesPromise;
    }

    window.prepareWeiboGalleryImages = prepareWeiboGalleryImages;
    window.isWeiboGalleryReady = function () {
        return galleryImagesReady;
    };

    const allMediaPaths = Array.from({ length: 90 }, function (_, index) {
        return './images/weibo/weibo-' + String(index + 1).padStart(3, '0') + '.webp';
    });
    // 原图 398–406 对应的乱序文件降低为约三分之一的出现频率，并避开首屏 40 张。
    const lowFrequencyFileNumbers = new Set([4, 5, 9, 18, 22, 28, 45, 53, 64]);
    const regularMediaPaths = allMediaPaths.filter(function (_, index) {
        return !lowFrequencyFileNumbers.has(index + 1);
    });
    const lowFrequencyMediaPaths = allMediaPaths.filter(function (_, index) {
        return lowFrequencyFileNumbers.has(index + 1);
    });
    const mediaPaths = regularMediaPaths.slice(0, 40);
    let lowFrequencyIndex = 0;

    for (let index = 40; index < regularMediaPaths.length * 3; index += 1) {
        mediaPaths.push(regularMediaPaths[index % regularMediaPaths.length]);

        if ((index - 39) % 22 === 0 && lowFrequencyIndex < lowFrequencyMediaPaths.length) {
            mediaPaths.push(lowFrequencyMediaPaths[lowFrequencyIndex]);
            lowFrequencyIndex += 1;
        }
    }
    const desktopPath = 'M-120 188C-70 190 -25 192 1 209.434C58.5872 255.935 387.926 325.938 482.583 209.434C600.905 63.8051 525.516 -43.2211 427.332 19.9613C329.149 83.1436 352.902 242.723 515.041 267.302C644.752 286.966 943.56 181.94 995 156.5C1035 137 1075 132 1120 130';
    const mobilePath = 'M180 8C42 55 48 170 180 202C312 234 314 344 180 376C46 408 52 522 180 592';
    let pathLength = 0;
    let globalProgress = 0;
    let frameId = 0;
    let lastTime = 0;
    let paused = false;
    let speedFactor = 1;
    let targetSpeedFactor = 1;
    const hoverSpeedFactor = 0.18;
    let isDragging = false;
    let dragLastX = 0;
    let dragTravel = 0;
    let pendingDragX = 0;
    let dragFrameId = 0;
    let suppressClick = false;
    let nextMediaIndex = items.length % mediaPaths.length;
    let videoDrawerOpen = false;
    let drawerVideosHydrated = false;
    let wheelDistance = 0;
    let wheelDirection = 0;
    let wheelResetId = 0;

    function hydrateDrawerVideos() {
        if (drawerVideosHydrated) {
            return;
        }

        drawerVideos.forEach(function (video) {
            if (video.dataset.src && !video.getAttribute('src')) {
                video.preload = 'metadata';
                video.src = video.dataset.src;
                video.load();
            }
        });
        drawerVideosHydrated = true;
    }

    const pageActivityObserver = new MutationObserver(function () {
        if (page.classList.contains('active')) {
            hydrateDrawerVideos();
        }
    });

    pageActivityObserver.observe(page, {
        attributes: true,
        attributeFilter: ['class']
    });

    if (page.classList.contains('active')) {
        hydrateDrawerVideos();
    }

    function setVideoDrawer(open) {
        if (!videoDrawer || !videoDrawerToggle || !videoDrawerContent) {
            return;
        }

        videoDrawerOpen = open;
        videoDrawer.classList.toggle('is-open', open);
        gallery.classList.toggle('has-video-drawer-open', open);
        videoDrawerToggle.setAttribute('aria-expanded', String(open));
        videoDrawerContent.setAttribute('aria-hidden', String(!open));
        videoDrawerContent.toggleAttribute('inert', !open);

        if (open) {
            hydrateDrawerVideos();
        } else {
            drawerVideos.forEach(function (video) {
                video.pause();
            });
        }
    }

    function setImageRatio(item) {
        const image = item.querySelector('img');
        const card = item.querySelector('.weibo-path-card');

        if (!image || !card) {
            return;
        }

        const update = function () {
            if (image.naturalWidth && image.naturalHeight) {
                card.style.setProperty('--image-ratio', image.naturalWidth + ' / ' + image.naturalHeight);
            }
        };

        if (image.complete) {
            update();
        } else {
            image.addEventListener('load', update, { once: true });
        }
    }

    function setItemMedia(item, mediaIndex, refreshRatio) {
        const image = item.querySelector('img');

        if (!image || !mediaPaths.length) {
            return;
        }

        const normalizedIndex = ((mediaIndex % mediaPaths.length) + mediaPaths.length) % mediaPaths.length;
        image.src = mediaPaths[normalizedIndex];
        image.alt = item.getAttribute('aria-hidden') === 'true'
            ? ''
            : '新浪微博项目作品预览图 ' + (normalizedIndex + 1);
        item.dataset.mediaIndex = String(normalizedIndex);

        if (refreshRatio) {
            setImageRatio(item);
        }
    }

    function applyResponsivePath() {
        if (mobileLayout.matches) {
            svg.setAttribute('viewBox', '0 0 360 600');
            path.setAttribute('d', mobilePath);
        } else {
            svg.setAttribute('viewBox', '0 0 996 330');
            path.setAttribute('d', desktopPath);
        }

        pathLength = path.getTotalLength();
        positionItems();
    }

    function positionItems(advanceMedia) {
        if (!pathLength) {
            return;
        }

        const galleryRect = gallery.getBoundingClientRect();
        const svgRect = svg.getBoundingClientRect();
        const viewBox = svg.viewBox.baseVal;
        const scale = Math.min(svgRect.width / viewBox.width, svgRect.height / viewBox.height);
        const offsetX = svgRect.left - galleryRect.left + (svgRect.width - viewBox.width * scale) / 2;
        const offsetY = svgRect.top - galleryRect.top + (svgRect.height - viewBox.height * scale) / 2;

        items.forEach(function (item, index) {
            const progress = (globalProgress + index / items.length) % 1;
            const previousProgress = Number.parseFloat(item.dataset.pathProgress);

            if (advanceMedia && Number.isFinite(previousProgress) && progress < previousProgress - 0.5) {
                setItemMedia(item, nextMediaIndex, true);
                nextMediaIndex = (nextMediaIndex + 1) % mediaPaths.length;
            }

            item.dataset.pathProgress = progress.toFixed(6);
            const point = path.getPointAtLength(progress * pathLength);
            const tangentOffset = Math.min(3, pathLength * 0.002);
            const tangentStart = path.getPointAtLength(Math.max(0, progress * pathLength - tangentOffset));
            const tangentEnd = path.getPointAtLength(Math.min(pathLength, progress * pathLength + tangentOffset));
            const pathAngle = Math.atan2(tangentEnd.y - tangentStart.y, tangentEnd.x - tangentStart.x) * 180 / Math.PI;
            const x = offsetX + point.x * scale;
            const y = offsetY + point.y * scale;
            const card = item.querySelector('.weibo-path-card');
            const image = card ? card.querySelector('img') : null;
            const naturalRatio = image && image.naturalWidth && image.naturalHeight
                ? image.naturalWidth / image.naturalHeight
                : 4 / 3;
            const expandedWidth = mobileLayout.matches
                ? Math.min(window.innerWidth * 0.82, 380)
                : Math.min(window.innerWidth * 0.16, 220);
            const expandedHeight = expandedWidth / naturalRatio;
            const viewportX = galleryRect.left + x;
            const viewportY = galleryRect.top + y;
            const safeMargin = mobileLayout.matches ? 12 : 18;
            let shiftX = 0;
            let shiftY = 0;

            if (viewportX - expandedWidth / 2 < safeMargin) {
                shiftX = safeMargin - (viewportX - expandedWidth / 2);
            } else if (viewportX + expandedWidth / 2 > window.innerWidth - safeMargin) {
                shiftX = window.innerWidth - safeMargin - (viewportX + expandedWidth / 2);
            }

            if (viewportY - expandedHeight / 2 < safeMargin) {
                shiftY = safeMargin - (viewportY - expandedHeight / 2);
            } else if (viewportY + expandedHeight / 2 > window.innerHeight - safeMargin) {
                shiftY = window.innerHeight - safeMargin - (viewportY + expandedHeight / 2);
            }

            item.style.transform = 'translate3d(' + x.toFixed(2) + 'px, ' + y.toFixed(2) + 'px, 0)';
            // 路径后半段代表已经完成回环的图片，交叉时始终压在尚未回环的图片上方。
            item.style.zIndex = String(10 + Math.floor(progress * 80));
            if (card) {
                card.style.setProperty('--path-angle', pathAngle.toFixed(2) + 'deg');
                card.style.setProperty('--expand-shift-x', shiftX.toFixed(2) + 'px');
                card.style.setProperty('--expand-shift-y', shiftY.toFixed(2) + 'px');
            }
        });
    }

    function shouldAnimate() {
        return !(compact.matches && page.querySelector('.wb-mobile[data-ready]')) && page.classList.contains('active') && !document.hidden && !reducedMotion.matches;
    }

    function flushDragProgress() {
        if (dragFrameId) {
            cancelAnimationFrame(dragFrameId);
            dragFrameId = 0;
        }

        if (!pendingDragX) {
            return;
        }

        const dragWidth = Math.max(gallery.clientWidth, 1);
        globalProgress = (globalProgress + pendingDragX / dragWidth * 0.8 + 1) % 1;
        pendingDragX = 0;
        positionItems();
    }

    function scheduleDragProgress() {
        if (!dragFrameId) {
            dragFrameId = requestAnimationFrame(flushDragProgress);
        }
    }

    function stopAnimation() {
        if (frameId) {
            cancelAnimationFrame(frameId);
            frameId = 0;
        }
        lastTime = 0;
    }

    function animate(time) {
        if (!shouldAnimate()) {
            stopAnimation();
            return;
        }

        if (!lastTime) {
            lastTime = time;
        }

        const delta = Math.min((time - lastTime) / 1000, 0.05);
        lastTime = time;
        const easingAmount = Math.min(1, delta * 7);
        speedFactor += (targetSpeedFactor - speedFactor) * easingAmount;

        if (!paused) {
            globalProgress = (globalProgress + delta * 0.022 * speedFactor) % 1;
            positionItems(true);
        }

        frameId = requestAnimationFrame(animate);
    }

    function startAnimation() {
        if (contentArea) {
            contentArea.classList.toggle('weibo-mode', page.classList.contains('active'));
        }
        if (!page.classList.contains('active')) {
            setVideoDrawer(false);
        }
        positionItems();
        if (shouldAnimate() && !frameId) {
            frameId = requestAnimationFrame(animate);
        }
    }

    function closeExpanded(exceptItem) {
        items.forEach(function (item) {
            if (item !== exceptItem) {
                item.classList.remove('is-expanded');
                item.setAttribute('aria-pressed', 'false');
            }
        });
    }

    items.forEach(function (item, index) {
        setItemMedia(item, index, false);
        setImageRatio(item);
        item.setAttribute('aria-pressed', 'false');

        item.addEventListener('pointerenter', function () {
            if (!mobileLayout.matches && !isDragging) {
                targetSpeedFactor = hoverSpeedFactor;
            }
        });

        item.addEventListener('pointerleave', function () {
            if (!mobileLayout.matches && !isDragging && !item.classList.contains('is-expanded')) {
                targetSpeedFactor = 1;
            }
        });

        item.addEventListener('focus', function () {
            targetSpeedFactor = hoverSpeedFactor;
        });

        item.addEventListener('blur', function () {
            if (!item.classList.contains('is-expanded')) {
                targetSpeedFactor = 1;
            }
        });

        item.addEventListener('click', function (event) {
            if (suppressClick) {
                event.preventDefault();
                event.stopPropagation();
                return;
            }

            event.stopPropagation();
            const willExpand = !item.classList.contains('is-expanded');
            closeExpanded(item);
            item.classList.toggle('is-expanded', willExpand);
            item.setAttribute('aria-pressed', String(willExpand));
            paused = false;
            targetSpeedFactor = willExpand ? hoverSpeedFactor : 1;
        });
    });

    gallery.addEventListener('pointerdown', function (event) {
        if (event.pointerType === 'mouse' && event.button !== 0) {
            return;
        }

        isDragging = true;
        dragLastX = event.clientX;
        dragTravel = 0;
        pendingDragX = 0;
        paused = true;
        targetSpeedFactor = 0;
        closeExpanded();
        gallery.classList.add('is-dragging');
        gallery.setPointerCapture(event.pointerId);
    });

    gallery.addEventListener('pointermove', function (event) {
        if (!isDragging) {
            return;
        }

        const deltaX = event.clientX - dragLastX;
        dragLastX = event.clientX;
        dragTravel += Math.abs(deltaX);
        pendingDragX += deltaX;
        scheduleDragProgress();

        if (event.cancelable) {
            event.preventDefault();
        }
    });

    function finishDragging(event) {
        if (!isDragging) {
            return;
        }

        flushDragProgress();
        isDragging = false;
        gallery.classList.remove('is-dragging');

        if (gallery.hasPointerCapture(event.pointerId)) {
            gallery.releasePointerCapture(event.pointerId);
        }

        if (dragTravel > 5) {
            suppressClick = true;
            setTimeout(function () {
                suppressClick = false;
            }, 0);
        }

        paused = false;
        targetSpeedFactor = !mobileLayout.matches && gallery.querySelector('.weibo-path-item:hover')
            ? hoverSpeedFactor
            : 1;
    }

    gallery.addEventListener('pointerup', finishDragging);
    gallery.addEventListener('pointercancel', finishDragging);

    gallery.addEventListener('wheel', function (event) {
        if (!page.classList.contains('active') || Math.abs(event.deltaY) < Math.abs(event.deltaX)) {
            return;
        }

        const direction = Math.sign(event.deltaY);
        if (!direction) {
            return;
        }

        if (direction !== wheelDirection) {
            wheelDistance = 0;
            wheelDirection = direction;
        }

        wheelDistance += Math.abs(event.deltaY);
        window.clearTimeout(wheelResetId);
        wheelResetId = window.setTimeout(function () {
            wheelDistance = 0;
            wheelDirection = 0;
        }, 180);

        if (wheelDistance < 34) {
            return;
        }

        wheelDistance = 0;
        if (direction > 0 && !videoDrawerOpen) {
            event.preventDefault();
            setVideoDrawer(true);
        } else if (direction < 0 && videoDrawerOpen) {
            event.preventDefault();
            setVideoDrawer(false);
        }
    }, { passive: false });

    if (videoDrawerToggle) {
        videoDrawerToggle.addEventListener('click', function () {
            setVideoDrawer(!videoDrawerOpen);
        });
    }

    drawerVideos.forEach(function (video) {
        video.addEventListener('play', function () {
            drawerVideos.forEach(function (otherVideo) {
                if (otherVideo !== video) {
                    otherVideo.pause();
                }
            });
        });
    });

    gallery.addEventListener('click', function (event) {
        if (suppressClick) {
            event.preventDefault();
            return;
        }
        closeExpanded();
        paused = false;
        targetSpeedFactor = 1;
    });

    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            closeExpanded();
            paused = false;
            targetSpeedFactor = 1;
            setVideoDrawer(false);
        }
    });

    const pageObserver = new MutationObserver(startAnimation);
    pageObserver.observe(page, { attributes: true, attributeFilter: ['class'] });

    const resizeObserver = new ResizeObserver(positionItems);
    resizeObserver.observe(gallery);

    document.addEventListener('visibilitychange', startAnimation);
    reducedMotion.addEventListener('change', startAnimation);
    mobileLayout.addEventListener('change', function () {
        closeExpanded();
        paused = false;
        speedFactor = 1;
        targetSpeedFactor = 1;
        applyResponsivePath();
        startAnimation();
    });

    compact.addEventListener('change', startAnimation);
    applyResponsivePath();
    startAnimation();
});
