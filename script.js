// 等待DOM加载完成
document.addEventListener('DOMContentLoaded', function() {
    
    // 导航功能
    const contentArea = document.getElementById('content-area');
    const backToHome = document.getElementById('back-to-home');
    const hero = document.querySelector('.hero');
    const aboutSection = document.querySelector('.hero-image-section');
    const aboutTrigger = aboutSection ? aboutSection.querySelector('.about-trigger') : null;

    if (aboutSection && aboutTrigger) {
        const resetAboutDrawer = function () {
            const activeElement = document.activeElement;

            if (activeElement instanceof HTMLElement && aboutSection.contains(activeElement)) {
                activeElement.blur();
            }

            aboutSection.classList.add('is-return-reset');
        };

        const releaseAboutDrawer = function () {
            aboutSection.classList.remove('is-return-reset');
        };

        aboutSection.querySelectorAll('a').forEach(function (link) {
            link.addEventListener('click', resetAboutDrawer);
        });

        aboutTrigger.addEventListener('click', releaseAboutDrawer);
        aboutTrigger.addEventListener('focus', releaseAboutDrawer);

        document.addEventListener('pointermove', function (event) {
            if (!aboutSection.classList.contains('is-return-reset')) {
                return;
            }

            if (!aboutSection.contains(event.target) || aboutTrigger.contains(event.target)) {
                releaseAboutDrawer();
            }
        }, { passive: true });

        document.addEventListener('keydown', function (event) {
            if (event.key === 'Escape' && aboutSection.matches(':hover, :focus-within')) {
                resetAboutDrawer();
            }
        });

        document.addEventListener('visibilitychange', function () {
            if (!document.hidden) {
                resetAboutDrawer();
            }
        });

        window.addEventListener('pageshow', resetAboutDrawer);
    }

    function applyTextRoll(element, options) {
        if (!element || element.dataset.textRollReady === 'true') {
            return;
        }

        const text = element.textContent;
        const settings = options || {};
        const start = settings.start || 0;
        const step = settings.step || 60;
        const duration = settings.duration || 500;
        const fragment = document.createDocumentFragment();

        element.textContent = '';
        element.setAttribute('aria-label', text);
        element.classList.add('text-roll-enhanced');
        element.style.setProperty('--roll-start', start + 'ms');
        element.style.setProperty('--roll-step', step + 'ms');
        element.style.setProperty('--roll-duration', duration + 'ms');
        element.style.setProperty('--roll-cycle', (settings.cycle || 5200) + 'ms');

        Array.from(text).forEach((letter, index) => {
            const character = letter === ' ' ? '\u00a0' : letter;
            const wrapper = document.createElement('span');
            const outgoing = document.createElement('span');
            const incoming = document.createElement('span');
            const spacer = document.createElement('span');

            wrapper.className = 'text-roll-char';
            wrapper.setAttribute('aria-hidden', 'true');
            wrapper.style.setProperty('--roll-index', index);
            outgoing.className = 'text-roll-face text-roll-face-out';
            incoming.className = 'text-roll-face text-roll-face-in';
            spacer.className = 'text-roll-spacer';
            outgoing.textContent = character;
            incoming.textContent = character;
            spacer.textContent = character;
            wrapper.append(outgoing, incoming, spacer);
            fragment.appendChild(wrapper);
        });

        element.appendChild(fragment);
        element.dataset.textRollReady = 'true';
    }

    applyTextRoll(document.querySelector('.internship-portfolio-title'), {
        start: 720,
        step: 48,
        duration: 500,
        cycle: 5200
    });
    applyTextRoll(document.querySelector('.internship-portfolio-subtitle'), {
        start: 980,
        step: 82,
        duration: 500,
        cycle: 5200
    });
    
    // 导航链接点击事件
    document.querySelectorAll('.hero-nav-item[href^="#"]').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const targetId = this.getAttribute('href').substring(1);
            
            console.log('点击了导航链接:', targetId);
            
            // 隐藏主界面
            hero.style.display = 'none';
            
            // 显示内容区域
            contentArea.classList.add('active');
            backToHome.classList.add('active');
            
            // 隐藏所有项目页面
            document.querySelectorAll('.project-page').forEach(page => {
                page.classList.remove('active');
            });
            
            // 显示对应的项目页面
            const targetPage = document.getElementById(targetId + '-page');
            if (targetPage) {
                targetPage.classList.add('active');
                console.log('显示项目页面:', targetId + '-page');
                
                // 滚动到页面顶部
                setTimeout(() => {
                    targetPage.scrollTop = 0;
                    window.scrollTo(0, 0);
                }, 50);
            }
        });
    });
    
    // 返回主页按钮点击事件
    backToHome.addEventListener('click', function(e) {
        e.preventDefault();
        
        // 暂停所有视频
        if (window.pauseAllVideos) {
            window.pauseAllVideos();
        }
        
        // 隐藏内容区域
        contentArea.classList.remove('active');
        backToHome.classList.remove('active');
        
        // 隐藏所有项目页面
        document.querySelectorAll('.project-page').forEach(page => {
            page.classList.remove('active');
        });
        
        // 显示主界面
        hero.style.display = 'flex';
        
        // 滚动到页面顶部
        window.scrollTo(0, 0);
    });
    
    // 滚动动画效果
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };
    
    const observer = new IntersectionObserver(function(entries) {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('aos-animate');
            }
        });
    }, observerOptions);
    
    // 观察所有带有data-aos属性的元素
    const animatedElements = document.querySelectorAll('[data-aos]');
    animatedElements.forEach(el => {
        observer.observe(el);
    });
    
    // 导航栏滚动效果
    let lastScrollTop = 0;
    const header = document.querySelector('.header');
    
    window.addEventListener('scroll', function() {
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        
        // 添加滚动阴影效果
        if (scrollTop > 100) {
            header.style.background = 'rgba(255, 255, 255, 0.98)';
            header.style.boxShadow = '0 2px 30px rgba(0, 0, 0, 0.15)';
        } else {
            header.style.background = 'rgba(255, 255, 255, 0.95)';
            header.style.boxShadow = '0 2px 20px rgba(0, 0, 0, 0.1)';
        }
        
        lastScrollTop = scrollTop;
    });
    
    // 作品卡片悬停效果增强
    const workItems = document.querySelectorAll('.work-item');
    
    workItems.forEach(item => {
        item.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-15px) scale(1.02)';
        });
        
        item.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0) scale(1)';
        });
    });
    
    // 图片懒加载（如果使用真实图片）
    const images = document.querySelectorAll('.work-image img');
    
    if ('IntersectionObserver' in window) {
        const imageObserver = new IntersectionObserver(function(entries) {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const img = entry.target;
                    img.style.opacity = '1';
                    img.style.transform = 'scale(1)';
                    imageObserver.unobserve(img);
                }
            });
        });
        
        images.forEach(img => {
            img.style.opacity = '0';
            img.style.transform = 'scale(1.1)';
            img.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
            imageObserver.observe(img);
        });
    }
    
    // 添加页面加载动画
    window.addEventListener('load', function() {
        document.body.classList.add('loaded');
        
        // 为每个板块添加延迟动画
        const sections = document.querySelectorAll('.section');
        sections.forEach((section, index) => {
            setTimeout(() => {
                section.style.opacity = '1';
                section.style.transform = 'translateY(0)';
            }, index * 200);
        });
    });
    
    // 平滑滚动到顶部功能
    const scrollToTopBtn = document.createElement('button');
    scrollToTopBtn.innerHTML = '↑';
    scrollToTopBtn.className = 'scroll-to-top';
    scrollToTopBtn.style.cssText = `
        position: fixed;
        bottom: 30px;
        right: 30px;
        width: 50px;
        height: 50px;
        background: linear-gradient(135deg, #3498db, #2980b9);
        color: white;
        border: none;
        border-radius: 50%;
        font-size: 20px;
        cursor: pointer;
        opacity: 0;
        visibility: hidden;
        transition: all 0.3s ease;
        z-index: 1000;
        box-shadow: 0 4px 15px rgba(52, 152, 219, 0.3);
    `;
    
    document.body.appendChild(scrollToTopBtn);
    
    // 显示/隐藏回到顶部按钮
    window.addEventListener('scroll', function() {
        if (window.pageYOffset > 300) {
            scrollToTopBtn.style.opacity = '1';
            scrollToTopBtn.style.visibility = 'visible';
        } else {
            scrollToTopBtn.style.opacity = '0';
            scrollToTopBtn.style.visibility = 'hidden';
        }
    });
    
    // 点击回到顶部
    scrollToTopBtn.addEventListener('click', function() {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
    
    // 悬停效果
    scrollToTopBtn.addEventListener('mouseenter', function() {
        this.style.transform = 'scale(1.1)';
        this.style.boxShadow = '0 6px 20px rgba(52, 152, 219, 0.4)';
    });
    
    scrollToTopBtn.addEventListener('mouseleave', function() {
        this.style.transform = 'scale(1)';
        this.style.boxShadow = '0 4px 15px rgba(52, 152, 219, 0.3)';
    });
    
    // 添加键盘导航支持
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Home') {
            e.preventDefault();
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        } else if (e.key === 'End') {
            e.preventDefault();
            window.scrollTo({
                top: document.body.scrollHeight,
                behavior: 'smooth'
            });
        }
    });
    
    // 添加触摸设备支持
    if ('ontouchstart' in window) {
        // 为触摸设备优化悬停效果
        workItems.forEach(item => {
            item.addEventListener('touchstart', function() {
                this.style.transform = 'translateY(-5px)';
            });
            
            item.addEventListener('touchend', function() {
                this.style.transform = 'translateY(0)';
            });
        });
    }
    
    // 性能优化：节流滚动事件
    let ticking = false;
    
    function updateOnScroll() {
        // 这里可以添加需要优化的滚动处理逻辑
        ticking = false;
    }
    
    function requestTick() {
        if (!ticking) {
            requestAnimationFrame(updateOnScroll);
            ticking = true;
        }
    }
    
    window.addEventListener('scroll', requestTick);
    
    // 添加页面可见性API支持
    document.addEventListener('visibilitychange', function() {
        if (document.hidden) {
            // 页面不可见时暂停动画
            document.body.style.animationPlayState = 'paused';
        } else {
            // 页面可见时恢复动画
            document.body.style.animationPlayState = 'running';
        }
    });
    
    // 鼠标跟随滚动效果
    const introText = document.querySelector('.intro-text');
    const introContainer = document.querySelector('.intro-text-container');
    
    if (introText && introContainer) {
        introContainer.addEventListener('mousemove', function(e) {
            const rect = this.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            // 计算鼠标在容器中的相对位置（0-1）
            const xPercent = x / rect.width;
            const yPercent = y / rect.height;
            
            // 根据鼠标位置计算文字偏移
            const maxOffsetX = 20; // 最大水平偏移
            const maxOffsetY = 15; // 最大垂直偏移
            
            const offsetX = (xPercent - 0.5) * maxOffsetX;
            const offsetY = (yPercent - 0.5) * maxOffsetY;
            
            // 应用变换
            introText.style.transform = `translate(${offsetX}px, ${offsetY}px)`;
        });
        
        // 鼠标离开时恢复原位
        introContainer.addEventListener('mouseleave', function() {
            introText.style.transform = 'translate(0, 0)';
        });
    }
    
         // 初始化完成提示
     console.log('个人作品集网站已加载完成！');
    
    // 视频控制功能
    window.pauseAllVideos = function() {
        const allVideos = document.querySelectorAll('video');
        allVideos.forEach(video => {
            if (!video.paused) {
                video.pause();
            }
        });
    };

    // 为所有视频添加播放事件监听器
    const allVideos = document.querySelectorAll('video');
    allVideos.forEach(video => {
        video.addEventListener('play', function() {
            console.log('Video started playing:', this.id);
            // 暂停所有其他视频
            allVideos.forEach(otherVideo => {
                if (otherVideo !== this && !otherVideo.paused) {
                    otherVideo.pause();
                    console.log('Paused other video:', otherVideo.id);
                }
            });
        });
    });
});
