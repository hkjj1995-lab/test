require('dotenv').config();
const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

// 가정한 내용: 세계 주요 도시의 날씨 정보를 AccuWeather API를 통해 가져옵니다. 
// 보안을 위해 API 키는 환경변수(.env)에서 관리합니다.
app.get('/api/weather', async (req, res) => {
    try {
        const apiKey = process.env.ACCUWEATHER_API_KEY;
        const response = await axios.get(`http://dataservice.accuweather.com/currentconditions/v1/topcities/50`, {
            params: { apikey: apiKey, language: 'ko-kr' }
        });
        
        // 필요한 데이터만 추출 (도시명, 온도, 날씨 상태)
        const weatherData = response.data.map(city => ({
            city: city.EnglishName,
            temp: city.Temperature.Metric.Value,
            text: city.WeatherText
        }));
        
        res.json({ success: true, data: weatherData });
    } catch (error) {
        console.error('Weather API Error:', error.message);
        // API 오류 시 폴백 데이터 (주요 거점 도시)
        const fallback = [
            { city: 'Seoul', temp: 22.5, text: '맑음' },
            { city: 'New York', temp: 18.2, text: '흐림' },
            { city: 'London', temp: 15.4, text: '비' },
            { city: 'Tokyo', temp: 24.1, text: '구름조금' },
            { city: 'Paris', temp: 19.8, text: '쾌청' }
        ];
        res.json({ success: true, data: fallback, isFallback: true });
    }
});

// 가정한 내용: DART 오픈 API를 통해 기업의 일반 개황 정보를 조회합니다.
app.get('/api/company', async (req, res) => {
    try {
        const { corp_code } = req.query;
        if (!corp_code) return res.status(400).json({ success: false, message: '고유번호가 필요합니다.' });

        const apiKey = process.env.DART_API_KEY;
        const response = await axios.get(`https://opendart.fss.or.kr/api/company.json`, {
            params: { crtfc_key: apiKey, corp_code }
        });
        
        if (response.data.status !== '000') {
            return res.json({ success: false, message: response.data.message });
        }
        
        res.json({ success: true, data: response.data });
    } catch (error) {
        console.error('DART API Error:', error.message);
        res.status(500).json({ success: false, message: '기업정보 조회 중 오류가 발생했습니다.' });
    }
});
// 가정한 내용: NICE평가정보와 그 주요 사업(개인신용평가, 기업정보, 빅데이터 등)에 대한 뉴스를 구글 뉴스 RSS를 통해 스크래핑합니다. (안정적인 최신 데이터 확보 목적)
// 확인 필요: RSS 응답 형식 변경이나 Google의 접근 제한 정책에 따라 추후 프록시 설정이 필요할 수 있습니다.
// 가정한 내용: 주가 정보는 실시간 연동 대신 시뮬레이션 데이터를 제공합니다.
app.get('/api/stock', (req, res) => {
    res.json({
        success: true,
        data: {
            company: "NICE평가정보",
            code: "030190",
            price: "11,250",
            change: "+1.35%",
            changeValue: "150",
            status: "up"
        }
    });
});

app.get('/api/news', async (req, res) => {
    try {
        const query = req.query.q || 'NICE평가정보';
        const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=ko&gl=KR&ceid=KR:ko`;
        
        const response = await axios.get(rssUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        });
        const $ = cheerio.load(response.data, { xmlMode: true });
        
        const newsItems = [];
        $('item').each((i, el) => {
            if (i >= 30) return false;
            
            const title = $(el).find('title').text();
            const link = $(el).find('link').text();
            const pubDate = $(el).find('pubDate').text();
            const source = $(el).find('source').text();
            // RSS의 description에서 HTML 태그 제거하여 요약글 추출
            const description = $(el).find('description').text().replace(/<[^>]*>?/gm, '');
            
            newsItems.push({
                title,
                link,
                pubDate,
                source,
                description: description.substring(0, 100) + '...'
            });
        });
        
        res.json({ success: true, data: newsItems });
    } catch (error) {
        console.error('뉴스 스크래핑 오류:', error.message);
        res.status(500).json({ success: false, message: '뉴스를 불러오는 중 오류가 발생했습니다.' });
    }
});

// SPA 라우팅 폴백 처리
app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`서버가 http://localhost:${PORT} 에서 실행 중입니다.`);
});
