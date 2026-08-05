(function () {
    'use strict';

    const hero = document.querySelector('.hero');
    const canvas = document.querySelector('.atmosphere-water-canvas');
    if (!hero || !canvas) return;

    const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
    if (!ctx) return;

    const compactScreen = window.matchMedia('(max-width: 760px)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 1;
    let height = 1;
    let renderScale = 0.38;
    let animationFrame = 0;
    let previousFrame = 0;
    let active = false;

    function resize() {
        const bounds = hero.getBoundingClientRect();
        renderScale = compactScreen.matches ? 0.32 : 0.38;
        width = Math.max(1, Math.round(bounds.width * renderScale));
        height = Math.max(1, Math.round(bounds.height * renderScale));
        canvas.width = width;
        canvas.height = height;
        if (reducedMotion.matches) drawWater(9.5);
    }

    function drawWaveLine(baseY, amplitude, frequency, phase, time, alpha, lineWidth, color) {
        const step = Math.max(12, width / 25);
        ctx.beginPath();
        for (let x = -step; x <= width + step; x += step) {
            const firstWave = Math.sin(x * frequency + time * 0.19 + phase) * amplitude;
            const secondWave = Math.sin(x * frequency * 0.43 - time * 0.11 + phase * 1.7) * amplitude * 0.44;
            const y = baseY + firstWave + secondWave;
            if (x === -step) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
    }

    function drawWater(time) {
        ctx.clearRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'screen';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.shadowColor = 'rgba(185, 222, 202, 0.24)';
        ctx.shadowBlur = Math.max(2, width * 0.006);
        const waveCount = compactScreen.matches ? 8 : 13;
        for (let index = 0; index < waveCount; index += 1) {
            const row = (index + 0.6) / waveCount;
            const baseY = height * row + Math.sin(time * 0.08 + index * 0.64) * height * 0.025;
            const amplitude = height * (0.012 + (index % 4) * 0.0045);
            const frequency = 0.012 + (index % 3) * 0.0035;
            const phase = index * 1.37;
            const alpha = 0.038 + (index % 4) * 0.013;
            const color = index % 5 === 4
                ? 'rgba(239, 202, 218, 0.58)'
                : 'rgba(202, 232, 214, 0.62)';
            drawWaveLine(baseY, amplitude, frequency, phase, time, alpha, 0.68 + (index % 3) * 0.34, color);
        }

        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
    }

    function animate(timestamp) {
        if (!active || reducedMotion.matches) return;
        animationFrame = window.requestAnimationFrame(animate);
        const frameInterval = compactScreen.matches ? 1000 / 15 : 1000 / 18;
        if (timestamp - previousFrame < frameInterval) return;
        previousFrame = timestamp;
        drawWater(timestamp * 0.001);
    }

    function updateActiveState() {
        const nextActive = hero.classList.contains('particles-settled')
            && hero.style.display !== 'none'
            && !document.hidden;
        if (nextActive === active) return;
        active = nextActive;
        window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
        if (active) {
            if (reducedMotion.matches) drawWater(9.5);
            else {
                previousFrame = performance.now();
                animationFrame = window.requestAnimationFrame(animate);
            }
        }
    }

    function handleMotionPreference() {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
        resize();
        updateActiveState();
    }

    const resizeObserver = new ResizeObserver(resize);
    const heroObserver = new MutationObserver(updateActiveState);
    resizeObserver.observe(hero);
    heroObserver.observe(hero, { attributes: true, attributeFilter: ['class', 'style'] });
    document.addEventListener('visibilitychange', updateActiveState, { passive: true });
    hero.addEventListener('particlesettled', updateActiveState, { passive: true });
    compactScreen.addEventListener('change', resize);
    reducedMotion.addEventListener('change', handleMotionPreference);

    resize();
    active = hero.classList.contains('particles-settled') && hero.style.display !== 'none' && !document.hidden;
    if (active && !reducedMotion.matches) {
        previousFrame = performance.now();
        animationFrame = window.requestAnimationFrame(animate);
    }

    window.addEventListener('pagehide', function cleanup() {
        window.cancelAnimationFrame(animationFrame);
        resizeObserver.disconnect();
        heroObserver.disconnect();
        document.removeEventListener('visibilitychange', updateActiveState);
        hero.removeEventListener('particlesettled', updateActiveState);
    }, { once: true });
}());
