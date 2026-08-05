(function () {
    'use strict';

    const hero = document.querySelector('.hero');
    const leftFoliage = document.querySelector('.atmosphere-foliage-left');
    const rightFoliage = document.querySelector('.atmosphere-foliage-right');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!hero || !leftFoliage || !rightFoliage || reducedMotion) return;

    let animationFrame = 0;

    function updateAtmosphere(event) {
        if (animationFrame) return;
        animationFrame = window.requestAnimationFrame(function () {
            const bounds = hero.getBoundingClientRect();
            const normalizedX = ((event.clientX - bounds.left) / Math.max(1, bounds.width) - 0.5) * 2;
            const normalizedY = ((event.clientY - bounds.top) / Math.max(1, bounds.height) - 0.5) * 2;

            leftFoliage.style.setProperty('--foliage-left-x', `${(normalizedX * 9).toFixed(2)}px`);
            leftFoliage.style.setProperty('--foliage-left-y', `${(normalizedY * 5).toFixed(2)}px`);
            rightFoliage.style.setProperty('--foliage-right-x', `${(normalizedX * -11).toFixed(2)}px`);
            rightFoliage.style.setProperty('--foliage-right-y', `${(normalizedY * -6).toFixed(2)}px`);
            animationFrame = 0;
        });
    }

    hero.addEventListener('pointermove', updateAtmosphere, { passive: true });
    window.addEventListener('pagehide', function cleanup() {
        window.cancelAnimationFrame(animationFrame);
        hero.removeEventListener('pointermove', updateAtmosphere);
    }, { once: true });
}());
