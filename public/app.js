const SUPABASE_URL = 'https://iocasxmyoriowxwcxozg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_Jrn6le7c5XfioPMP6KvrNw_yujLLHEJ';
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const escapeHtml = (unsafe) => {
    if (!unsafe) return '';
    return String(unsafe).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"}[m]));
};

document.addEventListener('DOMContentLoaded', () => {
    const authOverlay = document.getElementById('authOverlay');
    const mainDashboard = document.getElementById('mainDashboard');
    const loginView = document.getElementById('loginView');
    const signupView = document.getElementById('signupView');
    
    const loginEmpNo = document.getElementById('loginEmpNo');
    const loginBtn = document.getElementById('loginBtn');
    const showSignupBtn = document.getElementById('showSignupBtn');
    
    const signupEmpNo = document.getElementById('signupEmpNo');
    const signupName = document.getElementById('signupName');
    const signupPhone = document.getElementById('signupPhone');
    const signupBtn = document.getElementById('signupBtn');
    const showLoginBtn = document.getElementById('showLoginBtn');

    // 세션 체크 (자동 로그인)
    const savedUser = sessionStorage.getItem('nice_user');
    if (savedUser) {
        showDashboard();
    }

    // Auth UI Transitions
    showSignupBtn.onclick = () => { loginView.style.display = 'none'; signupView.style.display = 'block'; };
    showLoginBtn.onclick = () => { signupView.style.display = 'none'; loginView.style.display = 'block'; };

    // Login Logic
    const handleLogin = async () => {
        const empNo = loginEmpNo.value.trim();
        if (!empNo) return alert('사번을 입력하세요.');

        const { data, error } = await sb
            .from('users')
            .select('*')
            .eq('emp_no', empNo)
            .single();

        if (error || !data) {
            return alert('등록되지 않은 사번입니다. 회원가입을 먼저 진행해주세요.');
        }

        // 로그인 이력 기록
        await sb.from('login_logs').insert([{ emp_no: empNo }]);
        
        sessionStorage.setItem('nice_user', JSON.stringify(data));
        showDashboard();
    };

    // Signup Logic
    const handleSignup = async () => {
        const empNo = signupEmpNo.value.trim();
        const name = signupName.value.trim();
        const phone = signupPhone.value.trim();

        if (!empNo || !name) return alert('사번과 이름을 입력하세요.');

        const { error } = await sb
            .from('users')
            .insert([{ emp_no: empNo, name, phone }]);

        if (error) {
            if (error.code === '23505') return alert('이미 등록된 사번입니다.');
            return alert('회원가입 실패: ' + error.message);
        }

        alert('회원가입이 완료되었습니다. 로그인해주세요.');
        showLoginBtn.click();
    };

    function showDashboard() {
        const user = JSON.parse(sessionStorage.getItem('nice_user'));
        if (user) {
            document.getElementById('userGreeting').innerHTML = `<strong>${escapeHtml(user.name)}</strong>님, 환영합니다`;
        }
        authOverlay.style.display = 'none';
        mainDashboard.style.display = 'block';
        initDashboard();
    }

    loginBtn.onclick = handleLogin;
    signupBtn.onclick = handleSignup;
    loginEmpNo.onkeypress = (e) => { if (e.key === 'Enter') handleLogin(); };

    // 기존 대시보드 로직을 initDashboard 함수로 감싸기
    function initDashboard() {
        if (window.dashboardInitialized) return;
        window.dashboardInitialized = true;

        const newsGrid = document.getElementById('newsGrid');
    const loading = document.getElementById('loading');
    const navTabs = document.querySelectorAll('.nav-tab');
    const searchInput = document.getElementById('searchInput');
    const searchBtn = document.getElementById('searchBtn');
    const stockInfo = document.getElementById('stockInfo');
    const todayCount = document.getElementById('todayCount');
    const scrapCount = document.getElementById('scrapCount');
    const exportBtn = document.getElementById('exportBtn');
    const pageTitle = document.getElementById('pageTitle');
    const lastUpdated = document.getElementById('lastUpdated');

    const pageSubTitle = document.getElementById('pageSubTitle');
    const companySearchArea = document.getElementById('companySearchArea');
    const controlsRow = document.getElementById('controlsRow');
    const companyInfoArea = document.getElementById('companyInfoArea');
    const corpCodeInput = document.getElementById('corpCodeInput');
    const corpSearchBtn = document.getElementById('corpSearchBtn');

    let currentNewsData = [];
    let scraps = JSON.parse(localStorage.getItem('nice_scraps') || '[]');

    const updateScrapStats = () => {
        scrapCount.textContent = scraps.length;
    };

    // DART Company Info Rendering
    const renderCompanyInfo = (data) => {
        companyInfoArea.innerHTML = '';
        companyInfoArea.style.display = 'grid';
        
        const fields = [
            { label: '정식명칭', value: data.corp_name },
            { label: '영문명칭', value: data.corp_name_eng },
            { label: '대표자명', value: data.ceo_nm },
            { label: '법인구분', value: data.corp_cls === 'Y' ? '유가증권(KOSPI)' : data.corp_cls === 'K' ? '코스닥(KOSDAQ)' : '기타' },
            { label: '종목코드', value: data.stock_code },
            { label: '사업자번호', value: data.bizr_no },
            { label: '법인번호', value: data.jurir_no },
            { label: '설립일', value: data.est_dt },
            { label: '전화번호', value: data.phn_no },
            { label: '팩스번호', value: data.fax_no },
            { label: '홈페이지', value: data.hm_url, isLink: true },
            { label: '주소', value: data.adres }
        ];

        fields.forEach(field => {
            const group = document.createElement('div');
            group.className = 'info-group';
            group.innerHTML = `
                <span class="info-label">${field.label}</span>
                <span class="info-value">
                    ${field.isLink && field.value ? `<a href="${field.value.startsWith('http') ? field.value : 'http://'+field.value}" target="_blank" class="info-link">${escapeHtml(field.value)}</a>` : escapeHtml(field.value || '-')}
                </span>
            `;
            companyInfoArea.appendChild(group);
        });
    };

    const fetchCompanyInfo = async (corpCode) => {
        companyInfoArea.innerHTML = '';
        loading.style.display = 'flex';
        try {
            const response = await fetch(`/api/company?corp_code=${encodeURIComponent(corpCode)}`);
            const result = await response.json();
            if (result.success) {
                renderCompanyInfo(result.data);
            } else {
                companyInfoArea.style.display = 'block';
                companyInfoArea.innerHTML = `<div class="loading-area" style="color: #e02d2d;"><span>조회 실패: ${escapeHtml(result.message)}</span></div>`;
            }
        } catch (error) {
            console.error('Company fetch error', error);
        } finally {
            loading.style.display = 'none';
        }
    };

    // CSV Export
    const exportToExcel = () => {
        const dataToExport = document.querySelector('.nav-tab[data-type="scrap"].active') ? scraps : currentNewsData;
        if (dataToExport.length === 0) return alert('내려받을 데이터가 없습니다.');
        
        let csvContent = "\uFEFF"; 
        csvContent += '"날짜","출처","제목","링크"\n';
        
        dataToExport.forEach(news => {
            const dateObj = new Date(news.pubDate);
            const dateStr = isNaN(dateObj.getTime()) ? news.pubDate : dateObj.toISOString().split('T')[0];
            const escapeCsv = (str) => '"' + String(str || "").replace(/"/g, '""') + '"';
            const row = [escapeCsv(dateStr), escapeCsv(news.source), escapeCsv(news.title), escapeCsv(news.link)].join(",");
            csvContent += row + "\n";
        });

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        link.setAttribute("href", URL.createObjectURL(blob));
        link.setAttribute("download", `NICE_Intelligence_${new Date().toISOString().split('T')[0]}.csv`);
        link.click();
    };

    // SVG Chart Generator for Stock
    const generateChart = (status) => {
        const color = status === 'up' ? '#e02d2d' : '#2d5ee0';
        const points = status === 'up' 
            ? "0,40 20,35 40,38 60,25 80,28 100,10" 
            : "0,10 20,25 40,20 60,35 80,30 100,45";
        
        return `
            <svg width="100%" height="60" viewBox="0 0 100 50" preserveAspectRatio="none">
                <polyline points="${points}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" />
            </svg>
        `;
    };

    const fetchWeather = async () => {
        try {
            const response = await fetch('/api/weather');
            const result = await response.json();
            if (result.success) {
                const tickerContent = document.getElementById('tickerContent');
                const weatherItems = result.data.map(item => `
                    <div class="ticker-item">
                        <span class="ticker-city">${escapeHtml(item.city)}</span>
                        <span class="ticker-temp">${escapeHtml(item.temp)}°C</span>
                        <span class="ticker-text">${escapeHtml(item.text)}</span>
                    </div>
                `).join('');
                
                // 자연스러운 무한 루프를 위해 내용을 두 번 반복
                tickerContent.innerHTML = weatherItems + weatherItems;
            }
        } catch (e) { console.error('Weather fetch error', e); }
    };

    const fetchStock = async () => {
        try {
            const response = await fetch('/api/stock');
            const result = await response.json();
            if (result.success) {
                const stock = result.data;
                stockInfo.innerHTML = `
                    <div class="stock-chart-container">${generateChart(stock.status)}</div>
                    <div class="stock-info">
                        <span class="stock-price">${escapeHtml(stock.price)}</span>
                        <span class="stock-change ${stock.status}">${escapeHtml(stock.change)}</span>
                    </div>
                `;
            }
        } catch (e) { console.error('Stock error', e); }
    };

    const renderNews = (newsList, isScrapView = false) => {
        newsGrid.innerHTML = '';
        if (newsList.length === 0) {
            newsGrid.innerHTML = '<div class="loading-area"><span>No intelligence briefs found.</span></div>';
            return;
        }

        newsList.forEach((news, i) => {
            const isScrapped = scraps.some(s => s.link === news.link);
            const card = document.createElement('article');
            card.className = 'news-card';
            card.style.animationDelay = `${i * 0.05}s`;
            
            card.innerHTML = `
                <div class="news-meta-top">
                    <span class="badge">${escapeHtml(news.source)}</span>
                    <button class="btn-scrap ${isScrapped ? 'active' : ''}" title="Save brief">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="${isScrapped ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
                    </button>
                </div>
                <a href="${escapeHtml(news.link)}" target="_blank" class="news-title">${escapeHtml(news.title)}</a>
                <p class="news-description">${escapeHtml(news.description)}</p>
                <div class="news-footer">
                    <span>${new Date(news.pubDate).toLocaleDateString('ko-KR')}</span>
                    <span class="text-primary" style="font-weight: 500;">Analysis →</span>
                </div>
            `;

            card.querySelector('.btn-scrap').addEventListener('click', (e) => {
                e.preventDefault();
                const idx = scraps.findIndex(s => s.link === news.link);
                if (idx > -1) scraps.splice(idx, 1);
                else scraps.push(news);
                localStorage.setItem('nice_scraps', JSON.stringify(scraps));
                updateScrapStats();
                renderNews(isScrapView ? scraps : currentNewsData, isScrapView);
            });

            newsGrid.appendChild(card);
        });
        
        if (!isScrapView) todayCount.textContent = newsList.length;
        lastUpdated.textContent = new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    };

    const fetchNews = async (query) => {
        newsGrid.innerHTML = '';
        loading.style.display = 'flex';
        try {
            const response = await fetch(`/api/news?q=${encodeURIComponent(query)}`);
            const result = await response.json();
            if (result.success) {
                currentNewsData = result.data;
                renderNews(currentNewsData);
            }
        } catch (error) {
            newsGrid.innerHTML = '<div class="loading-area"><span>Analysis failed. Check connection.</span></div>';
        } finally {
            loading.style.display = 'none';
        }
    };

    navTabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            navTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            const query = tab.getAttribute('data-query');
            const type = tab.getAttribute('data-type');

            // 초기화
            newsGrid.style.display = 'none';
            companyInfoArea.style.display = 'none';
            companySearchArea.style.display = 'none';
            controlsRow.style.display = 'none';

            if (type === 'scrap') {
                pageTitle.textContent = 'Saved Insights';
                pageSubTitle.textContent = '저장된 주요 뉴스 리스트입니다.';
                newsGrid.style.display = 'grid';
                renderNews(scraps, true);
            } else if (type === 'company') {
                pageTitle.textContent = '기업개황 조회';
                pageSubTitle.textContent = 'DART 공시정보를 통해 기업의 일반 현황을 조회합니다.';
                companySearchArea.style.display = 'flex';
                // 기본값으로 NICE평가정보 고유번호 입력
                if (!corpCodeInput.value || corpCodeInput.value === '00257008' || corpCodeInput.value === '00155029') corpCodeInput.value = '00158325';
            } else {
                pageTitle.textContent = 'Intelligence Briefing';
                pageSubTitle.textContent = 'Daily analysis of credit and data industry news.';
                newsGrid.style.display = 'grid';
                controlsRow.style.display = 'flex';
                fetchNews(query);
            }
        });
    });

    corpSearchBtn.addEventListener('click', () => {
        const code = corpCodeInput.value.trim();
        if (code.length === 8) {
            fetchCompanyInfo(code);
        } else {
            alert('8자리 고유번호를 입력해주세요.');
        }
    });

    corpCodeInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') corpSearchBtn.click();
    });

    searchBtn.addEventListener('click', () => {
        const q = searchInput.value.trim();
        if (q) fetchNews(q);
    });

    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') searchBtn.click();
    });

    exportBtn.addEventListener('click', exportToExcel);
    
    fetchStock();
    fetchWeather();
    fetchNews('NICE평가정보');
    updateScrapStats();
    }
});
