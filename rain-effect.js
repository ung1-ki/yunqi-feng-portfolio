(function () {
    'use strict';

    const hero = document.querySelector('.hero');
    const canvas = document.querySelector('.hero-rain-canvas');
    const particleCanvas = document.querySelector('.hero-particle-canvas');
    if (!hero || !canvas || !particleCanvas) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const compactScreen = window.matchMedia('(max-width: 760px)');
    const liquidModuleUrl = 'https://cdn.jsdelivr.net/npm/threejs-components@0.0.22/build/backgrounds/liquid1.min.js';
    let liquidModulePromise = null;
    let liquidApp = null;
    let generation = 0;
    let disposed = false;

    window.__liquidEdgeStatus = { state: 'waiting' };

    function isHeroAvailable() {
        return hero.style.display !== 'none';
    }

    function canStartLiquid() {
        return isHeroAvailable() && !document.hidden;
    }

    function createTexture() {
        const sourceWidth = Math.max(1, particleCanvas.width || hero.clientWidth);
        const sourceHeight = Math.max(1, particleCanvas.height || hero.clientHeight);
        const maxDimension = compactScreen.matches ? 960 : 1440;
        const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
        const textureCanvas = document.createElement('canvas');
        textureCanvas.width = Math.max(1, Math.round(sourceWidth * scale));
        textureCanvas.height = Math.max(1, Math.round(sourceHeight * scale));
        const textureContext = textureCanvas.getContext('2d', { alpha: false });

        if (!textureContext) {
            throw new Error('Unable to create liquid texture context.');
        }

        const background = textureContext.createLinearGradient(0, 0, textureCanvas.width, textureCanvas.height);
        background.addColorStop(0, '#06100d');
        background.addColorStop(0.55, '#090c0b');
        background.addColorStop(1, '#110b10');
        textureContext.fillStyle = background;
        textureContext.fillRect(0, 0, textureCanvas.width, textureCanvas.height);

        try {
            textureContext.drawImage(
                particleCanvas,
                0,
                0,
                sourceWidth,
                sourceHeight,
                0,
                0,
                textureCanvas.width,
                textureCanvas.height
            );
        } catch (error) {
            window.__liquidEdgeStatus.captureWarning = String(error && error.message ? error.message : error);
        }

        const edgeGlowSize = Math.max(textureCanvas.width, textureCanvas.height) * 0.34;
        const edgeGlows = [
            [textureCanvas.width * 0.03, textureCanvas.height * 0.18, 'rgba(232, 241, 243, 0.28)'],
            [textureCanvas.width * 0.96, textureCanvas.height * 0.3, 'rgba(220, 232, 235, 0.24)'],
            [textureCanvas.width * 0.18, textureCanvas.height * 0.96, 'rgba(212, 228, 231, 0.22)'],
            [textureCanvas.width * 0.9, textureCanvas.height * 0.92, 'rgba(236, 243, 244, 0.2)']
        ];

        textureContext.globalCompositeOperation = 'screen';
        edgeGlows.forEach(function (glow) {
            const gradient = textureContext.createRadialGradient(glow[0], glow[1], 0, glow[0], glow[1], edgeGlowSize);
            gradient.addColorStop(0, glow[2]);
            gradient.addColorStop(0.34, 'rgba(205, 222, 226, 0.08)');
            gradient.addColorStop(1, 'rgba(205, 222, 226, 0)');
            textureContext.fillStyle = gradient;
            textureContext.fillRect(0, 0, textureCanvas.width, textureCanvas.height);
        });
        textureContext.globalCompositeOperation = 'source-over';

        return textureCanvas.toDataURL('image/jpeg', compactScreen.matches ? 0.76 : 0.84);
    }

    function loadLiquidModule() {
        if (!liquidModulePromise) {
            liquidModulePromise = import(liquidModuleUrl);
        }
        return liquidModulePromise;
    }

    function disposeLiquid() {
        generation += 1;
        canvas.classList.remove('is-liquid-ready');
        hero.classList.remove('liquid-webgl-ready');

        if (liquidApp && typeof liquidApp.dispose === 'function') {
            liquidApp.dispose();
        }

        liquidApp = null;
        window.__liquidApp = null;
    }

    async function startLiquid() {
        if (disposed || liquidApp || reducedMotion.matches || !canStartLiquid()) return;
        if (!hero.classList.contains('particles-settled')) return;

        const currentGeneration = generation + 1;
        generation = currentGeneration;
        window.__liquidEdgeStatus = { state: 'loading' };

        try {
            const module = await loadLiquidModule();
            if (disposed || generation !== currentGeneration || !canStartLiquid()) return;

            const LiquidBackground = module.default;
            if (typeof LiquidBackground !== 'function') {
                throw new Error('LiquidBackground export is unavailable.');
            }

            const app = LiquidBackground(canvas);
            await Promise.resolve(app.loadImage(createTexture()));

            if (disposed || generation !== currentGeneration || !canStartLiquid()) {
                if (typeof app.dispose === 'function') app.dispose();
                return;
            }

            if (app.liquidPlane && app.liquidPlane.material) {
                app.liquidPlane.material.metalness = 0.75;
                app.liquidPlane.material.roughness = 0.25;
            }

            if (
                app.liquidPlane
                && app.liquidPlane.uniforms
                && app.liquidPlane.uniforms.displacementScale
            ) {
                app.liquidPlane.uniforms.displacementScale.value = compactScreen.matches ? 3.4 : 5;
            }

            if (typeof app.setRain === 'function') {
                app.setRain(false);
            }

            liquidApp = app;
            window.__liquidApp = app;
            window.__liquidEdgeStatus = {
                state: 'ready',
                texture: 'particle-canvas-with-soft-edge-light',
                displacement: compactScreen.matches ? 3.4 : 5
            };
            canvas.classList.add('is-liquid-ready');
            hero.classList.add('liquid-webgl-ready');
        } catch (error) {
            disposeLiquid();
            window.__liquidEdgeStatus = {
                state: 'error',
                message: String(error && error.message ? error.message : error)
            };
            console.warn('Liquid edge effect was not started:', error);
        }
    }

    function updateActiveState() {
        if (reducedMotion.matches || !isHeroAvailable()) {
            if (liquidApp) disposeLiquid();
            return;
        }

        // 浏览器最小化或切换标签时保留 WebGL 实例。浏览器会自行节流，
        // 恢复可见后无需重新创建画布，因此不会丢失水波效果。
        if (document.hidden) {
            if (liquidApp) {
                window.__liquidEdgeStatus = { state: 'suspended', reason: 'document-hidden' };
            }
            return;
        }

        if (liquidApp) {
            window.__liquidEdgeStatus = {
                state: 'ready',
                texture: 'particle-canvas-with-soft-edge-light',
                displacement: compactScreen.matches ? 3.4 : 5
            };
            return;
        }

        startLiquid();
    }

    function handleMotionPreference() {
        if (reducedMotion.matches) {
            disposeLiquid();
            window.__liquidEdgeStatus = { state: 'reduced-motion' };
        } else {
            startLiquid();
        }
    }

    const heroObserver = new MutationObserver(updateActiveState);
    heroObserver.observe(hero, { attributes: true, attributeFilter: ['class', 'style'] });
    hero.addEventListener('particlesettled', startLiquid, { passive: true });
    document.addEventListener('visibilitychange', updateActiveState, { passive: true });
    reducedMotion.addEventListener('change', handleMotionPreference);

    startLiquid();

    // BFCache/窗口恢复时保持监听和 WebGL 状态，不再把页面永久标记为 disposed。
    window.addEventListener('pagehide', function handlePageHide(event) {
        if (event.persisted && liquidApp) {
            window.__liquidEdgeStatus = { state: 'suspended', reason: 'page-cache' };
        }
    }, { passive: true });

    window.addEventListener('pageshow', updateActiveState, { passive: true });
}());
