(function () {
    'use strict';

    var VERTEX_SHADER = [
        'precision mediump float;',
        'attribute vec2 a_position;',
        'varying vec2 v_uv;',
        'void main() {',
        '  v_uv = 0.5 * (a_position + 1.0);',
        '  gl_Position = vec4(a_position, 0.0, 1.0);',
        '}'
    ].join('\n');

    var FRAGMENT_SHADER = [
        'precision mediump float;',
        'varying vec2 v_uv;',
        'uniform sampler2D u_image;',
        'uniform float u_time;',
        'uniform float u_image_ratio;',
        'uniform float u_section_ratio;',
        '',
        'vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }',
        'vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }',
        'vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }',
        '',
        'float snoise(vec2 v) {',
        '  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);',
        '  vec2 i = floor(v + dot(v, C.yy));',
        '  vec2 x0 = v - i + dot(i, C.xx);',
        '  vec2 i1 = x0.x > x0.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);',
        '  vec4 x12 = x0.xyxy + C.xxzz;',
        '  x12.xy -= i1;',
        '  i = mod289(i);',
        '  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));',
        '  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);',
        '  m = m * m;',
        '  m = m * m;',
        '  vec3 x = 2.0 * fract(p * C.www) - 1.0;',
        '  vec3 h = abs(x) - 0.5;',
        '  vec3 ox = floor(x + 0.5);',
        '  vec3 a0 = x - ox;',
        '  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);',
        '  vec3 g;',
        '  g.x = a0.x * x0.x + h.x * x0.y;',
        '  g.yz = a0.yz * x12.xz + h.yz * x12.yw;',
        '  return 130.0 * dot(m, g);',
        '}',
        '',
        'mat2 rotate2d(float angle) {',
        '  return mat2(cos(angle), sin(angle), -sin(angle), cos(angle));',
        '}',
        '',
        'float surfaceNoise(vec2 uv, float time) {',
        '  vec2 n = vec2(0.1);',
        '  vec2 total = vec2(0.1);',
        '  float scale = 7.0;',
        '  mat2 rotation = rotate2d(0.5);',
        '  for (int i = 0; i < 10; i++) {',
        '    uv *= rotation;',
        '    n *= rotation;',
        '    float index = float(i);',
        '    vec2 q = uv * scale + index + n + (0.5 + 0.5 * index) * (mod(index, 2.0) - 1.0) * time;',
        '    n += sin(q);',
        '    total += cos(q) / scale;',
        '    scale *= 1.2;',
        '  }',
        '  return total.x + total.y + 0.1;',
        '}',
        '',
        'void main() {',
        '  vec2 section_uv = vec2(v_uv.x, 1.0 - v_uv.y);',
        '  vec2 field_uv = section_uv;',
        '  field_uv.x *= u_section_ratio;',
        '',
        '  float time = u_time * 0.002;',
        '  float outer = snoise((0.3 + 0.1 * sin(time)) * field_uv + vec2(0.0, 0.2 * time));',
        '  vec2 surface_uv = 2.0 * field_uv + outer * 0.2;',
        '  float surface = surfaceNoise(surface_uv, time);',
        '  surface *= pow(max(field_uv.y, 0.001), 0.3);',
        '  surface = surface * surface;',
        '',
        '  vec2 image_uv = section_uv - 0.5;',
        '  if (u_section_ratio > u_image_ratio) {',
        '    image_uv.y *= u_image_ratio / u_section_ratio;',
        '  } else {',
        '    image_uv.x *= u_section_ratio / u_image_ratio;',
        '  }',
        '  image_uv += 0.5;',
        '',
        '  image_uv += vec2(outer) * 0.0035;',
        '  image_uv += vec2(surface) * 0.006;',
        '  image_uv = clamp(image_uv, vec2(0.002), vec2(0.998));',
        '  vec3 color = texture2D(u_image, image_uv).rgb;',
        '  color *= 1.0 + 0.08 * surface;',
        '  color += 0.08 * vec3(0.6, 1.0, 1.0) * surface;',
        '  gl_FragColor = vec4(color, 1.0);',
        '}'
    ].join('\n');

    var section = document.querySelector('.internship-section');
    var page = document.getElementById('internship-page');
    var contentArea = document.getElementById('content-area');
    var layer = section ? section.querySelector('.sf-water-ripple-layer') : null;
    var canvas = layer ? layer.querySelector('.sf-water-ripple-canvas') : null;

    if (!section || !page || !contentArea || !layer || !canvas) {
        return;
    }

    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    var compactViewport = window.matchMedia('(max-width: 767px)');
    var saveData = Boolean(navigator.connection && navigator.connection.saveData);
    var gl = null;
    var program = null;
    var vertexShader = null;
    var fragmentShader = null;
    var vertexBuffer = null;
    var texture = null;
    var image = null;
    var uniforms = null;
    var frameId = 0;
    var lastFrameAt = 0;
    var animationStartedAt = 0;
    var initialized = false;
    var initializing = false;
    var disposed = false;
    var ready = false;
    var resizeObserver = null;

    function isPageActive() {
        return page.classList.contains('active') && contentArea.classList.contains('active');
    }

    function isEffectAllowed() {
        return !reducedMotion.matches && !compactViewport.matches && !saveData;
    }

    function shouldAnimate() {
        return ready && isPageActive() && isEffectAllowed() && !document.hidden;
    }

    function compileShader(type, source) {
        var shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);

        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            var message = gl.getShaderInfoLog(shader) || 'Unknown shader error';
            gl.deleteShader(shader);
            throw new Error(message);
        }

        return shader;
    }

    function createProgram() {
        vertexShader = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
        fragmentShader = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
        var nextProgram = gl.createProgram();
        gl.attachShader(nextProgram, vertexShader);
        gl.attachShader(nextProgram, fragmentShader);
        gl.linkProgram(nextProgram);

        if (!gl.getProgramParameter(nextProgram, gl.LINK_STATUS)) {
            var message = gl.getProgramInfoLog(nextProgram) || 'Unknown program error';
            gl.deleteProgram(nextProgram);
            throw new Error(message);
        }

        return nextProgram;
    }

    function resizeCanvas() {
        if (!gl || !canvas) {
            return;
        }

        var rect = layer.getBoundingClientRect();
        var cssWidth = Math.max(1, Math.round(rect.width));
        var cssHeight = Math.max(1, Math.round(rect.height));
        var deviceScale = Math.min(window.devicePixelRatio || 1, 1.25);
        var maxPixels = 2073600;
        var pixelScale = Math.min(deviceScale, Math.sqrt(maxPixels / (cssWidth * cssHeight)));
        var width = Math.max(1, Math.round(cssWidth * pixelScale));
        var height = Math.max(1, Math.round(cssHeight * pixelScale));

        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }

        gl.viewport(0, 0, width, height);
        gl.uniform1f(uniforms.sectionRatio, cssWidth / cssHeight);

        if (image) {
            gl.uniform1f(uniforms.imageRatio, image.naturalWidth / image.naturalHeight);
        }
    }

    function uploadTexture(sourceImage) {
        texture = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceImage);
        gl.uniform1i(uniforms.image, 0);
        gl.uniform1f(uniforms.imageRatio, sourceImage.naturalWidth / sourceImage.naturalHeight);
    }

    function draw(time) {
        if (!gl || !ready) {
            return;
        }

        gl.uniform1f(uniforms.time, time);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function stopLoop() {
        if (frameId) {
            window.cancelAnimationFrame(frameId);
            frameId = 0;
        }
        layer.dataset.animating = 'false';
    }

    function renderLoop(time) {
        if (!shouldAnimate()) {
            stopLoop();
            return;
        }

        if (time - lastFrameAt >= 33) {
            lastFrameAt = time;
            draw(time - animationStartedAt);
        }

        frameId = window.requestAnimationFrame(renderLoop);
    }

    function startLoop() {
        if (!frameId && shouldAnimate()) {
            lastFrameAt = 0;
            layer.dataset.animating = 'true';
            frameId = window.requestAnimationFrame(renderLoop);
        }
    }

    function loadBackgroundImage() {
        return new Promise(function (resolve, reject) {
            var nextImage = new Image();
            nextImage.decoding = 'async';
            nextImage.addEventListener('load', function () {
                resolve(nextImage);
            }, { once: true });
            nextImage.addEventListener('error', reject, { once: true });
            nextImage.src = './images/shun1.jpg';

            if (nextImage.complete && nextImage.naturalWidth) {
                resolve(nextImage);
            }
        });
    }

    function initialize() {
        if (initialized || initializing || disposed || !isEffectAllowed() || !isPageActive()) {
            return;
        }

        initializing = true;

        try {
            gl = canvas.getContext('webgl', {
                alpha: false,
                antialias: false,
                depth: false,
                stencil: false,
                premultipliedAlpha: false,
                preserveDrawingBuffer: false,
                powerPreference: 'low-power'
            });

            if (!gl) {
                initializing = false;
                return;
            }

            program = createProgram();
            gl.useProgram(program);

            uniforms = {
                image: gl.getUniformLocation(program, 'u_image'),
                time: gl.getUniformLocation(program, 'u_time'),
                imageRatio: gl.getUniformLocation(program, 'u_image_ratio'),
                sectionRatio: gl.getUniformLocation(program, 'u_section_ratio')
            };

            var vertices = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
            vertexBuffer = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
            gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

            var position = gl.getAttribLocation(program, 'a_position');
            gl.enableVertexAttribArray(position);
            gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

            resizeCanvas();

            loadBackgroundImage().then(function (loadedImage) {
                if (disposed || !gl) {
                    return;
                }

                image = loadedImage;
                uploadTexture(image);
                resizeCanvas();
                ready = true;
                initialized = true;
                initializing = false;
                animationStartedAt = performance.now();
                draw(0);
                section.classList.add('has-water-ripple');
                layer.classList.add('is-ready');
                startLoop();
            }).catch(function (error) {
                initializing = false;
                section.classList.remove('has-water-ripple');
                console.warn('SF water background could not be loaded.', error);
            });
        } catch (error) {
            initializing = false;
            section.classList.remove('has-water-ripple');
            console.warn('SF water background is unavailable.', error);
        }
    }

    function syncEffect() {
        if (!isEffectAllowed()) {
            stopLoop();
            section.classList.remove('has-water-ripple');
            layer.classList.remove('is-ready');
            return;
        }

        if (isPageActive() && !initialized && !initializing) {
            window.requestAnimationFrame(initialize);
            return;
        }

        if (ready) {
            layer.classList.add('is-ready');
        }

        if (shouldAnimate()) {
            startLoop();
        } else {
            stopLoop();
        }
    }

    function dispose() {
        if (disposed) {
            return;
        }

        disposed = true;
        stopLoop();
        section.classList.remove('has-water-ripple');

        if (resizeObserver) {
            resizeObserver.disconnect();
        }

        if (!gl) {
            return;
        }

        if (texture) {
            gl.deleteTexture(texture);
        }
        if (vertexBuffer) {
            gl.deleteBuffer(vertexBuffer);
        }
        if (program && vertexShader) {
            gl.detachShader(program, vertexShader);
        }
        if (program && fragmentShader) {
            gl.detachShader(program, fragmentShader);
        }
        if (vertexShader) {
            gl.deleteShader(vertexShader);
        }
        if (fragmentShader) {
            gl.deleteShader(fragmentShader);
        }
        if (program) {
            gl.deleteProgram(program);
        }
    }

    var classObserver = new MutationObserver(syncEffect);
    classObserver.observe(page, { attributes: true, attributeFilter: ['class'] });
    classObserver.observe(contentArea, { attributes: true, attributeFilter: ['class'] });

    if ('ResizeObserver' in window) {
        resizeObserver = new ResizeObserver(function () {
            if (initialized) {
                resizeCanvas();
                draw(Math.max(0, performance.now() - animationStartedAt));
            }
        });
        resizeObserver.observe(layer);
    } else {
        window.addEventListener('resize', resizeCanvas, { passive: true });
    }

    reducedMotion.addEventListener('change', syncEffect);
    compactViewport.addEventListener('change', syncEffect);
    document.addEventListener('visibilitychange', syncEffect);
    window.addEventListener('pagehide', function () {
        classObserver.disconnect();
        dispose();
    }, { once: true });

    canvas.addEventListener('webglcontextlost', function (event) {
        event.preventDefault();
        stopLoop();
        ready = false;
        section.classList.remove('has-water-ripple');
        layer.classList.remove('is-ready');
    });

    canvas.addEventListener('webglcontextrestored', function () {
        gl = null;
        program = null;
        vertexShader = null;
        fragmentShader = null;
        vertexBuffer = null;
        texture = null;
        uniforms = null;
        ready = false;
        initialized = false;
        initializing = false;
        syncEffect();
    });

    syncEffect();
}());
