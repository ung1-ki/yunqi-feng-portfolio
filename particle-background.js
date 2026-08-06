(function () {
    'use strict';

    const hero = document.querySelector('.hero');
    const canvas = document.querySelector('.hero-particle-canvas');
    if (!hero || !canvas || !window.THREE) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(46, 1, 0.01, 100);
    const compactScreen = window.innerWidth < 760;
    const hardwareThreads = navigator.hardwareConcurrency || 8;
    const deviceMemory = navigator.deviceMemory || 8;
    const constrainedDevice = hardwareThreads <= 4 || deviceMemory <= 4;
    const geometryQuality = compactScreen ? 0.56 : (constrainedDevice ? 0.62 : 0.74);
    const targetFrameInterval = compactScreen || constrainedDevice ? 1000 / 30 : 0;
    const renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: false,
        alpha: true,
        powerPreference: 'high-performance'
    });
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pointer = new THREE.Vector2(8, 8);
    const pointerTarget = new THREE.Vector2(8, 8);
    let pointerSpeed = 0;
    let previousPointerX = 0;
    let previousPointerY = 0;
    let pointerPrimed = false;
    let animationFrame = 0;
    let introComplete = reduceMotion;
    let previousRenderTime = 0;
    let lastActiveFrameAt = 0;
    let activeElapsedSeconds = 0;
    let introElapsedSeconds = 0;
    let needsFrameSync = true;
    let pageVisible = !document.hidden;
    let heroVisible = hero.style.display !== 'none';
    let destroyed = false;

    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compactScreen ? 1 : 1.10));
    camera.position.set(0, 0, 5.5);

    const controls = THREE.OrbitControls ? new THREE.OrbitControls(camera, canvas) : null;
    if (controls) {
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.enablePan = false;
        controls.minDistance = 3.6;
        controls.maxDistance = 7.2;
        controls.minAzimuthAngle = -0.42;
        controls.maxAzimuthAngle = 0.42;
        controls.minPolarAngle = 1.28;
        controls.maxPolarAngle = 1.86;
        controls.rotateSpeed = 0.32;
        controls.zoomSpeed = 0.5;
    }

    function createRandom(seed) {
        let state = seed >>> 0;
        return function () {
            state += 0x6D2B79F5;
            let value = state;
            value = Math.imul(value ^ (value >>> 15), value | 1);
            value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
            return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
        };
    }

    function createFlowerGeometry() {
        const random = createRandom(20260803);
        const positions = [];
        const colors = [];
        const randomValues = [];

        function addPoint(x, y, z, color, variation) {
            const tint = (random() - 0.5) * variation;
            positions.push(x, y, z);
            colors.push(
                Math.min(1, Math.max(0, color[0] + tint)),
                Math.min(1, Math.max(0, color[1] + tint)),
                Math.min(1, Math.max(0, color[2] + tint))
            );
            randomValues.push(random() * 1000);
        }

        const stemColor = [0.30, 0.48, 0.36];
        const leafColor = [0.36, 0.56, 0.43];
        const leafHighlight = [0.48, 0.66, 0.52];
        const outerPetal = [0.78, 0.31, 0.39];
        const middlePetal = [0.90, 0.47, 0.54];
        const innerPetal = [0.97, 0.68, 0.71];
        const pollenColor = [0.94, 0.66, 0.24];

        for (let index = 0; index < 8500; index += 1) {
            const t = random();
            const angle = random() * Math.PI * 2;
            const radius = 0.045 * Math.sqrt(random());
            const centerX = -0.06 * Math.sin(t * Math.PI * 1.4);
            const centerZ = 0.05 * Math.cos(t * Math.PI * 1.1);
            addPoint(
                centerX + Math.cos(angle) * radius,
                -1.72 + t * 1.95,
                centerZ + Math.sin(angle) * radius,
                stemColor,
                0.055
            );
        }

        function addLeaf(direction, baseY, tilt, count) {
            for (let index = 0; index < count; index += 1) {
                const u = Math.sqrt(random());
                const v = random() * 2 - 1;
                const width = 0.34 * Math.pow(Math.sin(Math.PI * u), 0.72);
                const length = 0.92;
                const localX = direction * u * length;
                const localY = u * 0.44 - u * u * 0.10;
                const localZ = Math.sin(Math.PI * u) * 0.12 + v * 0.045;
                const x = localX * Math.cos(tilt) - localY * Math.sin(tilt);
                const y = baseY + localX * Math.sin(tilt) + localY * Math.cos(tilt);
                const colorMix = Math.max(0, 1 - Math.abs(v));
                const color = [
                    leafColor[0] + (leafHighlight[0] - leafColor[0]) * colorMix * 0.45,
                    leafColor[1] + (leafHighlight[1] - leafColor[1]) * colorMix * 0.45,
                    leafColor[2] + (leafHighlight[2] - leafColor[2]) * colorMix * 0.45
                ];
                addPoint(x + direction * v * width, y + v * width * 0.18, localZ, color, 0.045);
            }
        }

        addLeaf(-1, -1.08, -0.10, 6200);
        addLeaf(1, -0.76, 0.08, 6200);

        function addPetalLayer(petalCount, pointsPerPetal, length, width, layerColor, phase, depth, curl) {
            for (let petal = 0; petal < petalCount; petal += 1) {
                const petalAngle = phase + (petal / petalCount) * Math.PI * 2;
                const lengthVariation = length * (0.92 + random() * 0.14);
                for (let index = 0; index < pointsPerPetal; index += 1) {
                    const u = Math.sqrt(random());
                    const v = random() * 2 - 1;
                    const taper = Math.pow(Math.sin(Math.PI * u), 0.72);
                    const radial = u * lengthVariation;
                    const side = v * width * taper;
                    const localX = Math.cos(petalAngle) * radial - Math.sin(petalAngle) * side;
                    const localY = Math.sin(petalAngle) * radial + Math.cos(petalAngle) * side;
                    const bowl = depth * Math.sin(Math.PI * u) + curl * u * u;
                    const edgeCurl = Math.abs(v) * Math.abs(v) * 0.08 * Math.sin(Math.PI * u);
                    const thickness = (random() - 0.5) * 0.025;
                    const highlight = (1 - Math.abs(v)) * (1 - u) * 0.08;
                    addPoint(
                        localX,
                        0.48 + localY,
                        0.02 + bowl + edgeCurl + thickness,
                        [layerColor[0] + highlight, layerColor[1] + highlight, layerColor[2] + highlight],
                        0.045
                    );
                }
            }
        }

        addPetalLayer(12, 2100, 0.96, 0.34, outerPetal, 0.08, 0.18, -0.10);
        addPetalLayer(9, 1850, 0.72, 0.30, middlePetal, 0.30, 0.27, -0.02);
        addPetalLayer(7, 1450, 0.50, 0.25, innerPetal, 0.02, 0.34, 0.08);

        for (let index = 0; index < 6200; index += 1) {
            const angle = random() * Math.PI * 2;
            const radius = Math.sqrt(random()) * 0.22;
            const dome = Math.sqrt(Math.max(0, 1 - (radius / 0.22) ** 2));
            addPoint(
                Math.cos(angle) * radius,
                0.48 + Math.sin(angle) * radius,
                0.30 + dome * 0.17 + (random() - 0.5) * 0.025,
                pollenColor,
                0.07
            );
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('aRandom', new THREE.Float32BufferAttribute(randomValues, 1));
        geometry.computeBoundingSphere();
        return geometry;
    }

    function createBotanicalGeometry() {
        const random = createRandom(731927);
        const positions = [];
        const colors = [];
        const randomValues = [];
        const flowValues = [];
        const edgeValues = [];

        function addPoint(x, y, z, color, variation, flow, edge) {
            const tint = (random() - 0.5) * variation;
            positions.push(x, y, z);
            colors.push(
                Math.min(1, Math.max(0, color[0] + tint)),
                Math.min(1, Math.max(0, color[1] + tint)),
                Math.min(1, Math.max(0, color[2] + tint))
            );
            randomValues.push(random() * 1000);
            flowValues.push(flow || 0);
            edgeValues.push(edge || 0);
        }

        function mixColor(first, second, amount) {
            return [
                first[0] + (second[0] - first[0]) * amount,
                first[1] + (second[1] - first[1]) * amount,
                first[2] + (second[2] - first[2]) * amount
            ];
        }

        const branchShadow = [0.20, 0.20, 0.13];
        const branchLight = [0.34, 0.30, 0.20];
        const leafShadow = [0.14, 0.29, 0.16];
        const leafLight = [0.38, 0.50, 0.29];
        const petalIvory = [0.93, 0.87, 0.84];
        const petalBlush = [0.84, 0.55, 0.59];
        const petalWine = [0.54, 0.15, 0.22];
        const stamenGold = [0.43, 0.45, 0.20];
        const calyxGreen = [0.28, 0.38, 0.21];

        function scaledCount(count) {
            return Math.max(1, Math.round(count * geometryQuality));
        }

        function cubicPoint(p0, p1, p2, p3, t) {
            const inverse = 1 - t;
            const a = inverse * inverse * inverse;
            const b = 3 * inverse * inverse * t;
            const c = 3 * inverse * t * t;
            const d = t * t * t;
            return [
                p0[0] * a + p1[0] * b + p2[0] * c + p3[0] * d,
                p0[1] * a + p1[1] * b + p2[1] * c + p3[1] * d,
                p0[2] * a + p1[2] * b + p2[2] * c + p3[2] * d
            ];
        }

        function addBranch(p0, p1, p2, p3, count, radius) {
            const pointCount = scaledCount(count);
            for (let index = 0; index < pointCount; index += 1) {
                const t = random();
                const point = cubicPoint(p0, p1, p2, p3, t);
                const angle = random() * Math.PI * 2;
                const currentRadius = radius * (1 - t * 0.58) * Math.sqrt(random());
                const color = mixColor(branchShadow, branchLight, 0.25 + t * 0.45);
                addPoint(
                    point[0] + Math.cos(angle) * currentRadius,
                    point[1] + Math.sin(angle) * currentRadius * 0.34,
                    point[2] + Math.sin(angle) * currentRadius,
                    color,
                    0.045
                );
            }
        }

        addBranch([-0.50, -1.72, -0.05], [-0.62, -0.70, 0.02], [-0.20, 0.55, -0.12], [-0.30, 1.34, -0.09], 7200, 0.075);
        addBranch([-0.48, -0.78, 0.00], [-0.20, -0.30, 0.00], [0.15, 0.05, 0.06], [0.22, 0.37, 0.08], 2600, 0.047);
        addBranch([-0.37, 0.08, -0.06], [-0.55, 0.24, -0.05], [-0.70, 0.42, -0.03], [-0.78, 0.60, -0.02], 1900, 0.038);
        addBranch([-0.42, -0.95, 0.00], [-0.17, -0.82, 0.04], [0.08, -0.72, 0.10], [0.18, -0.56, 0.12], 1900, 0.040);
        addBranch([-0.29, 0.83, -0.08], [-0.07, 0.96, -0.03], [0.22, 1.03, 0.01], [0.41, 1.18, 0.03], 1500, 0.030);
        addBranch([-0.50, -1.30, -0.04], [-0.45, -1.18, -0.01], [-0.35, -1.02, 0.02], [-0.27, -0.92, 0.04], 1450, 0.034);
        addBranch([-0.40, -0.13, -0.05], [-0.72, -0.05, -0.05], [-1.18, -0.16, -0.04], [-1.62, -0.04, -0.03], 1750, 0.029);
        addBranch([-0.31, -0.08, -0.04], [0.12, 0.02, -0.02], [0.78, -0.04, 0.00], [1.48, 0.10, 0.02], 1850, 0.030);

        function addLeaf(center, angle, length, width, depth, count) {
            const directionX = Math.cos(angle);
            const directionY = Math.sin(angle);
            const sideX = -directionY;
            const sideY = directionX;
            const pointCount = scaledCount(count);
            for (let index = 0; index < pointCount; index += 1) {
                const u = Math.sqrt(random());
                const edgeSample = random() < 0.18;
                const v = edgeSample
                    ? (random() < 0.5 ? -1 : 1) * (0.84 + random() * 0.16)
                    : random() * 2 - 1;
                const taper = Math.pow(Math.sin(Math.PI * u), 0.78);
                const side = v * width * taper;
                const ripple = Math.sin(u * Math.PI * 3 + v * 2.5) * 0.025;
                const vein = 1 - Math.min(1, Math.abs(v) * 2.5);
                const color = mixColor(leafShadow, leafLight, Math.max(0, vein) * 0.38 + u * 0.12);
                const edgeStrength = Math.min(1, (edgeSample ? 0.78 : 0) + Math.pow(Math.abs(v), 6) * 0.42 + Math.pow(u, 9) * 0.34);
                addPoint(
                    center[0] + directionX * u * length + sideX * side,
                    center[1] + directionY * u * length + sideY * side,
                    center[2] + depth + Math.sin(Math.PI * u) * 0.09 + ripple + side * 0.16,
                    color,
                    0.045,
                    0,
                    edgeStrength * 0.72
                );
            }
        }

        addLeaf([-0.48, -1.08, -0.02], 2.82, 0.82, 0.29, -0.08, 2600);
        addLeaf([-0.46, -0.77, 0.00], 0.30, 0.88, 0.31, 0.00, 2800);
        addLeaf([-0.40, -0.22, -0.08], 2.63, 0.64, 0.26, -0.11, 2200);
        addLeaf([-0.34, 0.55, -0.12], 0.18, 0.65, 0.25, -0.13, 2200);
        addLeaf([-0.28, 0.92, -0.12], 2.70, 0.50, 0.21, -0.12, 1700);
        addLeaf([-0.07, 0.54, -0.08], 2.48, 0.50, 0.19, -0.07, 1250);
        addLeaf([0.28, 0.57, -0.03], 0.16, 0.58, 0.21, -0.08, 1350);
        addLeaf([-0.69, 0.72, -0.07], 2.78, 0.47, 0.18, -0.08, 1100);
        addLeaf([0.23, -0.39, 0.03], 0.03, 0.58, 0.21, -0.05, 1350);
        addLeaf([-0.04, -0.62, -0.04], 2.95, 0.53, 0.20, -0.08, 1250);
        addLeaf([-0.36, -0.91, -0.03], 2.58, 0.46, 0.18, -0.06, 1150);
        addLeaf([-0.19, -0.94, 0.01], 0.27, 0.57, 0.21, -0.04, 1350);
        // 左右各用两片大叶面，上下错位并保持非镜像构图。
        addLeaf([-0.41, 0.03, -0.07], 2.96, 1.34, 0.38, -0.12, 2800);
        addLeaf([-0.43, -0.24, -0.04], 3.28, 1.52, 0.44, -0.07, 3200);
        addLeaf([-0.25, 0.16, -0.03], 0.18, 1.60, 0.47, -0.08, 3400);
        addLeaf([-0.22, -0.20, -0.05], -0.14, 1.25, 0.37, -0.12, 2700);

        function blossomBasis(normal) {
            const length = Math.hypot(normal[0], normal[1], normal[2]) || 1;
            const n = [normal[0] / length, normal[1] / length, normal[2] / length];
            let ux = n[2];
            let uy = 0;
            let uz = -n[0];
            let uLength = Math.hypot(ux, uy, uz);
            if (uLength < 0.001) {
                ux = 1;
                uy = 0;
                uz = 0;
                uLength = 1;
            }
            const u = [ux / uLength, uy / uLength, uz / uLength];
            const v = [
                n[1] * u[2] - n[2] * u[1],
                n[2] * u[0] - n[0] * u[2],
                n[0] * u[1] - n[1] * u[0]
            ];
            return { n: n, u: u, v: v };
        }

        function addBlossom(center, radius, normal, rotation, pointsPerPetal, openness) {
            const basis = blossomBasis(normal);
            const petalCount = 5;
            const petalPointCount = scaledCount(pointsPerPetal);
            for (let petal = 0; petal < petalCount; petal += 1) {
                const angle = rotation + (petal / petalCount) * Math.PI * 2 + (random() - 0.5) * 0.18;
                const petalLength = radius * (0.88 + random() * 0.24);
                const petalWidth = radius * (0.33 + random() * 0.11);
                const petalBlushAmount = 0.18 + random() * 0.34;
                for (let index = 0; index < petalPointCount; index += 1) {
                    const radialProgress = Math.sqrt(random());
                    const edgeSample = random() < 0.24;
                    const across = edgeSample
                        ? (random() < 0.5 ? -1 : 1) * (0.84 + random() * 0.16)
                        : random() * 2 - 1;
                    const irregularity = 1 + Math.sin(radialProgress * Math.PI * 3 + petal * 1.7) * 0.045;
                    const taper = Math.pow(Math.sin(Math.PI * radialProgress), 0.90) * (1 - radialProgress * 0.16);
                    const pointedTip = 1 + Math.pow(radialProgress, 5) * 0.10;
                    const radial = radialProgress * petalLength * irregularity * pointedTip;
                    const side = across * petalWidth * taper * (0.88 + radialProgress * 0.20);
                    const localX = Math.cos(angle) * radial - Math.sin(angle) * side;
                    const localY = Math.sin(angle) * radial + Math.cos(angle) * side;
                    const fold = Math.sin(Math.PI * radialProgress) * radius * (0.15 + openness * 0.12);
                    const edgeLift = across * across * Math.sin(Math.PI * radialProgress) * radius * 0.08;
                    const twist = across * radialProgress * radius * 0.07 * Math.sin(petal + 0.8);
                    const depth = fold + edgeLift + twist + (random() - 0.5) * 0.018;
                    const baseRose = Math.pow(1 - radialProgress, 2.4);
                    const centralVein = Math.exp(-Math.abs(across) * 4.2) * (1 - radialProgress) * 0.45;
                    const blush = Math.min(1, petalBlushAmount + baseRose * 0.62 + centralVein);
                    const petalColor = mixColor(petalIvory, petalBlush, blush);
                    const edgeStrength = Math.min(1, (edgeSample ? 0.82 : 0) + Math.pow(Math.abs(across), 7) * 0.48 + Math.pow(radialProgress, 10) * 0.42);
                    addPoint(
                        center[0] + basis.u[0] * localX + basis.v[0] * localY + basis.n[0] * depth,
                        center[1] + basis.u[1] * localX + basis.v[1] * localY + basis.n[1] * depth,
                        center[2] + basis.u[2] * localX + basis.v[2] * localY + basis.n[2] * depth,
                        petalColor,
                        0.055,
                        0,
                        edgeStrength
                    );
                }
            }

            const centerCount = Math.max(scaledCount(700), Math.round(petalPointCount * 0.92));
            for (let index = 0; index < centerCount; index += 1) {
                const angle = random() * Math.PI * 2;
                const distance = Math.sqrt(random()) * radius * 0.18;
                const dome = Math.sqrt(Math.max(0, 1 - (distance / (radius * 0.18)) ** 2));
                const wineAmount = 0.52 + random() * 0.42;
                const centerColor = mixColor(stamenGold, petalWine, wineAmount);
                addPoint(
                    center[0] + basis.u[0] * Math.cos(angle) * distance + basis.v[0] * Math.sin(angle) * distance + basis.n[0] * dome * radius * 0.12,
                    center[1] + basis.u[1] * Math.cos(angle) * distance + basis.v[1] * Math.sin(angle) * distance + basis.n[1] * dome * radius * 0.12,
                    center[2] + basis.u[2] * Math.cos(angle) * distance + basis.v[2] * Math.sin(angle) * distance + basis.n[2] * dome * radius * 0.12,
                    centerColor,
                    0.07
                );
            }

            const stamenCount = Math.max(scaledCount(650), Math.round(petalPointCount * 0.80));
            for (let index = 0; index < stamenCount; index += 1) {
                const angle = random() * Math.PI * 2;
                const distance = radius * (0.06 + random() * 0.19);
                const height = radius * (0.10 + random() * 0.14);
                addPoint(
                    center[0] + basis.u[0] * Math.cos(angle) * distance + basis.v[0] * Math.sin(angle) * distance + basis.n[0] * height,
                    center[1] + basis.u[1] * Math.cos(angle) * distance + basis.v[1] * Math.sin(angle) * distance + basis.n[1] * height,
                    center[2] + basis.u[2] * Math.cos(angle) * distance + basis.v[2] * Math.sin(angle) * distance + basis.n[2] * height,
                    mixColor(stamenGold, petalWine, 0.18 + random() * 0.28),
                    0.06
                );
            }
        }

        addBlossom([0.22, 0.37, 0.08], 0.62, [0.06, -0.05, 1], 0.34, 1250, 0.62);
        addBlossom([-0.78, 0.62, -0.02], 0.38, [0.24, -0.04, 0.97], 0.76, 760, 0.52);
        addBlossom([0.18, -0.55, 0.12], 0.57, [0.08, -0.18, 0.98], -0.56, 1120, 0.70);
        addBlossom([-0.48, -0.16, 0.15], 0.32, [0.10, -0.06, 0.99], 0.44, 650, 0.56);

        function addBud(center, angle, length, width, count) {
            const direction = [Math.cos(angle), Math.sin(angle), 0.12];
            const side = [-Math.sin(angle), Math.cos(angle), 0];
            const pointCount = scaledCount(count);
            for (let index = 0; index < pointCount; index += 1) {
                const t = random();
                const around = random() * Math.PI * 2;
                const profile = Math.pow(Math.sin(Math.PI * t), 0.72) * width;
                const radial = profile * Math.sqrt(random());
                const color = t < 0.22
                    ? mixColor(calyxGreen, petalBlush, t / 0.22)
                    : mixColor(petalBlush, petalIvory, Math.min(1, (t - 0.22) * 1.05));
                addPoint(
                    center[0] + direction[0] * t * length + side[0] * Math.cos(around) * radial,
                    center[1] + direction[1] * t * length + side[1] * Math.cos(around) * radial,
                    center[2] + direction[2] * t * length + Math.sin(around) * radial,
                    color,
                    0.055,
                    0,
                    0.18 + t * 0.28
                );
            }
        }

        addBud([0.40, 1.17, 0.03], 1.05, 0.34, 0.13, 1800);
        addBud([-0.05, 0.95, -0.02], 1.42, 0.25, 0.11, 1400);

        const corePointCount = positions.length / 3;
        const ambientPointCount = scaledCount(14500);
        for (let index = 0; index < ambientPointCount; index += 1) {
            const sourceIndex = Math.floor(random() * corePointCount);
            const sourceOffset = sourceIndex * 3;
            const baseX = positions[sourceOffset];
            const baseY = positions[sourceOffset + 1];
            const baseZ = positions[sourceOffset + 2];
            const radialLength = Math.max(0.12, Math.hypot(baseX, baseY));
            const radialX = baseX / radialLength;
            const radialY = baseY / radialLength;
            const tangentX = -radialY;
            const tangentY = radialX;
            const distance = 0.18 + Math.pow(random(), 1.65) * 1.55;
            const curve = (random() - 0.5) * distance * 0.52;
            const sourceColor = [
                colors[sourceOffset] * 0.72,
                colors[sourceOffset + 1] * 0.72,
                colors[sourceOffset + 2] * 0.72
            ];
            addPoint(
                baseX + radialX * distance + tangentX * curve,
                baseY + radialY * distance * 0.68 + tangentY * curve,
                baseZ + (random() - 0.5) * (0.20 + distance * 0.18),
                sourceColor,
                0.035,
                0.55 + random() * 0.45,
                0.04
            );
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('aRandom', new THREE.Float32BufferAttribute(randomValues, 1));
        geometry.setAttribute('aFlow', new THREE.Float32BufferAttribute(flowValues, 1));
        geometry.setAttribute('aEdge', new THREE.Float32BufferAttribute(edgeValues, 1));
        geometry.computeBoundingSphere();
        return geometry;
    }

    function createEdgeGlowGeometry(sourceGeometry) {
        const sourcePosition = sourceGeometry.getAttribute('position');
        const sourceColor = sourceGeometry.getAttribute('color');
        const sourceRandom = sourceGeometry.getAttribute('aRandom');
        const sourceFlow = sourceGeometry.getAttribute('aFlow');
        const sourceEdge = sourceGeometry.getAttribute('aEdge');
        const positions = [];
        const colors = [];
        const randomValues = [];
        const flowValues = [];
        const edgeValues = [];

        for (let index = 0; index < sourcePosition.count; index += 1) {
            const edge = sourceEdge.getX(index);
            if (edge < 0.57) continue;
            positions.push(sourcePosition.getX(index), sourcePosition.getY(index), sourcePosition.getZ(index));
            colors.push(sourceColor.getX(index), sourceColor.getY(index), sourceColor.getZ(index));
            randomValues.push(sourceRandom.getX(index));
            flowValues.push(sourceFlow.getX(index));
            edgeValues.push(edge);
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.setAttribute('aRandom', new THREE.Float32BufferAttribute(randomValues, 1));
        geometry.setAttribute('aFlow', new THREE.Float32BufferAttribute(flowValues, 1));
        geometry.setAttribute('aEdge', new THREE.Float32BufferAttribute(edgeValues, 1));
        geometry.computeBoundingSphere();
        return geometry;
    }

    const vertexShader = [
        'attribute float aRandom;',
        'attribute float aFlow;',
        'attribute float aEdge;',
        'uniform float uProgress;',
        'uniform float uTime;',
        'uniform float uPointSize;',
        'uniform vec2 uMouse;',
        'uniform float uMouseSpeed;',
        'varying vec3 vColor;',
        'varying float vAlpha;',
        'varying float vGlow;',
        'varying float vPointerGlow;',
        'float hash(float n) { return fract(sin(n) * 43758.5453123); }',
        'void main() {',
        '  vGlow = aEdge;',
        '  vColor = mix(color * 0.88, vec3(1.0, 0.84, 0.90), vGlow * 0.58);',
        '  vec3 base = position;',
        '  vec3 randomDirection = normalize(vec3(',
        '    hash(aRandom * 17.13) - 0.5,',
        '    hash(aRandom * 41.71) - 0.5,',
        '    hash(aRandom * 93.47) - 0.5',
        '  ));',
        '  float scatter = (1.0 - uProgress) * (3.2 + hash(aRandom * 7.1) * 7.0);',
        '  float settle = smoothstep(0.68, 1.0, uProgress);',
        '  vec3 introPosition = base + randomDirection * scatter;',
        '  float introAlpha = smoothstep(0.02, 0.32, uProgress) * (0.52 + uProgress * 0.48);',
        '  float edgeShimmer = 0.78 + 0.22 * sin(uTime * 1.15 + aRandom * 0.31);',
        '  float settledGlow = aEdge * edgeShimmer;',
        '  vGlow = mix(aEdge, settledGlow, settle);',
        '  vColor = mix(color * 0.88, vec3(1.0, 0.84, 0.90), vGlow * mix(0.58, 0.72, settle));',
        '  float radius = length(base);',
        '  float edge = smoothstep(0.45, 1.62, radius);',
        '  float breath = 0.5 + 0.5 * sin(uTime * 0.78);',
        '  float dissolveWave = 0.5 + 0.5 * sin(uTime * 0.62 + aRandom * 1.73 + base.y * 2.4);',
        '  float dissolve = pow(dissolveWave, 2.25) * edge * settle;',
        '  vec3 settledPosition = base * (1.0 + (0.006 + breath * 0.012) * settle);',
        '  settledPosition += randomDirection * scatter;',
        '  settledPosition += vec3(',
        '    sin(uTime * 0.43 + aRandom * 2.11),',
        '    cos(uTime * 0.36 + aRandom * 1.37),',
        '    sin(uTime * 0.40 + aRandom * 2.83)',
        '  ) * 0.014 * settle;',
        '  settledPosition += randomDirection * dissolve * (0.14 + breath * 0.26);',
        '  float flowPhase = fract(uTime * (0.035 + aFlow * 0.018) + hash(aRandom * 5.19));',
        '  float flowPulse = sin(flowPhase * 3.14159265);',
        '  vec3 flowDirection = normalize(vec3(',
        '    -base.y + sin(aRandom * 1.31) * 0.28,',
        '    base.x * 0.72 + cos(aRandom * 1.73) * 0.22,',
        '    sin(aRandom * 2.17) * 0.34',
        '  ));',
        '  settledPosition += flowDirection * aFlow * flowPulse * (0.18 + hash(aRandom * 8.7) * 0.58) * settle;',
        '  settledPosition += randomDirection * aFlow * sin(uTime * 0.31 + aRandom) * 0.055 * settle;',
        '  vec3 transformed = mix(introPosition, settledPosition, settle);',
        '  float settledAlpha = (0.96 - dissolve * 0.58) * mix(1.0, 0.20 + (1.0 - flowPhase) * 0.58, aFlow);',
        '  vAlpha = mix(introAlpha, settledAlpha, settle);',
        '  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);',
        '  vec4 projected = projectionMatrix * mvPosition;',
        '  vec2 ndc = projected.xy / projected.w;',
        '  vec2 mouseDelta = ndc - uMouse;',
        '  float mouseDistance = length(mouseDelta);',
        '  float interactionRadius = 0.105 + hash(aRandom * 12.37) * 0.050;',
        '  float influence = (1.0 - smoothstep(interactionRadius * 0.18, interactionRadius, mouseDistance)) * settle;',
        '  vPointerGlow = influence * (0.74 + min(1.0, uMouseSpeed) * 0.18);',
        '  vColor = mix(vColor, vec3(1.0, 0.92, 0.96), vPointerGlow * 0.88);',
        '  gl_Position = projectionMatrix * mvPosition;',
        '  float introPointSize = uPointSize * (0.72 + uProgress * 0.28);',
        '  float settledPointSize = uPointSize * (0.95 + breath * 0.10 + dissolve * 0.06 + vGlow * 0.62) * (1.0 + vPointerGlow * 0.46);',
        '  gl_PointSize = mix(introPointSize, settledPointSize, settle) * (4.8 / max(1.0, -mvPosition.z));',
        '}'
    ].join('\n');

    const fragmentShader = [
        'varying vec3 vColor;',
        'varying float vAlpha;',
        'varying float vGlow;',
        'varying float vPointerGlow;',
        'void main() {',
        '  vec2 centered = gl_PointCoord - vec2(0.5);',
        '  float distanceToCenter = length(centered);',
        '  float core = 1.0 - smoothstep(0.20, 0.43, distanceToCenter);',
        '  float halo = 1.0 - smoothstep(0.24, 0.50, distanceToCenter);',
        '  float alpha = max(max(core, halo * vGlow * 0.78), halo * vPointerGlow * 0.72);',
        '  if (alpha < 0.01) discard;',
        '  vec3 glowColor = vec3(1.0, 0.78, 0.87);',
        '  vec3 finalColor = mix(vColor, glowColor, vGlow * (1.0 - core) * 0.74);',
        '  finalColor = mix(finalColor, vec3(1.0, 0.95, 0.98), vPointerGlow * 0.92);',
        '  gl_FragColor = vec4(finalColor, alpha * vAlpha);',
        '}'
    ].join('\n');

    const edgeGlowFragmentShader = [
        'uniform float uProgress;',
        'varying vec3 vColor;',
        'varying float vAlpha;',
        'varying float vGlow;',
        'varying float vPointerGlow;',
        'void main() {',
        '  vec2 centered = gl_PointCoord - vec2(0.5);',
        '  float distanceToCenter = length(centered);',
        '  float halo = 1.0 - smoothstep(0.04, 0.50, distanceToCenter);',
        '  float introVisibility = smoothstep(0.68, 0.88, uProgress);',
        '  float alpha = halo * max(vGlow * 0.22, vPointerGlow * 0.18) * vAlpha * introVisibility;',
        '  if (alpha < 0.008) discard;',
        '  vec3 glowColor = mix(vec3(1.0, 0.69, 0.80), vec3(1.0, 0.96, 0.97), max(vGlow, vPointerGlow));',
        '  gl_FragColor = vec4(glowColor, alpha);',
        '}'
    ].join('\n');

    const uniforms = {
        uProgress: { value: reduceMotion ? 1 : 0 },
        uTime: { value: 0 },
        uPointSize: { value: window.innerWidth < 700 ? 2.65 : 2.24 },
        uMouse: { value: pointer },
        uMouseSpeed: { value: 0 }
    };

    const material = new THREE.ShaderMaterial({
        uniforms: uniforms,
        vertexShader: vertexShader,
        fragmentShader: fragmentShader,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending
    });
    const botanicalGeometry = createBotanicalGeometry();
    const glowUniforms = {
        uProgress: uniforms.uProgress,
        uTime: uniforms.uTime,
        uPointSize: { value: window.innerWidth < 700 ? 5.25 : 4.55 },
        uMouse: uniforms.uMouse,
        uMouseSpeed: uniforms.uMouseSpeed
    };
    const glowMaterial = new THREE.ShaderMaterial({
        uniforms: glowUniforms,
        vertexShader: vertexShader,
        fragmentShader: edgeGlowFragmentShader,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
    });
    const pointCloud = new THREE.Points(botanicalGeometry, material);
    const edgeGlowCloud = new THREE.Points(createEdgeGlowGeometry(botanicalGeometry), glowMaterial);
    const botanicalGroup = new THREE.Group();
    botanicalGroup.add(edgeGlowCloud, pointCloud);
    scene.add(botanicalGroup);
    hero.classList.add('particles-ready');
    edgeGlowCloud.visible = true;
    if (reduceMotion) hero.classList.add('particles-settled');

    function fitBotanicalGroup(width, height) {
        const aspect = width / Math.max(1, height);
        const isWide = aspect >= 1.35;
        const isPortrait = aspect < 0.82;
        const scale = isWide ? 1.92 : (isPortrait ? 1.22 : 1.52);
        botanicalGroup.scale.setScalar(scale);
        botanicalGroup.position.set(isWide ? 0.46 : (isPortrait ? 0.14 : 0.20), isWide ? -0.02 : -0.08, 0);
        uniforms.uPointSize.value = isWide ? 2.24 : (isPortrait ? 2.65 : 2.40);
        glowUniforms.uPointSize.value = isWide ? 4.55 : (isPortrait ? 5.25 : 4.85);
    }

    function resize() {
        const width = hero.clientWidth;
        const height = hero.clientHeight;

        if (width < 2 || height < 2) {
            return false;
        }

        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
        fitBotanicalGroup(width, height);
        return true;
    }

    function updatePointer(event) {
        const bounds = hero.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;

        pointerTarget.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
        pointerTarget.y = -(((event.clientY - bounds.top) / bounds.height) * 2 - 1);
        const dx = pointerPrimed ? event.clientX - previousPointerX : 0;
        const dy = pointerPrimed ? event.clientY - previousPointerY : 0;
        pointerSpeed = Math.min(2.2, Math.sqrt(dx * dx + dy * dy) / 24);
        previousPointerX = event.clientX;
        previousPointerY = event.clientY;
        pointerPrimed = true;
    }

    function clearPointer() {
        pointerTarget.set(8, 8);
        pointerSpeed = 0;
        pointerPrimed = false;
    }

    function prepareFrameResume() {
        needsFrameSync = true;
        previousRenderTime = 0;
        lastActiveFrameAt = 0;
        clearPointer();
    }

    function stopLoop() {
        if (!animationFrame) return;
        window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
    }

    function startLoop() {
        if (destroyed || animationFrame || !pageVisible || !heroVisible) return;
        animationFrame = window.requestAnimationFrame(animate);
    }

    function updatePageVisibility() {
        pageVisible = !document.hidden;
        prepareFrameResume();
        if (pageVisible && heroVisible) startLoop();
        else stopLoop();
    }

    const heroVisibilityObserver = new MutationObserver(function () {
        const wasVisible = heroVisible;
        heroVisible = hero.style.display !== 'none';
        if (heroVisible !== wasVisible) {
            prepareFrameResume();
            if (heroVisible && pageVisible) startLoop();
            else stopLoop();
        }
    });
    heroVisibilityObserver.observe(hero, { attributes: true, attributeFilter: ['style'] });

    function animate(now) {
        if (destroyed) return;
        animationFrame = 0;
        if (!pageVisible || !heroVisible) {
            previousRenderTime = now;
            lastActiveFrameAt = now;
            return;
        }

        let refreshedAfterResume = false;
        if (needsFrameSync) {
            if (!resize()) {
                previousRenderTime = now;
                lastActiveFrameAt = now;
                startLoop();
                return;
            }
            needsFrameSync = false;
            previousRenderTime = 0;
            lastActiveFrameAt = now;
            refreshedAfterResume = true;
        }

        // 给 30fps 节流留出一个很小的显示器刷新误差，避免 33.3ms 边界偶尔拖成约 50ms。
        const frameThreshold = targetFrameInterval ? Math.max(0, targetFrameInterval - 1.5) : 0;
        if (frameThreshold && now - previousRenderTime < frameThreshold) {
            startLoop();
            return;
        }
        previousRenderTime = now;
        const deltaSeconds = lastActiveFrameAt
            ? Math.min(0.1, Math.max(0, (now - lastActiveFrameAt) / 1000))
            : 0;
        lastActiveFrameAt = now;
        activeElapsedSeconds += deltaSeconds;
        if (!introComplete) introElapsedSeconds += deltaSeconds;
        const elapsed = activeElapsedSeconds;
        uniforms.uTime.value = reduceMotion ? 0 : elapsed;
        if (reduceMotion) {
            pointer.set(8, 8);
        } else {
            pointer.lerp(pointerTarget, 0.12);
        }
        uniforms.uMouseSpeed.value += ((reduceMotion ? 0 : pointerSpeed) - uniforms.uMouseSpeed.value) * 0.14;
        pointerSpeed *= 0.88;

        if (!reduceMotion) {
            const rawProgress = Math.min(1, Math.max(0, introElapsedSeconds / 2.6));
            uniforms.uProgress.value = 1 - Math.pow(1 - rawProgress, 3);
            if (rawProgress >= 1 && !introComplete) {
                introComplete = true;
                edgeGlowCloud.visible = true;
                hero.classList.add('particles-settled');
                hero.dispatchEvent(new CustomEvent('particlesettled'));
            }
            const pointerTurn = Math.abs(pointer.x) < 2 ? pointer.x * 0.025 : 0;
            botanicalGroup.rotation.y = Math.sin(elapsed * 0.17) * 0.055 + pointerTurn;
            botanicalGroup.rotation.x = Math.sin(elapsed * 0.20) * 0.012;
        }

        if (controls) controls.update();
        renderer.render(scene, camera);
        if (refreshedAfterResume) {
            hero.dispatchEvent(new CustomEvent('particlecanvasrefreshed'));
        }
        startLoop();
    }

    resize();
    const glowVisibilityAfterCompile = edgeGlowCloud.visible;
    edgeGlowCloud.visible = true;
    renderer.compile(scene, camera);
    edgeGlowCloud.visible = glowVisibilityAfterCompile;
    const initialFrameAt = performance.now();
    lastActiveFrameAt = initialFrameAt;
    previousRenderTime = initialFrameAt - targetFrameInterval;
    needsFrameSync = false;
    startLoop();
    hero.addEventListener('pointermove', updatePointer, { passive: true });
    hero.addEventListener('pointerleave', clearPointer, { passive: true });

    function handleWindowResize() {
        if (!pageVisible || !heroVisible) {
            prepareFrameResume();
            return;
        }
        prepareFrameResume();
        startLoop();
    }

    function disposeParticleScene() {
        if (destroyed) return;
        destroyed = true;
        stopLoop();
        heroVisibilityObserver.disconnect();
        hero.removeEventListener('pointermove', updatePointer);
        hero.removeEventListener('pointerleave', clearPointer);
        window.removeEventListener('resize', handleWindowResize);
        document.removeEventListener('visibilitychange', updatePageVisibility);
        window.removeEventListener('pageshow', handlePageShow);
        if (controls && typeof controls.dispose === 'function') controls.dispose();
        pointCloud.geometry.dispose();
        edgeGlowCloud.geometry.dispose();
        material.dispose();
        glowMaterial.dispose();
        renderer.dispose();
    }

    function handlePageShow() {
        if (destroyed) return;
        pageVisible = !document.hidden;
        heroVisible = hero.style.display !== 'none';
        prepareFrameResume();
        startLoop();
    }

    window.addEventListener('resize', handleWindowResize, { passive: true });
    document.addEventListener('visibilitychange', updatePageVisibility, { passive: true });
    window.addEventListener('pageshow', handlePageShow, { passive: true });
    window.addEventListener('pagehide', function (event) {
        if (event.persisted) {
            pageVisible = false;
            prepareFrameResume();
            stopLoop();
            return;
        }
        disposeParticleScene();
    }, { passive: true });
}());
