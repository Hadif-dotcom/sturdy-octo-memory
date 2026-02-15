class CacheManager {
    constructor() {
        this.cacheTTL = 5 * 60 * 1000;
        this.autoCleanupInterval = 60000;
        this.cleanupIntervalId = null;

        this.stats = {
            hits: 0,
            misses: 0,
            deletions: 0
        };

        this.initializeEventListeners();
        this.updateCacheDisplay();
        this.updateStats();
        this.startAutoCleanup();
    }

    /* -------------------- EVENT LISTENERS -------------------- */

    initializeEventListeners() {
        const bind = (id, fn) => {
            const el = document.getElementById(id);
            if (el) el.addEventListener("click", fn);
        };

        bind("loadFreshData", () => this.loadAllDataFresh());
        bind("loadCachedData", () => this.loadAllDataCached());
        bind("clearCache", () => this.clearAllCache());
        bind("applyCacheSettings", () => this.applyCacheSettings());

        setInterval(() => {
            this.updateCacheDisplay();
            this.updateStats();
        }, 10000);
    }

    /* -------------------- CACHE CORE -------------------- */

    async setCache(key, data, ttl = this.cacheTTL) {
        try {
            const payload = {
                data,
                timestamp: Date.now(),
                expiry: Date.now() + ttl,
                ttl
            };

            localStorage.setItem(`cache_${key}`, JSON.stringify(payload));
            this.updateCacheDisplay();
            return true;
        } catch (err) {
            this.handleStorageQuotaExceeded();
            return false;
        }
    }

    getCache(key) {
        try {
            const raw = localStorage.getItem(`cache_${key}`);
            if (!raw) {
                this.stats.misses++;
                return null;
            }

            const parsed = JSON.parse(raw);

            if (Date.now() > parsed.expiry) {
                this.removeCache(key);
                this.stats.misses++;
                return null;
            }

            this.stats.hits++;
            return parsed;
        } catch {
            this.stats.misses++;
            return null;
        }
    }

    removeCache(key) {
        localStorage.removeItem(`cache_${key}`);
        this.updateCacheDisplay();
    }

    clearAllCache() {
        Object.keys(localStorage)
            .filter(k => k.startsWith("cache_"))
            .forEach(k => localStorage.removeItem(k));

        this.stats = { hits: 0, misses: 0, deletions: 0 };
        this.updateStats();
        this.updateCacheDisplay();
        this.showMessage("Cache cleared", "success");
    }

    /* -------------------- AUTO CLEANUP -------------------- */

    startAutoCleanup() {
        if (this.cleanupIntervalId) clearInterval(this.cleanupIntervalId);

        this.cleanupIntervalId = setInterval(() => {
            this.cleanupExpiredEntries();
        }, this.autoCleanupInterval);
    }

    cleanupExpiredEntries() {
        let removed = 0;
        const now = Date.now();

        Object.keys(localStorage).forEach(key => {
            if (!key.startsWith("cache_")) return;

            try {
                const item = JSON.parse(localStorage.getItem(key));
                if (item && item.expiry < now) {
                    localStorage.removeItem(key);
                    removed++;
                }
            } catch {}
        });

        if (removed > 0) {
            this.stats.deletions += removed;
            console.log(`Auto-cleanup removed ${removed} entries`);
            this.updateCacheDisplay();
            this.updateStats();
        }
    }

    /* -------------------- STORAGE QUOTA FIX -------------------- */

    handleStorageQuotaExceeded() {
        const oldest = this.findOldestCacheKey();

        if (!oldest) {
            this.showMessage("Storage full. No removable entries.", "error");
            return;
        }

        const shortKey = oldest.replace("cache_", "");
        this.removeCache(shortKey);

        this.showMessage(
            `Storage limit reached. Removed oldest entry: ${shortKey}`,
            "warning"
        );
    }

    findOldestCacheKey() {
        let oldestKey = null;
        let oldestTime = Infinity;

        Object.keys(localStorage).forEach(key => {
            if (!key.startsWith("cache_")) return;

            try {
                const data = JSON.parse(localStorage.getItem(key));
                if (data.timestamp < oldestTime) {
                    oldestTime = data.timestamp;
                    oldestKey = key;
                }
            } catch {}
        });

        return oldestKey;
    }

    /* -------------------- DATA LOADING -------------------- */

    async loadDataWithCache(key, sectionId, indicatorId, fetchFn) {
        const section = document.getElementById(sectionId);
        const indicator = document.getElementById(indicatorId);
        if (!section) return;

        section.classList.add("loading");

        try {
            const cached = this.getCache(key);

            if (cached) {
                this.renderData(section, cached.data);
                this.updateCacheIndicator(indicator, "cached", cached.timestamp);
                this.updatePerformanceMetrics("Cache", "<1ms");
            } else {
                const start = Date.now();
                const data = await fetchFn();
                const time = Date.now() - start;

                await this.setCache(key, data);

                this.renderData(section, data);
                this.updateCacheIndicator(indicator, "fresh", Date.now());
                this.updatePerformanceMetrics("API", `${time}ms`);
            }
        } catch (err) {
            section.innerHTML = `<p>Error loading data</p>`;
        }

        section.classList.remove("loading");
        this.updateStats();
    }

    loadUserData() {
        this.loadDataWithCache("users", "userData", "userCacheIndicator", this.fetchUserData.bind(this));
    }

    loadProductData() {
        this.loadDataWithCache("products", "productData", "productCacheIndicator", this.fetchProductData.bind(this));
    }

    loadAnalyticsData() {
        this.loadDataWithCache("analytics", "analyticsData", "analyticsCacheIndicator", this.fetchAnalyticsData.bind(this));
    }

    loadAllDataCached() {
        this.loadUserData();
        this.loadProductData();
        this.loadAnalyticsData();
    }

    async loadAllDataFresh() {
        this.clearAllCache();
        await Promise.all([
            this.loadUserData(),
            this.loadProductData(),
            this.loadAnalyticsData()
        ]);
        this.showMessage("Loaded fresh data", "success");
    }

    /* -------------------- MOCK API -------------------- */

    async fetchUserData() {
        await new Promise(r => setTimeout(r, 1000));
        return { users: [{ id: 1, name: "Alice" }], total: 1, timestamp: new Date().toISOString() };
    }

    async fetchProductData() {
        await new Promise(r => setTimeout(r, 1000));
        return { products: [{ id: 1, name: "Headphones" }], total: 1, timestamp: new Date().toISOString() };
    }

    async fetchAnalyticsData() {
        await new Promise(r => setTimeout(r, 1000));
        return { pageViews: 5000, timestamp: new Date().toISOString() };
    }

    /* -------------------- UI HELPERS -------------------- */

    renderData(section, data) {
        section.innerHTML = `<pre>${JSON.stringify(data, null, 2)}</pre>`;
    }

    updateCacheIndicator(indicator, status, timestamp) {
        if (!indicator) return;

        const statusEl = indicator.querySelector(".cache-status");
        const timeEl = indicator.querySelector(".cache-timestamp");

        if (statusEl) statusEl.textContent = status;
        if (timeEl) timeEl.textContent = timestamp ? new Date(timestamp).toLocaleTimeString() : "-";

        indicator.className = `cache-indicator ${status}`;
    }

    updatePerformanceMetrics(source, time) {
        const timeEl = document.getElementById("lastRequestTime");
        const sourceEl = document.getElementById("dataSource");

        if (timeEl) timeEl.textContent = time;
        if (sourceEl) sourceEl.textContent = source;
    }

    updateStats() {
        const total = this.stats.hits + this.stats.misses;
        const rate = total ? ((this.stats.hits / total) * 100).toFixed(1) : 0;

        const set = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };

        set("cacheHits", this.stats.hits);
        set("cacheMisses", this.stats.misses);
        set("hitRate", `${rate}%`);
        set("storageUsed", this.calculateStorageUsage());
    }

    calculateStorageUsage() {
        let total = 0;
        Object.keys(localStorage)
            .filter(k => k.startsWith("cache_"))
            .forEach(k => total += localStorage.getItem(k).length);

        return total < 1024 ? `${total} B` : `${(total / 1024).toFixed(1)} KB`;
    }

    applyCacheSettings() {
        const input = document.getElementById("cacheExpiry");
        if (!input) return;

        this.cacheTTL = parseInt(input.value) * 60000;
        const display = document.getElementById("cacheExpiryDisplay");
        if (display) display.textContent = `${input.value}min`;

        this.showMessage("TTL updated", "success");
    }

    showMessage(message) {
        const el = document.getElementById("statusMessage");
        if (!el) return;

        el.textContent = message;
        el.style.display = "block";

        setTimeout(() => {
            el.style.display = "none";
        }, 3000);
    }

    /* -------------------- POKEMON FIX -------------------- */

    async fetchPokemonData(name) {
        if (!name) return;

        const status = document.getElementById("dataStatus");
        const container = document.getElementById("pokemonDisplay");

        if (!status || !container) return;

        container.innerHTML = "Loading...";
        status.textContent = "Loading...";

        try {
            const cacheKey = `pokemon_${name.toLowerCase()}`;
            const cached = this.getCache(cacheKey);
            
            if (cached) {
                this.displayPokemonData(cached.data, true);
                return;
            }

            const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${name.toLowerCase()}`);
            if (!response.ok) throw new Error("Not found");

            const data = await response.json();
            const processedData = {
                name: data.name.charAt(0).toUpperCase() + data.name.slice(1),
                id: data.id,
                stats: data.stats.map(s => s.base_stat),
                statNames: data.stats.map(s => s.stat.name),
                types: data.types.map(t => t.type.name),
                sprite: data.sprites.front_default,
                height: data.height,
                weight: data.weight,
                timestamp: new Date().toISOString()
            };
            
            this.setCache(cacheKey, processedData, 30 * 60 * 1000);
            this.displayPokemonData(processedData, false);
        } catch (error) {
            container.innerHTML = "Pokemon not found.";
            status.textContent = "Error";
        }
    }

    displayPokemonData(data, isFromCache) {
        const status = document.getElementById("dataStatus");
        const container = document.getElementById("pokemonDisplay");
        
        if (isFromCache) {
            status.textContent = "Loaded from cache";
        } else {
            status.textContent = "Fresh data";
        }

        container.innerHTML = `
            <div class="pokemon-card">
                <h3>${data.name} #${data.id}</h3>
                <img src="${data.sprite}" alt="${data.name}">
                <p>Height: ${data.height / 10}m | Weight: ${data.weight / 10}kg</p>
                <p>Types: ${data.types.join(', ')}</p>
            </div>
        `;
    }

    // Missing methods from original implementation
    async loadUserData() {
        const cacheKey = 'users';
        const sectionId = 'userData';
        const indicatorId = 'userCacheIndicator';

        await this.loadDataWithCache(cacheKey, sectionId, indicatorId, this.fetchUserData.bind(this));
    }

    async loadProductData() {
        const cacheKey = 'products';
        const sectionId = 'productData';
        const indicatorId = 'productCacheIndicator';

        await this.loadDataWithCache(cacheKey, sectionId, indicatorId, this.fetchProductData.bind(this));
    }

    async loadAnalyticsData() {
        const cacheKey = 'analytics';
        const sectionId = 'analyticsData';
        const indicatorId = 'analyticsCacheIndicator';

        await this.loadDataWithCache(cacheKey, sectionId, indicatorId, this.fetchAnalyticsData.bind(this));
    }

    async fetchUserData() {
        await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

        return {
            users: [
                { id: 1, name: 'Alice Johnson', email: 'alice@example.com', role: 'Admin', lastActive: '2024-01-15' },
                { id: 2, name: 'Bob Smith', email: 'bob@example.com', role: 'User', lastActive: '2024-01-14' },
                { id: 3, name: 'Carol Davis', email: 'carol@example.com', role: 'Moderator', lastActive: '2024-01-15' },
                { id: 4, name: 'David Wilson', email: 'david@example.com', role: 'User', lastActive: '2024-01-13' }
            ],
            total: 4,
            timestamp: new Date().toISOString()
        };
    }

    async fetchProductData() {
        await new Promise(resolve => setTimeout(resolve, 800 + Math.random() * 1500));

        return {
            products: [
                { id: 101, name: 'Wireless Headphones', price: 299.99, category: 'Electronics', stock: 45 },
                { id: 102, name: 'Smart Watch', price: 399.99, category: 'Electronics', stock: 23 },
                { id: 103, name: 'Coffee Maker', price: 149.99, category: 'Home', stock: 67 },
                { id: 104, name: 'Desk Lamp', price: 79.99, category: 'Home', stock: 34 }
            ],
            total: 4,
            timestamp: new Date().toISOString()
        };
    }

    async fetchAnalyticsData() {
        await new Promise(resolve => setTimeout(resolve, 1200 + Math.random() * 1800));

        return {
            pageViews: Math.floor(Math.random() * 10000) + 5000,
            uniqueVisitors: Math.floor(Math.random() * 1000) + 500,
            bounceRate: (Math.random() * 30 + 20).toFixed(1) + '%',
            avgSessionDuration: (Math.random() * 180 + 120).toFixed(0) + 's',
            topPages: [
                { page: '/dashboard', views: 1250 },
                { page: '/products', views: 980 },
                { page: '/users', views: 750 },
                { page: '/analytics', views: 620 }
            ],
            timestamp: new Date().toISOString()
        };
    }

    renderData(section, data) {
        if (data.users) {
            this.renderUsers(section, data);
        } else if (data.products) {
            this.renderProducts(section, data);
        } else if (data.pageViews) {
            this.renderAnalytics(section, data);
        }
    }

    renderUsers(section, data) {
        const html = `
            <div class="data-grid">
                ${data.users.map(user => `
                    <div class="data-item">
                        <h4>${user.name} (${user.role})</h4>
                        <p>Email: ${user.email}</p>
                        <p>Last Active: ${user.lastActive}</p>
                    </div>
                `).join('')}
            </div>
            <p><small>Total Users: ${data.total} | Loaded: ${new Date(data.timestamp).toLocaleTimeString()}</small></p>
        `;
        section.innerHTML = html;
    }

    renderProducts(section, data) {
        const html = `
            <div class="data-grid">
                ${data.products.map(product => `
                    <div class="data-item">
                        <h4>${product.name}</h4>
                        <p>Price: $${product.price} | Category: ${product.category}</p>
                        <p>Stock: ${product.stock} units</p>
                    </div>
                `).join('')}
            </div>
            <p><small>Total Products: ${data.total} | Loaded: ${new Date(data.timestamp).toLocaleTimeString()}</small></p>
        `;
        section.innerHTML = html;
    }

    renderAnalytics(section, data) {
        const html = `
            <div class="data-grid">
                <div class="data-item">
                    <h4>Page Views</h4>
                    <p>${data.pageViews.toLocaleString()}</p>
                </div>
                <div class="data-item">
                    <h4>Unique Visitors</h4>
                    <p>${data.uniqueVisitors.toLocaleString()}</p>
                </div>
                <div class="data-item">
                    <h4>Bounce Rate</h4>
                    <p>${data.bounceRate}</p>
                </div>
                <div class="data-item">
                    <h4>Avg Session Duration</h4>
                    <p>${data.avgSessionDuration}</p>
                </div>
            </div>
            <h4>Top Pages:</h4>
            <div class="data-grid">
                ${data.topPages.map(page => `
                    <div class="data-item">
                        <h4>${page.page}</h4>
                        <p>${page.views} views</p>
                    </div>
                `).join('')}
            </div>
            <p><small>Loaded: ${new Date(data.timestamp).toLocaleTimeString()}</small></p>
        `;
        section.innerHTML = html;
    }

    renderError(section, message) {
        section.innerHTML = `
            <div style="text-align: center; color: #f44336; padding: 20px;">
                <h4>Error Loading Data</h4>
                <p>${message}</p>
            </div>
        `;
    }

    updateCacheIndicator(indicator, status, timestamp) {
        const statusElement = indicator.querySelector('.cache-status');
        const timestampElement = indicator.querySelector('.cache-timestamp');

        indicator.className = `cache-indicator ${status}`;

        switch (status) {
            case 'cached':
                statusElement.textContent = '📦 From Cache';
                break;
            case 'fresh':
                statusElement.textContent = '🔄 Fresh Data';
                break;
            case 'error':
                statusElement.textContent = '❌ Error';
                break;
            default:
                statusElement.textContent = 'No Data';
        }

        timestampElement.textContent = timestamp ? new Date(timestamp).toLocaleTimeString() : '-';
    }

    updateStats() {
        const total = this.stats.hits + this.stats.misses;
        const hitRate = total > 0 ? ((this.stats.hits / total) * 100).toFixed(1) : 0;

        document.getElementById('cacheHits').textContent = this.stats.hits;
        document.getElementById('cacheMisses').textContent = this.stats.misses;
        document.getElementById('hitRate').textContent = `${hitRate}%`;

        const storageUsed = this.calculateStorageUsage();
        document.getElementById('storageUsed').textContent = storageUsed;
    }

    updateCacheDisplay() {
        const keys = Object.keys(localStorage).filter(key => key.startsWith('cache_'));
        const keysList = document.getElementById('cacheKeysList');

        if (keys.length === 0) {
            keysList.innerHTML = 'No cached data available';
            return;
        }

        const keysHtml = keys.map(key => {
            const shortKey = key.replace('cache_', '');
            const cacheData = JSON.parse(localStorage.getItem(key));
            const isExpired = Date.now() > cacheData.expiry;

            return `<span class="cache-key ${isExpired ? 'expired' : ''}"
                          onclick="cacheManager.showCacheDetails('${shortKey}')">
                        ${shortKey}
                    </span>`;
        }).join('');

        keysList.innerHTML = keysHtml;
    }

    showCacheDetails(key) {
        const cached = this.getCache(key);
        const detailsElement = document.getElementById('cacheDetailsJson');

        if (cached) {
            const details = {
                key: key,
                dataSize: JSON.stringify(cached.data).length,
                timestamp: new Date(cached.timestamp).toISOString(),
                expiry: new Date(cached.expiry).toISOString(),
                ttl: `${cached.ttl / 1000}s`,
                isExpired: Date.now() > cached.expiry,
                data: cached.data
            };

            detailsElement.textContent = JSON.stringify(details, null, 2);
        } else {
            detailsElement.textContent = `Cache key "${key}" not found or expired`;
        }
    }

    calculateStorageUsage() {
        let totalSize = 0;
        const keys = Object.keys(localStorage).filter(key => key.startsWith('cache_'));

        keys.forEach(key => {
            totalSize += localStorage.getItem(key).length;
        });

        return totalSize < 1024 ? `${totalSize} B` : `${(totalSize / 1024).toFixed(1)} KB`;
    }

    applyCacheSettings() {
        const newTTL = parseInt(document.getElementById('cacheExpiry').value) * 60 * 1000;
        this.cacheTTL = newTTL;

        document.getElementById('cacheExpiryDisplay').textContent = `${newTTL / 60000}min`;
        this.showMessage(`Cache TTL updated to ${newTTL / 60000} minutes`, 'success');
    }
}

/* -------------------- INIT -------------------- */

let cacheManager;

document.addEventListener("DOMContentLoaded", () => {
    cacheManager = new CacheManager();

    // Initial cache expiry display
    document.getElementById('cacheExpiryDisplay').textContent = '5min';

    const searchInput = document.getElementById("pokemonSearch");
    if (searchInput) {
        searchInput.addEventListener("keypress", e => {
            if (e.key === "Enter") {
                cacheManager.fetchPokemonData(searchInput.value.trim());
            }
        });
    }
});
