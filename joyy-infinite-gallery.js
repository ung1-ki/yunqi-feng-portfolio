(function () {
    'use strict';

    var gallery = document.querySelector('[data-joyy-gallery]');
    var marquee = gallery && gallery.querySelector('[data-joyy-marquee]');

    if (!gallery || !marquee) {
        return;
    }

    var projects = [
        ['01', '拉美主播素材优化'],
        ['02', '拉美主播素材优化'],
        ['03', '竞品素材参仿'],
        ['04', '拉美主播素材优化'],
        ['05', 'LGBTQ 口播'],
        ['06', 'LGBTQ 口播'],
        ['07', '解压拼接口播'],
        ['08', '吸睛片头拼接'],
        ['09', '亚裔口播 AI'],
        ['10', '亚裔解压拼接口播'],
        ['11', '拉美白人泳装 AI 口播'],
        ['12', '英国市场物料加工'],
        ['13', '拉美主播口播'],
        ['14', '黑人对镜口播'],
        ['15', '黑人口播'],
        ['16', '拉美家居场景'],
        ['17', '拉美多场景口播'],
        ['18', '拉美超现实场景'],
        ['19', '黑人骑马口播'],
        ['20', '拉美骑马口播'],
        ['21', '菲律宾农村户外口播'],
        ['22', '亚裔解压内容'],
        ['23', '亚裔英语农村户外'],
        ['24', '越南农村户外口播'],
        ['25', '白人骑马口播'],
        ['26', '黑人骑马口播'],
        ['27', '拉美骑马口播'],
        ['28', '白人骑马口播'],
        ['29', '菲律宾建筑场景口播'],
        ['30', '菲律宾街区场景口播'],
        ['31', '菲律宾户外工作场景口播'],
        ['32', '菲律宾建筑工地口播'],
        ['33', '菲律宾直播推广口播'],
        ['34', '菲律宾户外直播推广口播'],
        ['35', '竞品素材创意剪辑'],
        ['36', '吸睛片头创意剪辑'],
        ['37', '英国市场物料剪辑'],
        ['38', '拉美家居场景口播'],
        ['39', '拉美超现实场景口播'],
        ['40', '亚裔解压场景内容'],
        ['41', '菲律宾农村户外口播'],
        ['42', '越南农村户外口播']
    ].map(function (project) {
        return {
            id: project[0],
            title: project[1],
            preview: './videos/joyy/joyy-' + project[0] + '-preview.mp4',
            poster: './videos/joyy/joyy-' + project[0] + '-poster.jpg'
        };
    });

    var projectsById = {};
    projects.forEach(function (project) {
        projectsById[project.id] = project;
    });

    var rowOrder = [
        ['29', '08', '11', '22', '05', '35', '18', '24', '14', '32', '27', '10', '37', '25'],
        ['31', '12', '21', '16', '06', '36', '20', '04', '23', '34', '15', '38', '28', '07'],
        ['33', '09', '17', '03', '13', '40', '19', '02', '26', '30', '01', '39', '41', '42']
    ];

    var rows = rowOrder.map(function (ids) {
        return ids.map(function (id) {
            return projectsById[id];
        });
    });

    function createCard(project, isClone) {
        var card = document.createElement('button');
        var video = document.createElement('video');

        card.className = 'joyy-video-card';
        card.type = 'button';
        card.setAttribute('aria-label', '播放短视频预览：' + project.title);
        card.dataset.joyyCard = '';

        if (isClone) {
            card.tabIndex = -1;
        }

        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'none';
        video.poster = project.poster;
        video.dataset.src = project.preview;
        video.setAttribute('aria-hidden', 'true');

        card.appendChild(video);
        return card;
    }

    function createSegment(items, isClone) {
        var segment = document.createElement('div');
        segment.className = 'joyy-marquee-segment';

        if (isClone) {
            segment.setAttribute('aria-hidden', 'true');
        }

        items.forEach(function (project) {
            segment.appendChild(createCard(project, isClone));
        });

        return segment;
    }

    rows.forEach(function (items, index) {
        var row = document.createElement('div');
        var track = document.createElement('div');

        row.className = 'joyy-marquee-row joyy-marquee-row-' + (index + 1);
        track.className = 'joyy-marquee-track';
        track.appendChild(createSegment(items, false));
        track.appendChild(createSegment(items, true));
        row.appendChild(track);
        marquee.appendChild(row);
    });

    function ensureVideo(video) {
        if (!video || video.src) {
            return;
        }

        video.src = video.dataset.src;
        video.load();
    }

    function stopCard(card) {
        var video = card && card.querySelector('video');
        if (!video) {
            return;
        }

        video.pause();
        card.classList.remove('is-playing');
        card.closest('.joyy-marquee-row').classList.remove('is-playing');
    }

    function stopAll(exceptCard) {
        gallery.querySelectorAll('[data-joyy-card].is-playing').forEach(function (card) {
            if (card !== exceptCard) {
                stopCard(card);
            }
        });
    }

    function playCard(card) {
        var video = card && card.querySelector('video');
        if (!video) {
            return;
        }

        stopAll(card);
        ensureVideo(video);
        card.classList.add('is-playing');
        card.closest('.joyy-marquee-row').classList.add('is-playing');
        video.play().catch(function () {
            stopCard(card);
        });
    }

    gallery.addEventListener('pointerover', function (event) {
        var card = event.target.closest('[data-joyy-card]');
        if (!card || card.contains(event.relatedTarget)) {
            return;
        }
        playCard(card);
    });

    gallery.addEventListener('pointerout', function (event) {
        var card = event.target.closest('[data-joyy-card]');
        if (!card || card.contains(event.relatedTarget)) {
            return;
        }
        stopCard(card);
    });

    gallery.addEventListener('focusin', function (event) {
        var card = event.target.closest('[data-joyy-card]');
        if (card) {
            playCard(card);
        }
    });

    gallery.addEventListener('focusout', function (event) {
        var card = event.target.closest('[data-joyy-card]');
        if (card && !card.contains(event.relatedTarget)) {
            stopCard(card);
        }
    });

    gallery.addEventListener('click', function (event) {
        var card = event.target.closest('[data-joyy-card]');
        if (!card) {
            return;
        }

        if (card.classList.contains('is-playing')) {
            stopCard(card);
        } else {
            playCard(card);
        }
    });

    document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
            stopAll();
        }
    });

    var joyyPage = document.getElementById('joyy-page');
    if (joyyPage && window.MutationObserver) {
        new MutationObserver(function () {
            if (!joyyPage.classList.contains('active')) {
                stopAll();
            }
        }).observe(joyyPage, { attributes: true, attributeFilter: ['class'] });
    }
}());
