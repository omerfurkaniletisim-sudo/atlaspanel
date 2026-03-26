// API Base URL
const API_URL = '/api';

// Global değişkenler
let products = [];
let dansites = [];

// Auth header'ı döndür (Vercel için)
function getAuthHeaders() {
    const token = localStorage.getItem('auth_token');
    return token ? { 'Authorization': 'Bearer ' + token } : {};
}

// Sayfa yüklendiğinde
window.onload = function() {
    checkAuth();
    loadDansites();
    setupExcelInputListener();
};

// ==================== AUTH FONKSİYONLARI ====================

// Oturum kontrolü
async function checkAuth() {
    const token = localStorage.getItem('auth_token');
    const username = localStorage.getItem('username');
    
    if (!token) {
        window.location.href = '/login.html';
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/auth/check`, {
            headers: getAuthHeaders()
        });
        const data = await response.json();
        
        if (!data.authenticated) {
            // Token geçersiz, temizle ve login'e yönlendir
            localStorage.removeItem('auth_token');
            localStorage.removeItem('username');
            window.location.href = '/login.html';
            return;
        }
        
        // Kullanıcı adını göster
        if (username) {
            document.getElementById('currentUsername').textContent = 
                username.charAt(0).toUpperCase() + username.slice(1);
        }
    } catch (error) {
        console.error('Auth check error:', error);
        localStorage.removeItem('auth_token');
        localStorage.removeItem('username');
        window.location.href = '/login.html';
    }
}

// Çıkış yap
async function logout() {
    if (!confirm('Çıkış yapmak istediğinizden emin misiniz?')) {
        return;
    }
    
    try {
        await fetch(`${API_URL}/auth/logout`, { 
            method: 'POST',
            headers: getAuthHeaders()
        });
    } catch (error) {
        console.error('Logout error:', error);
    }
    
    // LocalStorage temizle
    localStorage.removeItem('auth_token');
    localStorage.removeItem('username');
    window.location.href = '/login.html';
}

// ==================== API ÇAĞRILARI ====================

// Dansiteleri yükle
async function loadDansites() {
    try {
        const response = await fetch(`${API_URL}/dansites`, {
            headers: getAuthHeaders()
        });
        dansites = await response.json();
        updateDansiteUI();
    } catch (error) {
        console.error('Dansite yükleme hatası:', error);
    }
}

// Dansite ekle
async function addDansiteAPI(value) {
    try {
        const response = await fetch(`${API_URL}/dansites`, {
            method: 'POST',
            headers: {
                ...getAuthHeaders(),
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ value })
        });
        return await response.json();
    } catch (error) {
        throw error;
    }
}

// Dansite sil
async function deleteDansiteAPI(value) {
    try {
        const response = await fetch(`${API_URL}/dansites/${value}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        return await response.json();
    } catch (error) {
        throw error;
    }
}

// Günlük hesaplamaları getir
async function getDailyCalculations(date) {
    try {
        const response = await fetch(`${API_URL}/calculations/daily/${date}`, {
            headers: getAuthHeaders()
        });
        return await response.json();
    } catch (error) {
        console.error('Rapor alma hatası:', error);
        return [];
    }
}

// Geçmişi temizle
async function clearHistoryAPI() {
    try {
        const response = await fetch(`${API_URL}/calculations`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        return await response.json();
    } catch (error) {
        throw error;
    }
}

// ==================== UI Fonksiyonları ====================

// Dansite UI güncelle
function updateDansiteUI() {
    const select = document.getElementById('dansiteSelect');
    const list = document.getElementById('dansiteList');
    
    select.innerHTML = '<option value="">Dansite Seçin...</option>';
    dansites.sort((a, b) => a.value - b.value).forEach(d => {
        select.innerHTML += `<option value="${d.value}">${d.value} DNS</option>`;
    });

    list.innerHTML = '';
    dansites.forEach(d => {
        list.innerHTML += `
            <span class="dansite-tag">
                ${d.value} DNS
                <button onclick="removeDansite(${d.value})">×</button>
            </span>
        `;
    });
}

// Modal aç/kapa
function showAddDansiteModal() {
    document.getElementById('addDansiteModal').style.display = 'flex';
}

function showAddProductModal() {
    document.getElementById('addProductModal').style.display = 'flex';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

// Dansite ekle
async function addDansite() {
    const value = parseInt(document.getElementById('newDansiteValue').value);
    if (!value || isNaN(value)) {
        alert('Lütfen geçerli bir dansite değeri girin!');
        return;
    }
    
    try {
        await addDansiteAPI(value);
        await loadDansites();
        document.getElementById('newDansiteValue').value = '';
        closeModal('addDansiteModal');
    } catch (error) {
        alert('Bu dansite zaten mevcut veya hatalı değer!');
    }
}

// Dansite sil
async function removeDansite(value) {
    if (confirm(`${value} DNS silinsin mi?`)) {
        await deleteDansiteAPI(value);
        await loadDansites();
    }
}

// ==================== EXCEL İŞLEME ====================

// Gerçek zamanlı önizleme için event listener
function setupExcelInputListener() {
    const excelInput = document.getElementById('excelInput');
    if (excelInput) {
        excelInput.addEventListener('input', debounce(previewExcelData, 300));
    }
}

// Debounce fonksiyonu - çok sık işlem yapmayı önler
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Akıllı metin temizleme - DNS, SÜNGER gibi kelimeleri temizler
function cleanProductDimension(text) {
    if (!text) return null;
    
    // 1. Tüm gereksiz kelimeleri temizle
    let cleaned = text
        .replace(/\d+\s*DNS/gi, '')                     // "22 DNS", "20DNS" gibi
        .replace(/S[ÜU]NGER[İI]?/gi, '')                // "SÜNGER", "SUNGERİ", "SUNGER"
        .replace(/YATAK/gi, '')                         // "YATAK"
        .replace(/YUMUSAK|YUMU[ŞS]AK/gi, '')           // "YUMUŞAK", "YUMUSAK"
        .replace(/FOAM/gi, '')                          // "FOAM"
        .replace(/MAT/gi, '')                           // "MAT"
        .trim();
    
    // 2. * karakterlerini x'e çevir
    cleaned = cleaned.replace(/\*/g, 'x');
    
    // 3. X'leri küçük x'e çevir
    cleaned = cleaned.replace(/X/g, 'x');
    
    // 4. Ölçüleri bul (regex ile) - virgül veya nokta destekli
    // Örnek formatlar: 70x100x10, 70 x 100 x 10, 70.5x100.5x10
    const pattern = /(\d+(?:[.,]\d+)?)\s*[xX*]\s*(\d+(?:[.,]\d+)?)\s*[xX*]\s*(\d+(?:[.,]\d+)?)/;
    const match = cleaned.match(pattern);
    
    if (match) {
        const en = match[1].replace(',', '.');
        const boy = match[2].replace(',', '.');
        const kalinlik = match[3].replace(',', '.');
        return `${en}x${boy}x${kalinlik}`;
    }
    
    return null; // Geçersiz format
}

// Akıllı Excel verisi parse fonksiyonu
function parseExcelData(text) {
    const result = [];
    
    // Önce satırlara böl
    const lines = text.split('\n').filter(line => line.trim());
    
    lines.forEach(line => {
        line = line.trim();
        if (!line) return;
        
        // Yöntem 1: TAB ile ayrılmış (standart Excel kopyalama)
        if (line.includes('\t')) {
            const parts = line.split('\t');
            for (let i = 0; i < parts.length - 1; i++) {
                const rawOlcu = parts[i].trim();
                const adet = parseInt(parts[i + 1].trim());
                if (rawOlcu && !isNaN(adet)) {
                    result.push({ rawOlcu, adet });
                }
            }
            return;
        }
        
        // Yöntem 2: Çoklu boşluk ile ayrılmış
        const multiSpaceParts = line.split(/\s{2,}/);
        if (multiSpaceParts.length >= 2) {
            const rawOlcu = multiSpaceParts[0].trim();
            const adet = parseInt(multiSpaceParts[multiSpaceParts.length - 1].trim());
            if (rawOlcu && !isNaN(adet)) {
                result.push({ rawOlcu, adet });
            }
            return;
        }
        
        // Yöntem 3: Tüm kelimeler ayrı - ölçü ve adet bul
        // Önce tüm sayıları bul
        const numbers = line.match(/\d+/g);
        if (numbers && numbers.length >= 4) {
            // En az 4 sayı var: 3 tanesi ölçü, 1 tanesi adet
            // Son sayı genellikle adettir
            const adet = parseInt(numbers[numbers.length - 1]);
            
            // Ölçü desenini bul (örn: 70x100x10 veya 70 100 10)
            const dimensionPattern = /(\d+(?:[.,]\d+)?)\s*[xX*]\s*(\d+(?:[.,]\d+)?)\s*[xX*]\s*(\d+(?:[.,]\d+)?)/;
            const match = line.match(dimensionPattern);
            
            if (match) {
                result.push({ rawOlcu: match[0], adet });
                return;
            }
            
            // Desen bulunamadıysa, son 3 sayıyı ölçü olarak al
            if (numbers.length >= 4) {
                const olcu = `${numbers[numbers.length - 4]}x${numbers[numbers.length - 3]}x${numbers[numbers.length - 2]}`;
                result.push({ rawOlcu: olcu, adet });
            }
        }
    });
    
    return result;
}

// Excel verisini önizle
function previewExcelData() {
    const text = document.getElementById('excelInput').value.trim();
    const previewDiv = document.getElementById('excelPreview');
    const previewBody = document.getElementById('previewTableBody');
    
    if (!text) {
        previewDiv.style.display = 'none';
        return;
    }
    
    // Satırları akıllı şekilde parse et
    const parsedLines = parseExcelData(text);
    if (parsedLines.length === 0) {
        previewDiv.style.display = 'none';
        return;
    }
    
    previewDiv.style.display = 'block';
    previewBody.innerHTML = '';
    
    let validCount = 0;
    let invalidCount = 0;
    
    parsedLines.forEach((item, index) => {
        const cleanedOlcu = cleanProductDimension(item.rawOlcu);
        const isValid = cleanedOlcu && !isNaN(item.adet) && item.adet > 0;
        
        if (isValid) validCount++;
        else invalidCount++;
        
        const statusText = isValid ? '✓ Geçerli' : '✗ Hatalı';
        const statusClass = isValid ? 'preview-status-valid' : 'preview-status-invalid';
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${index + 1}</strong></td>
            <td><span class="preview-raw-data">${item.rawOlcu}</span></td>
            <td><span class="preview-cleaned">${cleanedOlcu || '-'}</span></td>
            <td>${!isNaN(item.adet) ? item.adet : '-'}</td>
            <td><span class="${statusClass}">${statusText}</span></td>
        `;
        previewBody.appendChild(tr);
    });
    
    // Özet bilgi
    if (validCount > 0 || invalidCount > 0) {
        const summaryRow = document.createElement('tr');
        summaryRow.style.background = '#f0f9ff';
        summaryRow.style.fontWeight = 'bold';
        summaryRow.innerHTML = `
            <td colspan="5" style="text-align: center; padding: 12px;">
                <span style="color: var(--success);">✓ ${validCount} Geçerli</span>
                <span style="margin: 0 15px;">|</span>
                <span style="color: var(--danger);">✗ ${invalidCount} Hatalı</span>
            </td>
        `;
        previewBody.appendChild(summaryRow);
    }
}

// Excel'den aktar - güncellenmiş versiyon
function importFromExcel() {
    const text = document.getElementById('excelInput').value.trim();
    if (!text) {
        alert('Lütfen Excel verisi yapıştırın!');
        return;
    }

    const parsedLines = parseExcelData(text);
    let importedCount = 0;
    let skippedCount = 0;
    
    parsedLines.forEach(item => {
        const cleanedOlcu = cleanProductDimension(item.rawOlcu);
        
        if (cleanedOlcu && !isNaN(item.adet) && item.adet > 0) {
            products.push({ olcu: cleanedOlcu, adet: item.adet });
            importedCount++;
        } else {
            skippedCount++;
        }
    });

    // Önizleme ve input alanını temizle
    document.getElementById('excelInput').value = '';
    document.getElementById('excelPreview').style.display = 'none';
    
    updateProductTable();
    
    // Bilgi mesajı
    let message = `✓ ${importedCount} ürün başarıyla eklendi.`;
    if (skippedCount > 0) {
        message += `\n⚠ ${skippedCount} geçersiz satır atlandı.`;
    }
    alert(message);
}

// Manuel ürün ekle
function addManualProduct() {
    const olcu = document.getElementById('manualOlcu').value.trim();
    const adet = parseInt(document.getElementById('manualAdet').value);

    if (!olcu || !adet || isNaN(adet)) {
        alert('Lütfen tüm alanları doldurun!');
        return;
    }

    products.push({ olcu, adet });
    document.getElementById('manualOlcu').value = '';
    document.getElementById('manualAdet').value = '';
    closeModal('addProductModal');
    updateProductTable();
}

// Ürün tablosu güncelle
function updateProductTable() {
    const tbody = document.getElementById('productTableBody');
    const container = document.getElementById('productTableContainer');

    if (products.length === 0) {
        container.style.display = 'none';
        return;
    }

    container.style.display = 'block';
    tbody.innerHTML = '';

    products.forEach((p, i) => {
        tbody.innerHTML += `
            <tr>
                <td><strong>${p.olcu}</strong></td>
                <td>${p.adet}</td>
                <td><button class="btn btn-danger" style="padding: 8px 15px;" onclick="removeProduct(${i})">Sil</button></td>
            </tr>
        `;
    });
}

// Ürün sil
function removeProduct(index) {
    products.splice(index, 1);
    updateProductTable();
}

// Hepsini temizle
function clearAll() {
    if (confirm('Tüm ürünler temizlensin mi?')) {
        products = [];
        document.getElementById('resultsContainer').innerHTML = '';
        updateProductTable();
    }
}

// Hesapla
async function calculateAll() {
    const dansite = document.getElementById('dansiteSelect').value;
    const blokBoy = parseInt(document.getElementById('blokBoy').value);
    const maxEn = parseInt(document.getElementById('maxEn').value);

    if (!dansite) {
        alert('Lütfen dansite seçin!');
        return;
    }

    if (!blokBoy || !maxEn) {
        alert('Lütfen blok ölçülerini girin!');
        return;
    }

    if (products.length === 0) {
        alert('Lütfen en az bir ürün ekleyin!');
        return;
    }

    // Stoktan tüm blok yüksekliklerini al
    let stocks = [];
    try {
        const response = await fetch(`/api/stock/dns/${dansite}`, {
            headers: getAuthHeaders()
        });
        stocks = await response.json();
    } catch (error) {
        console.error('Stok sorgulama hatası:', error);
    }

    if (!stocks || stocks.length === 0) {
        alert(`Bu DNS (${dansite}) için stokta blok bulunamadı! Lütfen stok ekleyin.`);
        return;
    }

    const results = [];
    
    // Adım 1: Tüm ürünler için tüm blok yüksekliklerini hesapla
    const allCalculations = []; // { product, blokYukseklik, result, yieldPct }
    
    products.forEach(product => {
        // Virgülleri noktaya çevir ve ondalıklı sayıları parse et
        const parts = product.olcu.split('x').map(p => {
            const cleaned = p.trim().replace(',', '.');
            const num = parseFloat(cleaned);
            return isNaN(num) ? 0 : num;
        });
        if (parts.length !== 3 || parts.some(p => p === 0)) return;

        // Her stok yüksekliği için hesapla
        for (const stock of stocks) {
            const result = calculateOptimalCutting(parts, product.adet, blokBoy, stock.blok_yuksekligi, maxEn);
            if (result && result.yieldPct) {
                allCalculations.push({
                    product,
                    blokYukseklik: stock.blok_yuksekligi,
                    stockId: stock.id,
                    result,
                    yieldPct: parseFloat(result.yieldPct)
                });
            }
        }
    });
    
    // Adım 2: Her blok yüksekliği için kaç ürünün en iyi sonucu verdiğini say
    const blokUsageCount = {};
    allCalculations.forEach(calc => {
        const key = calc.blokYukseklik;
        if (!blokUsageCount[key]) {
            blokUsageCount[key] = { count: 0, totalYield: 0 };
        }
        blokUsageCount[key].count++;
        blokUsageCount[key].totalYield += calc.yieldPct;
    });
    
    // Adım 3: En çok kullanılan blok yüksekliğini bul
    let mostUsedBlokYukseklik = null;
    let maxCount = 0;
    let maxTotalYield = 0;
    
    for (const [blokYukseklik, data] of Object.entries(blokUsageCount)) {
        const yukseklikNum = parseFloat(blokYukseklik);
        // Önce kullanım sayısına göre, sonra toplam verime göre sırala
        if (data.count > maxCount || (data.count === maxCount && data.totalYield > maxTotalYield)) {
            maxCount = data.count;
            maxTotalYield = data.totalYield;
            mostUsedBlokYukseklik = yukseklikNum;
        }
    }
    
    // Adım 4: Her ürün için sonuç belirle
    products.forEach(product => {
        const parts = product.olcu.split('x').map(p => {
            const cleaned = p.trim().replace(',', '.');
            const num = parseFloat(cleaned);
            return isNaN(num) ? 0 : num;
        });
        if (parts.length !== 3 || parts.some(p => p === 0)) return;

        // Önce en çok kullanılan blok yüksekliğini dene
        let bestResult = null;
        let bestYield = -1;
        
        if (mostUsedBlokYukseklik !== null) {
            const stock = stocks.find(s => s.blok_yuksekligi === mostUsedBlokYukseklik);
            if (stock) {
                const result = calculateOptimalCutting(parts, product.adet, blokBoy, stock.blok_yuksekligi, maxEn);
                if (result && result.yieldPct) {
                    const yieldVal = parseFloat(result.yieldPct);
                    bestResult = {
                        ...result,
                        blokYukseklik: stock.blok_yuksekligi,
                        stockId: stock.id
                    };
                    bestYield = yieldVal;
                }
            }
        }
        
        // Eğer en çok kullanılan blok için sonuç yoksa veya verim çok düşükse, diğer blokları dene
        if (!bestResult || bestYield < 50) {
            for (const stock of stocks) {
                if (stock.blok_yuksekligi === mostUsedBlokYukseklik) continue; // Zaten denedik
                const result = calculateOptimalCutting(parts, product.adet, blokBoy, stock.blok_yuksekligi, maxEn);
                if (result && result.yieldPct) {
                    const yieldVal = parseFloat(result.yieldPct);
                    if (yieldVal > bestYield) {
                        bestYield = yieldVal;
                        bestResult = {
                            ...result,
                            blokYukseklik: stock.blok_yuksekligi,
                            stockId: stock.id
                        };
                    }
                }
            }
        }

        if (bestResult) {
            results.push({
                ...product,
                ...bestResult
            });
        }
    });

    displayResults(results, dansite);
    
    // Geçmişe kaydet
    const today = new Date().toISOString().split('T')[0];
    await saveCalculation(today, dansite, results);
}

// Optimal kesim hesabı - Excel makrosundaki ChooseBestEn mantığı
function calculateOptimalCutting(dimensions, orderQty, blokBoy, blokYukseklik, maxEn) {
    const MAX_DILIMLEME_YUKSEKLIGI = 120;
    const [pA, pB, pT] = dimensions;
    
    // Dilimleme yüksekliği kontrolü - 120 cm'den büyükse bu ürün işlenemez
    if (pA > MAX_DILIMLEME_YUKSEKLIGI && pB > MAX_DILIMLEME_YUKSEKLIGI && pT > MAX_DILIMLEME_YUKSEKLIGI) {
        return null;
    }
    
    let bestOption = null;
    let bestYield = -1;
    const pieceVol = (pA * pB * pT) / 1000000;
    
    // Excel'deki gibi pA ve pB'yi En olarak dene
    [pA, pB].forEach(enVal => {
        const result = maxPiecesWithLeftoverFlex(enVal, blokBoy, blokYukseklik, pA, pB, pT);
        
        if (result.total > 0) {
            const blockVol = (enVal * blokBoy * blokYukseklik) / 1000000;
            const totalVol = result.total * pieceVol;
            const yieldPct = (totalVol / blockVol);
             
            // Fire oranı = (Blok hacmi - Ürün hacmi) / Blok hacmi * 100
            let firePctVol = 0;
            if (blockVol > 0) {
                firePctVol = ((blockVol - totalVol) / blockVol) * 100;
            }
             
            // Seçim kriteri: yield en yüksek (en az fire), eşitlik durumunda kalan daha azsa seç
            if (yieldPct > bestYield + 0.000000001 ||
                (Math.abs(yieldPct - bestYield) <= 0.000000001 && result.leftPrimary < (bestOption?.leftBoy || Infinity))) {
                  
                const blocksNeeded = Math.ceil(orderQty / result.total);
                  
                bestYield = yieldPct;
                bestOption = {
                    enOlcu: enVal,
                    boyOlcu: result.boyOlcu,
                    yukseklikOlcu: result.yukseklikOlcu,
                    optimalEn: enVal,
                    boyKat: result.boyKat,
                    yukseklikKat: result.yukseklikKat,
                    enKat: 1,
                    perBlock: result.total,
                    fireAdet: result.ekAdet,
                    blocksNeeded: blocksNeeded,
                    totalOutput: blocksNeeded * result.total,
                    fireOrani: firePctVol.toFixed(2),
                    boyKalan: result.leftPrimary,
                    yukseklikKalan: 0,
                    usedBoy: result.usedPrimary,
                    leftBoy: result.leftPrimary,
                    primaryAxis: result.primaryAxis,
                    yieldPct: (yieldPct * 100).toFixed(1)
                };
            }
        }
    });
    
    return bestOption;
}

// Excel'deki MaxPiecesWithLeftoverFlex fonksiyonu
function maxPiecesWithLeftoverFlex(En, Boy, Yuk, a, b, c) {
    const permutations = [
        [a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]
    ];
    
    let bestTotal = -1;
    let bestResult = null;
    
    // Boy ekseni (axis=0)
    permutations.forEach(perm => {
        const [d1, d2, d3] = perm;
        const nAlongBoy = Math.floor(Boy / d2);
        const cntCore = Math.floor(En / d1) * nAlongBoy * Math.floor(Yuk / d3);
        let leftLenBoy = Boy - (nAlongBoy * d2);
        
        if (leftLenBoy < 0.000001) leftLenBoy = 0;
        
        const cntLeft = leftLenBoy > 0 ? bestInStrip(En, leftLenBoy, Yuk, a, b, c) : 0;
        const total = cntCore + cntLeft;
        
        if (total > bestTotal) {
            bestTotal = total;
            bestResult = {
                total: total,
                coreAdet: cntCore,
                ekAdet: cntLeft,
                usedPrimary: Boy - leftLenBoy,
                leftPrimary: leftLenBoy,
                primaryAxis: 'Boy',
                boyOlcu: d2,
                yukseklikOlcu: d3,
                boyKat: nAlongBoy,
                yukseklikKat: Math.floor(Yuk / d3)
            };
        }
    });
    
    // En ekseni (axis=1)
    permutations.forEach(perm => {
        const [d1, d2, d3] = perm;
        const nAlongEn = Math.floor(En / d1);
        const cntCore = nAlongEn * Math.floor(Boy / d2) * Math.floor(Yuk / d3);
        let leftLenEn = En - (nAlongEn * d1);
        
        if (leftLenEn < 0.000001) leftLenEn = 0;
        
        const cntLeft = leftLenEn > 0 ? bestInStrip(leftLenEn, Boy, Yuk, a, b, c) : 0;
        const total = cntCore + cntLeft;
        
        if (total > bestTotal) {
            bestTotal = total;
            bestResult = {
                total: total,
                coreAdet: cntCore,
                ekAdet: cntLeft,
                usedPrimary: En - leftLenEn,
                leftPrimary: leftLenEn,
                primaryAxis: 'En',
                boyOlcu: d2,
                yukseklikOlcu: d3,
                boyKat: Math.floor(Boy / d2),
                yukseklikKat: Math.floor(Yuk / d3)
            };
        }
    });
    
    return bestResult || { total: 0, coreAdet: 0, ekAdet: 0, usedPrimary: 0, leftPrimary: 0, primaryAxis: 'Boy', boyOlcu: a, yukseklikOlcu: c, boyKat: 0, yukseklikKat: 0 };
}

// BestInStrip fonksiyonu
function bestInStrip(En, Boy, Yuk, a, b, c) {
    const permutations = [
        [a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]
    ];
    
    let best = 0;
    if (En <= 0 || Boy <= 0 || Yuk <= 0) return 0;
    
    permutations.forEach(perm => {
        const [d1, d2, d3] = perm;
        const count = Math.floor(En / d1) * Math.floor(Boy / d2) * Math.floor(Yuk / d3);
        if (count > best) best = count;
    });
    
    return best;
}

// Sonuçları göster
function displayResults(results, dansite) {
    const container = document.getElementById('resultsContainer');
    const blokBoy = document.getElementById('blokBoy').value;
    
    // Ekran görünümü
    const screenView = `
        <div class="card no-print">
            <h2 class="card-title">📊 Hesaplama Sonuçları - ${dansite} DNS</h2>
            <div class="result-card">
                ${results.map((r, i) => `
                    <div class="result-item">
                        <div class="result-title">Ürün ${i + 1}: ${r.olcu} cm - ${r.adet} adet</div>
                        <div class="result-detail">
                            <div class="detail-box">
                                <div class="detail-label">Optimal Blok Eni</div>
                                <div class="detail-value">${r.optimalEn} cm</div>
                            </div>
                            <div class="detail-box">
                                <div class="detail-label">Blok Sayısı</div>
                                <div class="detail-value">${r.blocksNeeded} adet</div>
                            </div>
                            <div class="detail-box">
                                <div class="detail-label">Toplam Çıkan</div>
                                <div class="detail-value">${r.totalOutput} adet</div>
                            </div>
                            <div class="detail-box">
                                <div class="detail-label">Fire Oranı</div>
                                <div class="detail-value">%${r.fireOrani}</div>
                            </div>
                        </div>
                         
                        <div class="work-order">
                            <div class="work-order-title">📋 İş Emri Özeti</div>
                            <p><strong>Ürün:</strong> ${r.olcu} cm | <strong>Sipariş:</strong> ${r.adet} adet | <strong>Blok Sayısı:</strong> ${r.blocksNeeded}</p>
                        </div>
                    </div>
                `).join('')}
            </div>
            <div class="button-group">
                <button class="btn btn-success" onclick="window.print()">🖨️ Tüm İş Emirlerini Yazdır</button>
            </div>
        </div>
    `;
    
    // Yazdırma görünümü - her ürün ve her blok için ayrı sayfa
    const printView = results.map((r, productIndex) => {
        // Her blok için ayrı iş emri oluştur
        const workOrders = [];
        for (let blokNo = 1; blokNo <= r.blocksNeeded; blokNo++) {
            const isLastBlock = blokNo === r.blocksNeeded;
            const totalSoFar = blokNo * r.perBlock;
            const remaining = r.adet - ((blokNo - 1) * r.perBlock);
            const thisBlockOutput = Math.min(r.perBlock, remaining);
            
            workOrders.push(`
                <div class="card print-area">
                    <div class="work-order">
                        <div class="work-order-title">📋 İŞ EMRİ</div>
                        <p style="font-size: 1.2em; margin-bottom: 15px;">
                            <strong>Ürün:</strong> ${r.olcu} cm<br>
                            <strong>Dansite:</strong> ${dansite} DNS<br>
                            <strong>Toplam Sipariş:</strong> ${r.adet} adet<br>
                            <strong>Blok No:</strong> ${blokNo} / ${r.blocksNeeded}<br>
                            <strong>Bu Bloktan Çıkacak:</strong> ${thisBlockOutput} adet
                        </p>
                        <hr style="margin: 15px 0; border: 1px solid #333;">
                        <ol style="font-size: 1.1em;">
                            <li><strong>Bloğu hazırla:</strong> ${blokBoy} x ${r.blokYukseklik} x ${r.optimalEn} cm ebatında blok al.</li>
                            <li><strong>1. Kesim (Boy):</strong> ${blokBoy} cm'lik kısımdan ${r.boyKat} adet ${r.boyOlcu} cm ebatla kes. ${r.boyKalan > 0 ? `Kalan ${r.boyKalan} cm'lik kısmı ayır.` : ''}</li>
                            <li><strong>2. Kesim (Yükseklik/Dilimleme):</strong> Her ${r.boyOlcu} cm parçayı ${r.yukseklikOlcu} cm kalınlıkta dilimle. ${r.yukseklikKat} kat yükseklik × ${r.enKat} kat en = ${r.boyKat * r.yukseklikKat * r.enKat} adet ana ürün çıkar.</li>
                            ${r.fireAdet > 0 ? `<li><strong>3. Kesim (Fire Bloğu):</strong> Kalan ${r.boyKalan} cm'lik parçadan ${r.fireAdet} adet daha ${r.olcu} cm ürün kes. Geriye kalan fire alanına gönder.</li>` : '<li><strong>3. Fire İşlemi:</strong> Kalan parçaları fire alanına gönder.</li>'}
                            <li><strong>Kalite Kontrol:</strong> Bu bloktan toplam ${r.perBlock} adet ürün çıkmalı. ${isLastBlock ? `<strong>SON BLOK:</strong> Toplam ${r.adet} adet siparişi tamamlamak için ${thisBlockOutput} adedini kullan.` : ''}</li>
                        </ol>
                        <hr style="margin: 15px 0; border: 1px solid #333;">
                        <p style="font-size: 0.9em; color: #666;">
                            <strong>Not:</strong> Bu blok tamamlandığında ${Math.min(totalSoFar, r.adet)} / ${r.adet} adet sipariş tamamlanmış olacak. Fire Oranı: %${r.fireOrani}
                        </p>
                    </div>
                </div>
            `);
        }
        return workOrders.join('');
    }).join('');
    
    container.innerHTML = screenView + printView;
}

// Hesaplama kaydet
async function saveCalculation(date, dansite, results) {
    try {
        const response = await fetch(`${API_URL}/calculations`, {
            method: 'POST',
            headers: {
                ...getAuthHeaders(),
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ date, dansite, results })
        });
        return await response.json();
    } catch (error) {
        console.error('Kaydetme hatası:', error);
    }
}

// ==================== STOK YÖNETİMİ ====================

// Stok tablosunu yükle
async function loadStockTable() {
    const tbody = document.getElementById('stockTableBody');
    const container = document.getElementById('stockTableContainer');
    
    try {
        const response = await fetch('/api/stock', {
            headers: getAuthHeaders()
        });
        const stocks = await response.json();
        
        if (stocks.length === 0) {
            container.style.display = 'none';
            return;
        }
        
        container.style.display = 'block';
        tbody.innerHTML = '';
        
        stocks.forEach(s => {
            tbody.innerHTML += `
                <tr>
                    <td>${s.dns} DNS</td>
                    <td>${s.blok_no || '-'}</td>
                    <td>${s.blok_eni} cm</td>
                    <td>${s.blok_boyu} cm</td>
                    <td>${s.blok_yuksekligi} cm</td>
                    <td>${s.uretim_tarihi ? new Date(s.uretim_tarihi).toLocaleDateString('tr-TR') : '-'}</td>
                    <td>
                        <button class="btn btn-danger" style="padding: 5px 10px; font-size: 0.85em;" onclick="deleteStock(${s.id})">Sil</button>
                    </td>
                </tr>
            `;
        });
    } catch (error) {
        console.error('Stok yükleme hatası:', error);
    }
}

// Stok ekle modalını aç
async function showAddStockModal() {
    const response = await fetch('/api/dansites', {
        headers: getAuthHeaders()
    });
    const dansites = await response.json();
    
    const dnsSelect = document.getElementById('stockDansite');
    dnsSelect.innerHTML = '<option value="">Dansite Seçin...</option>';
    dansites.forEach(d => {
        dnsSelect.innerHTML += `<option value="${d.value}">${d.value} DNS</option>`;
    });
    
    document.getElementById('addStockModal').style.display = 'flex';
}

// Stok ekle
async function addStock() {
    const dns = parseInt(document.getElementById('stockDansite').value);
    const blok_no = document.getElementById('stockBloNo').value.trim();
    const blok_eni = parseFloat(document.getElementById('stockBlokiEn').value);
    const blok_boyu = parseFloat(document.getElementById('stockBlokiBoy').value);
    const blok_yuksekligi = parseFloat(document.getElementById('stockBlokiYukseklik').value);
    const uretim_tarihi = document.getElementById('stockUretimTarihi').value;
    
    if (!dns || !blok_eni || !blok_boyu || !blok_yuksekligi) {
        alert('Lütfen tüm alanları doldurun!');
        return;
    }
    
    try {
        const response = await fetch('/api/stock', {
            method: 'POST',
            headers: {
                ...getAuthHeaders(),
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ dns, blok_no, blok_eni, blok_boyu, blok_yuksekligi, uretim_tarihi })
        });
        
        if (response.ok) {
            closeModal('addStockModal');
            document.getElementById('stockDansite').value = '';
            document.getElementById('stockBloNo').value = '';
            document.getElementById('stockBlokiEn').value = '';
            document.getElementById('stockBlokiBoy').value = '';
            document.getElementById('stockBlokiYukseklik').value = '';
            document.getElementById('stockUretimTarihi').value = '';
            loadStockTable();
            alert('Stok başarıyla eklendi!');
        } else {
            alert('Stok eklenemedi!');
        }
    } catch (error) {
        console.error('Stok ekleme hatası:', error);
        alert('Stok eklenirken hata oluştu!');
    }
}

// Stok sil
async function deleteStock(id) {
    if (confirm('Bu stok kaydı silinecek. Emin misiniz?')) {
        try {
            await fetch(`/api/stock/${id}`, {
                method: 'DELETE',
                headers: getAuthHeaders()
            });
            loadStockTable();
        } catch (error) {
            console.error('Stok silme hatası:', error);
        }
    }
}

// ==================== RAPORLAR ====================

// Rapor al
async function showReport() {
    const date = document.getElementById('reportDate').value;
    if (!date) {
        alert('Lütfen tarih seçin!');
        return;
    }
    
    const calculations = await getDailyCalculations(date);
    
    if (calculations.length === 0) {
        alert('Bu tarihte hesaplama bulunamadı!');
        return;
    }
    
    let reportHTML = '<div class="card"><h2 class="card-title">📊 Günlük Rapor - ' + date + '</h2>';
    
    calculations.forEach(calc => {
        reportHTML += '<div class="report-item">';
        reportHTML += '<h3>' + calc.dansite + ' DNS</h3>';
        reportHTML += '<ul>';
        calc.results.forEach(r => {
            reportHTML += '<li>' + r.olcu + ' cm - ' + r.adet + ' adet</li>';
        });
        reportHTML += '</ul></div>';
    });
    
    reportHTML += '</div>';
    document.getElementById('reportContainer').innerHTML = reportHTML;
}

// Geçmi temizle
async function clearHistory() {
    if (confirm('Tüm hesaplama geçmi silinecek. Emin misiniz?')) {
        await clearHistoryAPI();
        document.getElementById('reportContainer').innerHTML = '';
        alert('Geçmiş temizlendi!');
    }
}
