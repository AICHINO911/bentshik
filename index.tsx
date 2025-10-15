import Chart from 'chart.js/auto';
// Fix: Import types required for chart.js module augmentation.
// Fix: Add BarControllerChartOptions and BarControllerDatasetOptions for proper type definition.
import type { CartesianScaleTypeRegistry, BarControllerChartOptions, BarControllerDatasetOptions } from 'chart.js';
// Fix: Import the chartjs-chart-financial library for its side-effects to auto-register the candlestick chart.
import 'chartjs-chart-financial';


// Fix: Manually define types for chartjs-chart-financial to avoid module import errors.
type FinancialDataPoint = { x: number; o: number; h: number; l: number; c: number };
type FinancialParsedData = { x: number; y: number; };

// Fix: Add type definition for 'candlestick' chart to resolve TypeScript errors with chartjs-chart-financial.
// Fix: Corrected the module augmentation for 'candlestick' to match the expected type structure from the library, resolving the "subsequent property declarations" error.
declare module 'chart.js' {
    // Fix: Define CandlestickControllerDatasetOptions to match the type from chartjs-chart-financial library.
    // This interface merges with the one from the library.
    interface CandlestickControllerDatasetOptions extends BarControllerDatasetOptions {}

    interface ChartTypeRegistry {
        candlestick: {
            chartOptions: BarControllerChartOptions;
            datasetOptions: CandlestickControllerDatasetOptions;
            defaultDataPoint: FinancialDataPoint;
            metaExtensions: {};
            parsedDataType: FinancialParsedData;
            scales: keyof CartesianScaleTypeRegistry;
        };
    }
}

// Fix: Add type definition for lucide on the window object to resolve TypeScript error.
declare global {
    interface Window {
        lucide: {
            createIcons: (options?: any) => void;
        };
    }
}

// --- Interfaces and Types ---
interface Coin { id: string; symbol: string; name: string; icon: string; desc: string; }
interface CoinMarketData { id: string; current_price: number; price_change_percentage_24h: number; market_cap: number; total_volume: number; market_cap_rank: number; }
interface Alert { coinId: string; price: number; condition: 'above' | 'below'; triggered: boolean; }
interface Position { coinId: string; amount: number; entryPrice: number; }
interface Trade { type: 'buy' | 'sell'; coinSymbol: string; price: number; amount: number; pnl?: number; }
interface SimState { balance: number; position: Position | null; trades: Trade[]; totalPnL: number; }
type OHLCData = [number, number, number, number, number]; // [time, open, high, low, close]

// --- Constants ---
const COINS: Coin[] = [
    { id: 'bitcoin', symbol: 'BTC', name: 'ביטקוין', icon: 'bitcoin', desc: 'המטבע הקריפטוגרפי הראשון ו"זהב דיגיטלי"' },
    { id: 'ethereum', symbol: 'ETH', name: 'את׳ריום', icon: 'circle', desc: 'רשת חוזים חכמים וכלכלה פתוחה' },
    { id: 'solana', symbol: 'SOL', name: 'סולנה', icon: 'sun', desc: 'שרשרת מהירה בעלת ביצועים גבוהים' },
    { id: 'cardano', symbol: 'ADA', name: 'קרדנו', icon: 'hexagon', desc: 'בלוקצ׳יין מחקרי עם דגש על קיימות' },
    { id: 'ripple', symbol: 'XRP', name: 'XRP', icon: 'waves', desc: 'תשלומים גלובליים מהירים בעלות נמוכה' },
];
const COINGECKO_IDS = COINS.map(c => c.id).join(',');
const USD = new Intl.NumberFormat('he-IL', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const shortUSD = (n: number) => n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : USD.format(n);

// --- Global State ---
let marketData: { [key: string]: CoinMarketData } = {};
let selectedCoinId: string = 'bitcoin';
let priceChart: Chart<'candlestick'> | null = null;
let lastChartSeries: number[] = []; // will store closing prices for TA
let alerts: Alert[] = [];
let simState: SimState = { balance: 10000, position: null, trades: [], totalPnL: 0 };
let aiTone: 'personal' | 'professional' | 'cautious' = 'personal';
let aiFocus: 'balanced' | 'technical' | 'sentiment' = 'balanced';
let openRouterApiKey: string | null = null;


// --- DOM Elements ---
const kpiTotalValue = document.getElementById('kpiTotalValue')!;
const kpiChange = document.getElementById('kpiChange')!;
const kpiVolume = document.getElementById('kpiVolume')!;
const kpiCoinsCount = document.getElementById('kpiCoinsCount')!;
const assetList = document.getElementById('assetList')!;
const lastUpdated = document.getElementById('lastUpdated')!;
const coinBadge = document.getElementById('coinBadge')!;
const coinTitle = document.getElementById('coinTitle')!;
const coinDesc = document.getElementById('coinDesc')!;
const coinSymbolPill = document.getElementById('coinSymbolPill')!;
const coinMoodPill = document.getElementById('coinMoodPill')!;
const currentPrice = document.getElementById('currentPrice')!;
const metricVol = document.getElementById('metricVol')!;
const metricMcap = document.getElementById('metricMcap')!;
const metricRank = document.getElementById('metricRank')!;
const taRsi = document.getElementById('taRsi')!;
const taMacd = document.getElementById('taMacd')!;
const taTrend = document.getElementById('taTrend')!;
const taSupport = document.getElementById('taSupport')!;
const taResistance = document.getElementById('taResistance')!;
const sentLabel = document.getElementById('sentLabel')!;
const recPill = document.getElementById('recPill')!;
const recExplain = document.getElementById('recExplain')!;
const aiInsight = document.getElementById('aiInsight')!;
const aiAnalyzeBtn = document.getElementById('aiAnalyzeBtn') as HTMLButtonElement;
const prevCoin = document.getElementById('prevCoin')!;
const nextCoin = document.getElementById('nextCoin')!;
const toast = document.getElementById('toast')!;
const btcDominance = document.getElementById('btcDominance')!;
const fearGreedIndex = document.getElementById('fearGreedIndex')!;
const marketUpdateTime = document.getElementById('marketUpdateTime')!;
const alertsList = document.getElementById('alertsList')!;
const addAlertBtn = document.getElementById('addAlertBtn')!;
const alertIndicator = document.getElementById('alertIndicator')!;
const simBalance = document.getElementById('simBalance')!;
const positionInfo = document.getElementById('positionInfo')!;
const buyBtn = document.getElementById('buyBtn') as HTMLButtonElement;
const sellBtn = document.getElementById('sellBtn') as HTMLButtonElement;
const tradeHistory = document.getElementById('tradeHistory')!;
const totalTrades = document.getElementById('totalTrades')!;
const winRate = document.getElementById('winRate')!;
const totalPnL = document.getElementById('totalPnL')!;
const aiToneSelect = document.getElementById('aiToneSelect') as HTMLSelectElement;
const aiFocusSelect = document.getElementById('aiFocusSelect') as HTMLSelectElement;
const apiKeyInput = document.getElementById('apiKeyInput') as HTMLInputElement;
const saveApiKeyBtn = document.getElementById('saveApiKeyBtn') as HTMLButtonElement;

// --- Utility Functions ---
const pct = (x: number) => `${x > 0 ? '+' : ''}${(x ?? 0).toFixed(2)}%`;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function setToast(msg: string, duration = 2500) {
    toast.textContent = msg;
    toast.classList.remove('hidden', 'opacity-0');
    setTimeout(() => toast.classList.add('opacity-0'), duration - 300);
    setTimeout(() => toast.classList.add('hidden'), duration);
}
function trendLabelFromSeries(series: number[]): string {
    if (series.length < 2) return '—';
    const change = ((series[series.length - 1] - series[0]) / series[0]) * 100;
    if (Math.abs(change) < 0.5) return 'יציב';
    return change > 0 ? 'עולה' : 'יורד';
}
function computeRSI(series: number[], period = 14): number | null {
    if (series.length < period + 1) return null;
    let gains = 0, losses = 0;
    for (let i = 1; i <= period; i++) {
        const diff = series[i] - series[i - 1];
        if (diff >= 0) gains += diff; else losses -= diff;
    }
    let avgGain = gains / period, avgLoss = losses / period;
    for (let i = period + 1; i < series.length; i++) {
        const diff = series[i] - series[i - 1];
        if (diff >= 0) {
            avgGain = (avgGain * (period - 1) + diff) / period;
            avgLoss = (avgLoss * (period - 1)) / period;
        } else {
            avgGain = (avgGain * (period - 1)) / period;
            avgLoss = (avgLoss * (period - 1) - diff) / period;
        }
    }
    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return clamp(100 - (100 / (1 + rs)), 0, 100);
}
function computeEMA(data: number[], period: number): number[] {
    const k = 2 / (period + 1);
    const emaArray = [data[0]];
    for (let i = 1; i < data.length; i++) {
        emaArray.push(data[i] * k + emaArray[i - 1] * (1 - k));
    }
    return emaArray;
}
function computeMACD(series: number[], fast = 12, slow = 26): string {
    if (series.length < slow) return '—';
    const emaFast = computeEMA(series, fast);
    const emaSlow = computeEMA(series, slow);
    const macdLine = emaFast.map((val, i) => val - emaSlow[i]);
    const signalLine = computeEMA(macdLine, 9);
    const histogram = macdLine[macdLine.length - 1] - signalLine[signalLine.length - 1];
    if (histogram > 0.05 * series[series.length - 1]) return 'שורי';
    if (histogram < -0.05 * series[series.length - 1]) return 'דובי';
    return 'נייטרלי';
}
function heuristicsRecommendation({ rsi, change24h, trend }: { rsi: number | null, change24h: number, trend: string }) {
    let rec = 'המתן', explain = 'תנודתיות בינונית. המתן לאישור כיוון.', classes = ['bg-slate-500/15', 'text-slate-200', 'border-white/10'];
    if (rsi !== null) {
        if (rsi < 30 && change24h > 0 && trend === 'עולה') { rec = 'קנייה קלה'; explain = 'RSI נמוך עם שינוי חיובי ומגמה עולה.'; classes = ['bg-emerald-500/15', 'text-emerald-300', 'border-emerald-400/20']; } 
        else if (rsi > 70 && change24h < 0 && trend === 'יורד') { rec = 'מכירה/הפחתה'; explain = 'RSI גבוה עם חולשה יומית ומגמה יורדת.'; classes = ['bg-rose-500/15', 'text-rose-300', 'border-rose-400/20']; }
    }
    recPill.textContent = rec;
    recPill.className = `text-[11px] px-2 py-1 rounded-md ${classes[0]} ${classes[1]} border ${classes[2]}`;
    recExplain.textContent = explain;
}

// --- Rendering Functions ---
function renderIcons() { if (window.lucide) { window.lucide.createIcons({ attrs: { 'stroke-width': 1.5 } }); } }
function updateKpis() {
    const totalMcap = COINS.reduce((s, c) => s + (marketData[c.id]?.market_cap || 0), 0);
    const totalVol = COINS.reduce((s, c) => s + (marketData[c.id]?.total_volume || 0), 0);
    const avgChange = COINS.length > 0 ? COINS.reduce((s, c) => s + (marketData[c.id]?.price_change_percentage_24h || 0), 0) / COINS.length : 0;
    kpiTotalValue.textContent = totalMcap ? shortUSD(totalMcap) : '—';
    kpiVolume.textContent = totalVol ? shortUSD(totalVol) : '—';
    kpiCoinsCount.textContent = COINS.length.toString();
    kpiChange.textContent = pct(avgChange);
    kpiChange.classList.toggle('text-emerald-400', avgChange >= 0);
    kpiChange.classList.toggle('text-rose-400', avgChange < 0);
}
function renderAssetList() {
    assetList.innerHTML = COINS.map(c => {
        const data = marketData[c.id];
        const isSelected = selectedCoinId === c.id;
        return `<button aria-label="בחר ${c.name}" class="w-full flex items-center justify-between rounded-2xl border p-3 transition ${isSelected ? 'border-indigo-400/30 bg-indigo-500/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}" data-coin-id="${c.id}">
            <div class="flex items-center gap-3"><div class="p-2 rounded-xl bg-gradient-to-br from-slate-700/60 to-slate-800/40 border border-white/10"><i data-lucide="${c.icon}" class="w-5 h-5"></i></div><div class="text-right"><div class="text-sm font-medium leading-5">${c.symbol} — ${c.name}</div></div></div>
            <div class="text-left"><div class="text-sm font-semibold">${data ? USD.format(data.current_price) : '—'}</div><div class="text-[11px] ${data?.price_change_percentage_24h >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${data ? pct(data.price_change_percentage_24h) : '—'}</div></div>
        </button>`;
    }).join('');
    assetList.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => {
        selectedCoinId = btn.dataset.coinId!;
        updateDetails();
        renderAssetList();
    }));
    renderIcons();
}
function setSentimentLabel(change24h: number): string {
    let label = 'נייטרלי', colorClasses = ['bg-slate-500/15', 'text-slate-200'];
    if (change24h >= 2) { label = 'חיובי מאוד'; colorClasses = ['bg-emerald-500/15', 'text-emerald-300']; } 
    else if (change24h >= 0.5) { label = 'חיובי'; colorClasses = ['bg-emerald-500/15', 'text-emerald-300']; } 
    else if (change24h <= -2) { label = 'שלילי מאוד'; colorClasses = ['bg-rose-500/15', 'text-rose-300']; } 
    else if (change24h <= -0.5) { label = 'שלילי'; colorClasses = ['bg-rose-500/15', 'text-rose-300']; }
    coinMoodPill.textContent = label; coinMoodPill.className = `px-2 py-1 rounded-md ${colorClasses[0]} ${colorClasses[1]} text-xs font-medium`; sentLabel.textContent = label;
    return label;
}
async function updateDetails() {
    const coin = COINS.find(c => c.id === selectedCoinId)!;
    const data = marketData[coin.id];
    coinTitle.textContent = coin.name; coinDesc.textContent = coin.desc; coinSymbolPill.textContent = coin.symbol; coinBadge.innerHTML = `<i data-lucide="${coin.icon}" class="w-8 h-8 text-white"></i>`;
    if (data) {
        currentPrice.textContent = USD.format(data.current_price); metricVol.textContent = shortUSD(data.total_volume); metricMcap.textContent = shortUSD(data.market_cap); metricRank.textContent = `#${data.market_cap_rank}`;
        setSentimentLabel(data.price_change_percentage_24h);
    }
    const ohlcData = await getOHLCData(coin.id);
    lastChartSeries = ohlcData.map(d => d[4]); // Use closing prices for TA
    renderPriceChart(ohlcData, coin.name);

    const rsi = computeRSI(lastChartSeries);
    const trend = trendLabelFromSeries(lastChartSeries);
    const macd = computeMACD(lastChartSeries);
    const support = lastChartSeries.length > 0 ? Math.min(...lastChartSeries) : 0;
    const resistance = lastChartSeries.length > 0 ? Math.max(...lastChartSeries) : 0;
    taRsi.querySelector('span')!.textContent = rsi !== null ? rsi.toFixed(1) : '—'; taMacd.querySelector('span')!.textContent = macd; taTrend.querySelector('span')!.textContent = trend; taSupport.querySelector('span')!.textContent = USD.format(support); taResistance.querySelector('span')!.textContent = USD.format(resistance);
    if (data) { heuristicsRecommendation({ rsi, change24h: data.price_change_percentage_24h, trend }); }
    if (!openRouterApiKey) {
        aiInsight.innerHTML = 'הזן מפתח OpenRouter صالح כדי להפעיל את ה-AI...';
    }
    renderIcons();
}
function renderPriceChart(ohlcData: OHLCData[], coinName: string) {
    const canvas = document.getElementById('priceChart') as HTMLCanvasElement; if (!canvas) return;
    
    const dataPoints = ohlcData.map(d => ({ x: d[0], o: d[1], h: d[2], l: d[3], c: d[4] }));

    const chartConfigData = {
        datasets: [{
            label: `מחיר ${coinName}`,
            data: dataPoints,
        }]
    };

    if (priceChart) {
        priceChart.data = chartConfigData;
        priceChart.update();
    } else {
        priceChart = new Chart(canvas, {
            type: 'candlestick',
            data: chartConfigData,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: (context: any) => {
                                const raw = context.raw;
                                return [
                                    `תאריך: ${new Date(raw.x).toLocaleDateString('he-IL')}`,
                                    `פתיחה: ${USD.format(raw.o)}`,
                                    `גבוה: ${USD.format(raw.h)}`,
                                    `נמוך: ${USD.format(raw.l)}`,
                                    `סגירה: ${USD.format(raw.c)}`
                                ];
                            }
                        }
                    }
                },
                scales: {
                    x: { ticks: { color: '#9CA3AF', maxRotation: 0, autoSkip: true, maxTicksLimit: 7 } },
                    y: { ticks: { color: '#9CA3AF', callback: (v) => shortUSD(Number(v)) }, grid: { color: 'rgba(255, 255, 255, 0.1)' } }
                }
            }
        });
    }
}
function updateMarketOverview() {
    const totalMcap = COINS.reduce((s, c) => s + (marketData[c.id]?.market_cap || 0), 0);
    const btcMcap = marketData['bitcoin']?.market_cap || 0;
    btcDominance.textContent = totalMcap > 0 ? `${((btcMcap / totalMcap) * 100).toFixed(1)}%` : '—';
    const avgChange = COINS.length > 0 ? COINS.reduce((s, c) => s + (marketData[c.id]?.price_change_percentage_24h || 0), 0) / COINS.length : 0;
    let fearGreed = 'ניטרלי';
    if (avgChange > 2) fearGreed = 'תאווה'; else if (avgChange < -2) fearGreed = 'פחד';
    fearGreedIndex.textContent = fearGreed;
}

// --- Trading Simulator ---
function updateSimulator() {
    simBalance.textContent = USD.format(simState.balance);
    totalPnL.textContent = USD.format(simState.totalPnL);
    totalPnL.className = `text-sm font-medium ${simState.totalPnL >= 0 ? 'text-emerald-300' : 'text-rose-300'}`;
    if (simState.position) {
        const coin = COINS.find(c => c.id === simState.position!.coinId)!;
        const currentVal = marketData[coin.id].current_price * simState.position.amount;
        const pnl = currentVal - (simState.position.entryPrice * simState.position.amount);
        positionInfo.innerHTML = `<p class="font-medium mb-1">${simState.position.amount.toFixed(4)} ${coin.symbol}</p><p class="${pnl >= 0 ? 'text-emerald-300' : 'text-rose-300'}">רווח/הפסד: ${USD.format(pnl)}</p>`;
        buyBtn.disabled = true; sellBtn.disabled = false;
    } else {
        positionInfo.innerHTML = '<p>אין פוזיציה פתוחה</p>';
        buyBtn.disabled = false; sellBtn.disabled = true;
    }
    const closedTrades = simState.trades.filter(t => t.type === 'sell');
    totalTrades.textContent = closedTrades.length.toString();
    const wins = closedTrades.filter(t => t.pnl! > 0).length;
    winRate.textContent = closedTrades.length > 0 ? `${((wins / closedTrades.length) * 100).toFixed(0)}%` : '0%';
    tradeHistory.innerHTML = simState.trades.length > 0 ? simState.trades.slice(-5).reverse().map(t => `<div class="flex justify-between"><span>${t.type === 'buy' ? '🟢' : '🔴'} ${t.coinSymbol} @ ${USD.format(t.price)}</span><span class="${t.pnl ? (t.pnl >= 0 ? 'text-emerald-300' : 'text-rose-300') : ''}">${t.pnl ? USD.format(t.pnl) : ''}</span></div>`).join('') : '<p class="text-slate-500">אין עסקאות עדיין</p>';
}
function handleBuy() {
    if (simState.position || simState.balance <= 0) return;
    const coin = COINS.find(c => c.id === selectedCoinId)!;
    const price = marketData[coin.id].current_price;
    const amount = simState.balance / price;
    simState.position = { coinId: coin.id, amount, entryPrice: price };
    simState.trades.push({ type: 'buy', coinSymbol: coin.symbol, price, amount });
    simState.balance = 0;
    updateSimulator(); setToast(`נקנו ${amount.toFixed(4)} ${coin.symbol}`);
}
function handleSell() {
    if (!simState.position) return;
    const coin = COINS.find(c => c.id === simState.position!.coinId)!;
    const price = marketData[coin.id].current_price;
    const proceeds = price * simState.position.amount;
    const pnl = proceeds - (simState.position.entryPrice * simState.position.amount);
    simState.balance = proceeds;
    simState.totalPnL += pnl;
    simState.trades.push({ type: 'sell', coinSymbol: coin.symbol, price, amount: simState.position.amount, pnl });
    simState.position = null;
    updateSimulator(); setToast(`נמכר ${coin.symbol} ברווח/הפסד של ${USD.format(pnl)}`);
}

// --- Price Alerts ---
function checkAlerts() {
    let newTrigger = false;
    alerts.forEach(alert => {
        const price = marketData[alert.coinId]?.current_price;
        if (price && !alert.triggered && ((alert.condition === 'above' && price >= alert.price) || (alert.condition === 'below' && price <= alert.price))) {
            alert.triggered = true; newTrigger = true;
            setToast(`🔔 התראה: ${COINS.find(c=>c.id === alert.coinId)!.name} הגיע ל-${USD.format(price)}`, 5000);
        }
    });
    if (newTrigger) renderAlertsList();
    alertIndicator.classList.toggle('hidden', alerts.every(a => a.triggered));
}
function addAlert() {
    const price = marketData[selectedCoinId].current_price;
    const targetPrice = parseFloat(prompt(`הזן מחיר יעד עבור ${COINS.find(c=>c.id===selectedCoinId)!.name} (נוכחי: ${USD.format(price)})`, (price * 1.05).toFixed(2)) || '0');
    if (targetPrice > 0) {
        alerts.push({ coinId: selectedCoinId, price: targetPrice, condition: targetPrice > price ? 'above' : 'below', triggered: false });
        renderAlertsList();
    }
}
function removeAlert(index: number) { alerts.splice(index, 1); renderAlertsList(); }
function renderAlertsList() {
    alertsList.innerHTML = alerts.length > 0 ? alerts.map((a, i) => `<div class="flex items-center justify-between text-xs p-2 rounded-lg bg-white/5"><span>${a.triggered ? '✅' : '⏳'} ${COINS.find(c=>c.id===a.coinId)!.symbol} ${a.condition === 'above' ? '↑' : '↓'} ${USD.format(a.price)}</span><button data-alert-index="${i}" class="text-rose-400 hover:text-rose-300 px-1">×</button></div>`).join('') : '<p class="text-xs text-slate-400">אין התראות פעילות</p>';
    alertsList.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => removeAlert(parseInt(btn.dataset.alertIndex!))));
    alertIndicator.classList.toggle('hidden', alerts.every(a => a.triggered));
}

// --- Data Fetching ---
async function fetchMarketData(): Promise<CoinMarketData[]> {
    const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${COINGECKO_IDS}&order=market_cap_desc`;
    try { const r = await fetch(url); if (!r.ok) throw new Error('Network response was not ok'); return await r.json(); } 
    catch (e) { console.error("Failed to fetch market data:", e); return []; }
}
async function getOHLCData(coinId: string): Promise<OHLCData[]> {
    const url = `https://api.coingecko.com/api/v3/coins/${coinId}/ohlc?vs_currency=usd&days=30`;
    try { 
        const r = await fetch(url); 
        if (!r.ok) throw new Error('Failed to fetch OHLC data'); 
        return await r.json() || [];
    } catch (e) { 
        console.error(`Failed to fetch OHLC data for ${coinId}:`, e); 
        return []; 
    }
}

// --- AI & API Key Management ---
function setAIElementsDisabled(disabled: boolean) {
    aiAnalyzeBtn.disabled = disabled;
    aiToneSelect.disabled = disabled;
    aiFocusSelect.disabled = disabled;
    if (disabled) {
        aiInsight.innerHTML = 'הזן מפתח OpenRouter صالح כדי להפעיל את ה-AI...';
    }
}

async function validateApiKey(key: string): Promise<boolean> {
    if (!key.startsWith('sk-or-')) return false;
    try {
        const response = await fetch("https://openrouter.ai/api/v1/auth/key", {
            method: "GET",
            headers: { "Authorization": `Bearer ${key}` },
        });
        return response.ok;
    } catch (error) {
        console.error("API key validation failed:", error);
        return false;
    }
}

async function handleSaveApiKey() {
    const key = apiKeyInput.value.trim();
    if (!key) {
        setToast('נא להזין מפתח API', 3000);
        return;
    }
    const isValid = await validateApiKey(key);
    if (isValid) {
        openRouterApiKey = key;
        localStorage.setItem('openRouterApiKey', key);
        setAIElementsDisabled(false);
        setToast('מפתח API נשמר ואומת בהצלחה!', 3000);
    } else {
        openRouterApiKey = null;
        localStorage.removeItem('openRouterApiKey');
        setAIElementsDisabled(true);
        setToast('מפתח API אינו חוקי. אנא בדוק שוב.', 4000);
    }
}

function loadApiKey() {
    const savedKey = localStorage.getItem('openRouterApiKey');
    if (savedKey) {
        apiKeyInput.value = savedKey;
        validateApiKey(savedKey).then(isValid => {
            if (isValid) {
                openRouterApiKey = savedKey;
                setAIElementsDisabled(false);
                setToast('מפתח API נטען בהצלחה', 2000);
            } else {
                setAIElementsDisabled(true);
                setToast('מפתח ה-API השמור שלך אינו חוקי עוד', 3000);
                localStorage.removeItem('openRouterApiKey');
            }
        });
    } else {
        setAIElementsDisabled(true);
    }
}

async function getAIAnalysis() {
    if (!openRouterApiKey) {
        setToast('נא להגדיר מפתח OpenRouter API תחילה', 3000);
        return;
    }
    aiAnalyzeBtn.disabled = true; aiInsight.innerHTML = 'האנליסט החכם שלנו חושב... 🤔';
    const coin = COINS.find(c => c.id === selectedCoinId)!;
    const data = marketData[coin.id];
    const rsi = computeRSI(lastChartSeries); const trend = trendLabelFromSeries(lastChartSeries); const macd = computeMACD(lastChartSeries);
    const support = lastChartSeries.length > 0 ? Math.min(...lastChartSeries) : 0; const resistance = lastChartSeries.length > 0 ? Math.max(...lastChartSeries) : 0;

    let toneInstruction = '';
    switch(aiTone) {
        case 'professional': toneInstruction = `סגנונך חייב להיות מקצועי, אנליטי ומבוסס נתונים. הימנע מהומור והערות אישיות.`; break;
        case 'cautious': toneInstruction = `סגנונך חייב להיות זהיר ומודע לסיכונים. הדגש חסרונות פוטנציאליים ואי-ודאות. הימנע משפה אופטימית מדי.`; break;
        default: toneInstruction = `סגנונך חייב להיות מצחיק, אישי, ומעודד, כאילו אתה מדבר לחברך "תותה". השתמש בדימויים מעולם הקריקטורות.`; break;
    }

    let focusInstruction = '';
    switch(aiFocus) {
        case 'technical': focusInstruction = `מקד את הניתוח שלך בעיקר במדדים הטכניים שסופקו (RSI, MACD, תמיכה, התנגדות). תן פחות משקל לסנטימנט הכללי בשוק.`; break;
        case 'sentiment': focusInstruction = `מקד את הניתוח שלך בסנטימנט השוק, בשינוי היומי ובמגמה הכללית. המספרים הטכניים הספציפיים הם הקשר משני.`; break;
        default: focusInstruction = `ספק ניתוח מאוזן, תוך התחשבות הן במדדים הטכניים והן בסנטימנט השוק הכולל.`; break;
    }

    const prompt = `אתה "האנליסט החכם", בינה מלאכותית אישית של בן הקריקטוריסט. ${toneInstruction} אסור לך לתת ייעוץ פיננסי ישיר. תמיד תזכיר שזה למטרות בידור ודמו.
        ${focusInstruction}
        הנה נתונים על ${coin.name} (${coin.symbol}):
        - מחיר: ${USD.format(data.current_price)}, שינוי 24ש: ${pct(data.price_change_percentage_24h)}
        - מגמת 30 יום: ${trend}
        - מדד RSI: ${rsi ? rsi.toFixed(1) : 'לא זמין'}, MACD: ${macd}
        - תמיכה: ${USD.format(support)}, התנגדות: ${USD.format(resistance)}
        המשימה שלך: כתוב ניתוח קצר (2-3 משפטים) על המצב הנוכחי. סיים בשורה תחתונה המותאמת לסגנון שבחרת. התשובה חייבת להיות בעברית, בפורמט HTML פשוט (השתמש ב-<p> ו-<strong>).`;

    try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${openRouterApiKey}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                "model": "google/gemini-2.5-flash",
                "messages": [
                    { "role": "user", "content": prompt }
                ]
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            if (response.status === 401) {
                setToast('מפתח ה-API אינו חוקי. נא להזין מחדש.', 4000);
                openRouterApiKey = null;
                localStorage.removeItem('openRouterApiKey');
                setAIElementsDisabled(true);
            }
            throw new Error(errorData.error.message || "OpenRouter API error");
        }

        const data = await response.json();
        const aiResponseText = data.choices[0].message.content;
        
        aiInsight.innerHTML = aiResponseText;
    } catch (e) {
        console.error(e); aiInsight.textContent = 'אוי, נראה שהאנליסט לקח הפסקת קפה. נסה שוב בעוד רגע.';
    } finally {
        if (openRouterApiKey) {
           aiAnalyzeBtn.disabled = false;
        }
    }
}


// --- Initialization ---
async function initializeApp() {
    renderIcons();
    loadApiKey();
    const marketDataList = await fetchMarketData();
    marketData = marketDataList.reduce((acc, d) => { acc[d.id] = d; return acc; }, {} as { [key: string]: CoinMarketData });
    const now = new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
    lastUpdated.textContent = now; marketUpdateTime.textContent = now;
    updateKpis(); renderAssetList(); await updateDetails(); updateMarketOverview(); updateSimulator();
    
    // Event Listeners
    aiAnalyzeBtn.addEventListener('click', getAIAnalysis);
    saveApiKeyBtn.addEventListener('click', handleSaveApiKey);
    addAlertBtn.addEventListener('click', addAlert);
    buyBtn.addEventListener('click', handleBuy);
    sellBtn.addEventListener('click', handleSell);
    aiToneSelect.addEventListener('change', () => {
        aiTone = aiToneSelect.value as typeof aiTone;
        localStorage.setItem('aiTone', aiTone);
        setToast(`סגנון AI עודכן ל: ${aiToneSelect.options[aiToneSelect.selectedIndex].text}`);
    });
    aiFocusSelect.addEventListener('change', () => {
        aiFocus = aiFocusSelect.value as typeof aiFocus;
        localStorage.setItem('aiFocus', aiFocus);
        setToast(`מיקוד AI עודכן ל: ${aiFocusSelect.options[aiFocusSelect.selectedIndex].text}`);
    });
    const navigateCoin = (dir: number) => {
        const i = COINS.findIndex(c => c.id === selectedCoinId);
        selectedCoinId = COINS[(i + dir + COINS.length) % COINS.length].id;
        updateDetails(); renderAssetList();
    };
    prevCoin.addEventListener('click', () => navigateCoin(-1));
    nextCoin.addEventListener('click', () => navigateCoin(1));

    // Load saved preferences
    const savedTone = localStorage.getItem('aiTone') as typeof aiTone;
    if (savedTone) {
        aiTone = savedTone;
        aiToneSelect.value = savedTone;
    }
    const savedFocus = localStorage.getItem('aiFocus') as typeof aiFocus;
    if (savedFocus) {
        aiFocus = savedFocus;
        aiFocusSelect.value = savedFocus;
    }
    
    // Auto-refresh data
    setInterval(async () => {
        const marketDataList = await fetchMarketData();
        marketData = marketDataList.reduce((acc, d) => { acc[d.id] = d; return acc; }, {} as { [key: string]: CoinMarketData });
        const now = new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
        lastUpdated.textContent = now; marketUpdateTime.textContent = now;
        updateKpis();
        renderAssetList();
        updateMarketOverview();
        updateSimulator();
        checkAlerts();
        // soft update details without fetching ohlc again
        const coin = COINS.find(c => c.id === selectedCoinId)!;
        const data = marketData[coin.id];
        if (data) {
            currentPrice.textContent = USD.format(data.current_price);
            setSentimentLabel(data.price_change_percentage_24h);
        }

    }, 60000); // 1 minute
}

initializeApp();