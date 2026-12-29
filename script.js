document.addEventListener('DOMContentLoaded', () => {
    // Intersection Observer for Animations
    const observerOptions = {
        threshold: 0.1
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, observerOptions);

    document.querySelectorAll('.content-section').forEach(section => {
        observer.observe(section);
    });

    // Intro Screen Logic
    const introScreen = document.getElementById('intro-screen');
    const progress = document.querySelector('.loading-progress');
    
    // オープニングを出さないとき（2回目以降など）は、進み具合の表示も動かさない
    if (introScreen && progress && !document.documentElement.classList.contains('skip-intro')) {
        let width = 0;
        const interval = setInterval(() => {
            if (width >= 100) {
                clearInterval(interval);
                setTimeout(() => {
                    introScreen.style.opacity = '0';
                    setTimeout(() => {
                        introScreen.style.display = 'none';
                    }, 500);
                }, 500);
            } else {
                width += Math.random() * 15;
                if (width > 100) width = 100;
                progress.style.width = width + '%';
            }
        }, 150);
    }

    // Initial check for hash scrolling
    if (window.location.hash) {
        setTimeout(() => {
            const target = document.querySelector(window.location.hash);
            if (target) {
                const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
                target.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
            }
        }, 1000);
    }
    // === 秘密の閲覧カウンター（管理者専用の隠しコマンド） ===
    // サイトの月間閲覧数を裏側でカウントし、ロゴを5回連続クリックしたときだけ画面に表示します。
    (function initSecretCounter() {
        // 1. 今月のキーを作成
        const date = new Date();
        const yearMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

        // 2. 閲覧数の集計は停止中
        // 使っていた CounterAPI の v1 が 2026年8月に廃止され、数を取得できなくなったため。
        // 新しい集計方法が決まったら、ここで currentViews に数値を入れる。
        const currentViews = null;

        // 3. 秘密のコマンド（ロゴをクリックで表示）
        let clickCount = 0;
        let lastClickTime = 0;
        
        const logos = document.querySelectorAll('.logo, .intro-logo');
        
        logos.forEach(logo => {
            logo.style.cursor = 'pointer'; 
            
            logo.addEventListener('click', () => {
                const now = Date.now();
                if (now - lastClickTime < 1000) {
                    clickCount++;
                } else {
                    clickCount = 1;
                }
                lastClickTime = now;
                
                if (clickCount >= 5) {
                    // 管理者であることをブラウザに記録する
                    localStorage.setItem('isAdminLOFI', 'true');
                    showAdminDashboard(yearMonth, currentViews);
                    clickCount = 0;
                }
            });
        });

        function showAdminDashboard(month, views) {
            if (document.getElementById('admin-dashboard-secret')) return;

            const dash = document.createElement('div');
            dash.id = 'admin-dashboard-secret';
            dash.style.position = 'fixed';
            dash.style.bottom = '20px';
            dash.style.left = '20px';
            dash.style.background = 'rgba(5, 5, 8, 0.95)';
            dash.style.border = '1px solid var(--accent-color)';
            dash.style.boxShadow = '0 0 20px rgba(138,43,226,0.6)';
            dash.style.color = '#00d4ff';
            dash.style.padding = '20px 30px';
            dash.style.borderRadius = '10px';
            dash.style.zIndex = '10000000';
            dash.style.fontFamily = 'monospace';
            dash.style.fontSize = '1.2rem';
            dash.style.animation = 'fadeIn 0.5s ease-out';
            
            dash.innerHTML = `
                <div style="font-size:0.8rem; color:var(--tertiary-accent); margin-bottom:5px; text-shadow: 0 0 5px var(--tertiary-accent);">[ SYSTEM ADMIN ACCESS GRANTED ]</div>
                <div style="color:#fff; font-weight:bold; font-size:1.1rem;">${month} 閲覧数: ${views === null ? '集計停止中' : `<span style="font-size:1.8rem; color:var(--accent-color);">${views}</span> 回`}</div>
                <div style="font-size:0.75rem; color:#888; margin-top:10px; cursor:pointer; text-decoration:underline;" onclick="this.parentElement.remove()">[ CLOSE ]</div>
            `;
            
            document.body.appendChild(dash);
        }
    })();
});
