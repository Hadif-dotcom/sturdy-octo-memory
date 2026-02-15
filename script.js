// W3.5 Activity 8: Local Storage and Caching Implementation
// STUDENT TEMPLATE - Complete the TODO items to achieve full functionality
// Learning Objectives: Implement intelligent caching with TTL and performance optimization

window.__CACHE_APP_SCRIPT__ = 'script.js';
window.__CACHE_APP_VERSION__ = '2026-02-08T15:10+08:00';
console.log('[CacheApp] Loaded', window.__CACHE_APP_SCRIPT__, 'version', window.__CACHE_APP_VERSION__);

class CacheManager {
    constructor() {
        this.cacheTTL = 5 * 60 * 1000; // 5 minutes in milliseconds
        this.stats = {
            hits: 0,
            misses: 0
        };

        this.initializeEventListeners();
        this.updateCacheDisplay();
        this.updateStats();

        // Initialize automatic cache cleanup
        this.autoCleanupInterval = 60000; // 60 seconds
        this.startAutoCleanup();
    }

    initializeEventListeners() {
        // Main controls
        document.getElementById('loadFreshData').addEventListener('click', () => this.loadAllDataFresh());
        document.getElementById('loadCachedData').addEventListener('click', () => this.loadAllDataCached());
        document.getElementById('clearCache').addEventListener('click', () => this.clearAllCache());
        document.getElementById('applyCacheSettings').addEventListener('click', () => this.applyCacheSettings());

        // Auto-refresh cache display every 10 seconds
        setInterval(() => {
            this.updateCacheDisplay();
            this.updateStats();
        }, 10000);
    }

    // Auto-cleanup Methods

    startAutoCleanup() {
        // Clear any existing interval to prevent multiple intervals running
        if (this.cleanupIntervalId) {
            clearInterval(this.cleanupIntervalId);
        }
        
        // Set up new interval for cleanup
        this.cleanupIntervalId = setInterval(() => {
            this.cleanupExpiredCache();
        }, this.autoCleanupInterval);
    }

    stopAutoCleanup() {
        if (this.cleanupIntervalId) {
            clearInterval(this.cleanupIntervalId);
            this.cleanupIntervalId = null;
        }
    }

    cleanupExpiredCache() {
        const now = Date.now();
        Object.keys(localStorage).forEach(key => {
            if (key.startsWith('cache_')) {
                try {
                    const item = JSON.parse(localStorage.getItem(key));
                    if (item && item.expiry && item.expiry < now) {
                        localStorage.removeItem(key);
                    }
                } catch (e) {
                    console.error(`Error cleaning up cache item ${key}:`, e);
                }
            }
        });
        this.updateCacheDisplay();
    }

    // Load all data from cache if available
    loadAllDataCached() {
        this.loadDataWithCache('users', 'usersSection', 'usersCacheIndicator', () => this.fetchUserData());
        this.loadDataWithCache('products', 'productsSection', 'productsCacheIndicator', () => this.fetchProductData());
        this.loadDataWithCache('analytics', 'analyticsSection', 'analyticsCacheIndicator', () => this.fetchAnalyticsData());
    }

    // Cache Core Methods

    async setCache(key, data, customTTL = null) {
        const ttl = customTTL || this.cacheTTL;
        const cacheData = {
            data: data,
            timestamp: Date.now(),
            expiry: Date.now() + ttl,
            ttl: ttl
        };

        try {
            localStorage.setItem(`cache_${key}`, JSON.stringify(cacheData));
            this.updateCacheDisplay();
            return true;
        } catch (error) {
            console.error('Cache storage failed:', error);
            this.handleStorageQuotaExceeded();
            return false;
        }
    }

    getCache(key) {
        try {
            const cached = localStorage.getItem(`cache_${key}`);
            if (!cached) {
                this.stats.misses++;
                return null;
            }

            const cacheData = JSON.parse(cached);

            // Check if cache has expired
            if (Date.now() > cacheData.expiry) {
                this.removeCache(key);
                this.stats.misses++;
                return null;
            }
            this.stats.hits++;
            return cacheData;
        } catch (error) {
            console.error('Cache retrieval failed:', error);
            this.stats.misses++;
            return null;
        }
    }

    removeCache(key) {
        localStorage.removeItem(`cache_${key}`);
        this.updateCacheDisplay();
    }

    clearAllCache() {
        try {
            // Clear all cache keys
            const keys = Object.keys(localStorage).filter(key => key.startsWith('cache_'));
            keys.forEach(key => localStorage.removeItem(key));
            
            // Update stats
            this.stats.hits = 0;
            this.stats.misses = 0;
            this.updateStats();
            
            // Update UI
            this.updateCacheDisplay();
            
            // Only show message if element exists
            const statusElement = document.getElementById('statusMessage');
            if (statusElement) {
                this.showMessage('Cache cleared successfully', 'success');
            } else {
                console.log('Cache cleared successfully (status message element not found)');
            }
        } catch (error) {
            console.error('Error clearing cache:', error);
            const statusElement = document.getElementById('statusMessage');
            if (statusElement) {
                this.showMessage('Error clearing cache', 'error');
            }
        }
    }

    // Data Loading Methods with Cache-First Strategy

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

    async loadDataWithCache(cacheKey, sectionId, indicatorId, fetchFunction) {
        const section = document.getElementById(sectionId);
        const indicator = document.getElementById(indicatorId);

        // Show loading state
        section.classList.add('loading');

        try {
            // Try cache first
            const cached = this.getCache(cacheKey);

            if (cached) {
                this.renderData(section, cached.data);
                this.updateCacheIndicator(indicator, 'cached', cached.timestamp);
                this.updatePerformanceMetrics('Cache', '< 1ms');
            } else {
                // Cache miss - fetch from API
                const startTime = Date.now();
                const data = await fetchFunction();
                const requestTime = Date.now() - startTime;

                // Cache the fresh data
                await this.setCache(cacheKey, data);

                this.renderData(section, data);
                this.updateCacheIndicator(indicator, 'fresh', Date.now());
                this.updatePerformanceMetrics('API', `${requestTime}ms`);
            }

        } catch (error) {
            console.error('Data loading failed:', error);
            this.renderError(section, error.message);
            this.updateCacheIndicator(indicator, 'error', Date.now());
        } finally {
            section.classList.remove('loading');
            this.updateStats();
        }
    }

    // Mock API Functions

    async fetchUserData() {
        // Simulate network delay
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

    // Bulk Operations

    async loadAllDataFresh() {
        try {
            // Clear existing cache
            this.clearAllCache();
            
            // Load fresh data for all sections
            await Promise.all([
                this.loadUserData(),
                this.loadProductData(),
                this.loadAnalyticsData()
            ]);
            
            // Only show message if element exists
            const statusElement = document.getElementById('statusMessage');
            if (statusElement) {
                this.showMessage('Loaded fresh data', 'success');
            } else {
                console.log('Loaded fresh data (status message element not found)');
            }
        } catch (error) {
            console.error('Error loading fresh data:', error);
            const statusElement = document.getElementById('statusMessage');
            if (statusElement) {
                this.showMessage('Error loading fresh data', 'error');
            }
        }
    }

    // UI Update Methods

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

    // TODO 5: Track Performance Metrics (Easy - 15 min) ⚠️
    // STUDENT: Implement performance tracking for cache operations
    // Success Criteria:
    // - Update the 'lastRequestTime' element with the time parameter
    // - Update the 'dataSource' element with the source parameter
    // - Both should show in the Performance Metrics section of the UI
    // Hint: Use document.getElementById() to access elements
    updatePerformanceMetrics(source, time) {
        // YOUR CODE HERE
        console.log(`Performance: ${source} - ${time}`);
    }

    updateStats() {
        const total = this.stats.hits + this.stats.misses;
        const hitRate = total > 0 ? ((this.stats.hits / total) * 100).toFixed(1) : 0;

        document.getElementById('cacheHits').textContent = this.stats.hits;
        document.getElementById('cacheMisses').textContent = this.stats.misses;
        document.getElementById('hitRate').textContent = `${hitRate}%`;

        // Calculate storage usage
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

    // TODO 3: Implement Storage Quota Exceeded Handler (Medium - 30 min) ⚠️
    // STUDENT: Complete the storage quota handling logic
    // Success Criteria:
    // - Find the oldest cache entry using findOldestCacheKey()
    // - Remove that entry from cache using this.removeCache()
    // - Show a warning message using this.showMessage()
    // - Handle the case when no cache entries exist
    // Hint: Remember to strip the 'cache_' prefix from the key before removing
    handleStorageQuotaExceeded() {
        // YOUR CODE HERE
        console.log('TODO: Implement storage quota exceeded handler');
    }

    findOldestCacheKey() {
        const keys = Object.keys(localStorage).filter(key => key.startsWith('cache_'));
        let oldestKey = null;
        let oldestTime = Infinity;

        keys.forEach(key => {
            const cacheData = JSON.parse(localStorage.getItem(key));
            if (cacheData.timestamp < oldestTime) {
                oldestTime = cacheData.timestamp;
                oldestKey = key;
            }
        });

        return oldestKey;
    }

    // TODO 2 (Part B): Implement Automatic Cache Cleanup Methods (Hard - 60 min) ⚠️
    // STUDENT: Implement the automatic cleanup system
    // Success Criteria:
    // - startAutoCleanup() should use setInterval to run cleanupExpiredEntries every 60 seconds
    // - cleanupExpiredEntries() should loop through all cache entries
    // - Remove entries where Date.now() > cached.expiry
    // - Count how many entries were removed
    // - Update stats.deletions counter
    // - Log cleanup results to console
    // - Update cache display after cleanup
    // Hint: The Solution file has the complete implementation

    startAutoCleanup() {
        // YOUR CODE HERE
        console.log('TODO: Implement automatic cache cleanup');
    }

    cleanupExpiredEntries() {
        // YOUR CODE HERE
        console.log('TODO: Implement cleanup logic for expired entries');
    }

    showMessage(message, type = 'info') {
        const safeType = (type || 'info');
        if (typeof console !== 'undefined' && console.log) {
            console.log(`[${String(safeType).toUpperCase()}] ${message}`);
        }

        let el = document.getElementById('statusMessage') || document.querySelector('.status-indicator');

        if (!el) {
            const header = document.querySelector('header');
            if (!header && !document.body) return;

            el = document.createElement('div');
            el.id = 'statusMessage';
            el.className = 'status-indicator';
            el.style.margin = '10px 0';
            el.style.padding = '10px';
            el.style.borderRadius = '4px';
            el.style.display = 'none';
            (header || document.body).appendChild(el);
        }

        const originalDisplay = el && el.style ? el.style.display : '';
        const originalText = el && typeof el.textContent === 'string' ? el.textContent : '';
        const originalClass = el && typeof el.className === 'string' ? el.className : '';

        if (el) {
            el.textContent = message;
            el.className = `status-indicator ${safeType}`;
            if (el.style) el.style.display = 'block';
        }

        setTimeout(() => {
            const current = document.getElementById('statusMessage') || document.querySelector('.status-indicator');
            if (!current) return;

            if (current.style && originalDisplay !== '') current.style.display = originalDisplay;
            current.textContent = originalText;
            current.className = originalClass;
        }, 3000);
    }

    async fetchPokemonData(pokemonName) {
        const cacheKey = `pokemon_${pokemonName.toLowerCase()}`;
        const statusElement = document.getElementById('dataStatus');
        const pokemonContainer = document.getElementById('pokemonDisplay');
        
        if (!statusElement || !pokemonContainer) {
            console.error('Required elements not found');
            return;
        }

        // Show loading state
        pokemonContainer.innerHTML = '<p>Loading...</p>';
        statusElement.textContent = '⏳ Loading...';
        statusElement.className = 'status loading';

        try {
            // Try to get from cache first
            const cachedData = this.getCache(cacheKey);
            if (cachedData) {
                displayPokemonData(cachedData, true);
                return;
            }

            // If not in cache, fetch from API
            const response = await fetch(`https://pokeapi.co/api/v2/pokemon/${pokemonName.toLowerCase()}`);
            if (!response.ok) {
                throw new Error('Pokemon not found');
            }
            
            const pokemonData = await response.json();
            
            // Process and cache the data
            const processedData = {
                name: pokemonData.name.charAt(0).toUpperCase() + pokemonData.name.slice(1),
                id: pokemonData.id,
                stats: pokemonData.stats.map(s => s.base_stat),
                statNames: pokemonData.stats.map(s => s.stat.name),
                types: pokemonData.types.map(t => t.type.name),
                sprite: pokemonData.sprites.front_default,
                height: pokemonData.height,
                weight: pokemonData.weight,
                timestamp: new Date().toISOString()
            };
            
            // Cache for 30 minutes
            this.setCache(cacheKey, processedData, 30 * 60 * 1000);
            displayPokemonData(processedData, false);
            
        } catch (error) {
            console.error('Failed to fetch Pokemon:', error);
            if (pokemonContainer) {
                pokemonContainer.innerHTML = `
                    <div class="error-message">
                        <p>❌ Error: ${error.message}</p>
                        <p>Please try another Pokemon name.</p>
                    </div>`;
            }
            if (statusElement) {
                statusElement.textContent = '❌ Error loading data';
                statusElement.className = 'status error';
            }
        }
    }
}

function displayPokemonData(data, isFromCache) {
    const statusElement = document.getElementById('dataStatus');
    const pokemonContainer = document.getElementById('pokemonDisplay');
    
    // Update status
    if (isFromCache) {
        statusElement.textContent = '⚡ Loaded from cache';
        statusElement.className = 'status cached';
    } else {
        statusElement.textContent = '🌐 Fresh data from API';
        statusElement.className = 'status fresh';
    }

    // Format the data
    const formattedName = data.name.charAt(0).toUpperCase() + data.name.slice(1);
    const formattedTypes = data.types.join(', ');
    
    // Create the display
    pokemonContainer.innerHTML = `
        <div class="pokemon-card">
            <div class="pokemon-header">
                <h2>"${formattedName}" <span class="pokemon-id">#${data.id}</span></h2>
                <div class="pokemon-types">
                    ${data.types.map(type => 
                        `<span class="type-badge type-${type}">${type}</span>`
                    ).join('')}
                </div>
            </div>
            
            <div class="pokemon-content">
                <div class="pokemon-image">
                    <img src="${data.sprite}" alt="${data.name}">
                </div>
                
                <div class="pokemon-stats">
                    <div class="stat-row">
                        <span class="stat-label">Height:</span>
                        <span class="stat-value">${data.height / 10}m</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-label">Weight:</span>
                        <span class="stat-value">${data.weight / 10}kg</span>
                    </div>
                    
                    <h4>Base Stats:</h4>
                    ${data.statNames.map((name, index) => `
                        <div class="stat-row">
                            <span class="stat-label">${name}:</span>
                            <div class="stat-bar-container">
                                <div class="stat-bar" style="width: ${(data.stats[index] / 255) * 100}%;">
                                    ${data.stats[index]}
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
            
            <div class="pokemon-footer">
                <small>Last updated: ${new Date(data.timestamp).toLocaleString()}</small>
            </div>
        </div>
    `;
}

// Global cache manager instance
let cacheManager;

document.addEventListener('DOMContentLoaded', () => {
    if (!document.getElementById('statusMessage')) {
        const el = document.createElement('div');
        el.id = 'statusMessage';
        el.className = 'status-indicator';
        el.style.margin = '10px 0';
        el.style.padding = '10px';
        el.style.borderRadius = '4px';
        el.style.display = 'none';
        const header = document.querySelector('header');
        (header || document.body).appendChild(el);
    }
    cacheManager = new CacheManager();

    // Initial cache expiry display
    document.getElementById('cacheExpiryDisplay').textContent = '5min';

    // Add event listener for Enter key in search input
    const searchInput = document.getElementById('pokemonSearch');
    if (searchInput) {
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                const searchTerm = searchInput.value.trim();
                if (searchTerm) {
                    fetchPokemonData(searchTerm);
                }
            }
        });
    }
});

// TESTING APPROACH: Cache Testing Strategies
// How would you test cache behavior across browser sessions?
// Consider: Cache poisoning, race conditions, storage persistence
// Research: Property-based testing for cache implementations

// TODO 4: Implement Advanced Cache Strategies (Hard - 90 min) 🚀
// STUDENT: Implement three different caching strategies
// This is an EXTENSION challenge for advanced students

// The CacheUtils object should contain three async functions:
// 1. cacheFirst - Returns cached data if available, otherwise fetches and caches
// 2. networkFirst - Tries network first, falls back to cache on error
// 3. staleWhileRevalidate - Returns cached data immediately, revalidates in background
//
// Success Criteria for each strategy:
// - cacheFirst:
//   - Check cache using cacheManager.getCache(key)
//   - If cache hit: return cached.data immediately
//   - If cache miss: call fetchFunction(), cache result, return data
//
// - networkFirst:
//   - Try to fetch fresh data using fetchFunction()
//   - Cache the fresh data if successful
//   - On error: check cache and return cached data if available
//   - Throw error only if both network and cache fail
//
// - staleWhileRevalidate:
//   - Check cache first
//   - If cached: return cached.data immediately AND revalidate in background
//   - Background revalidation: call fetchFunction() and update cache (async)
//   - If no cache: fetch fresh data and cache it
//
// Each function should accept: (key, fetchFunction, ttl = 300000)
// Hint: See the Solution file for complete implementation

const CacheUtils = {
    // YOUR CODE HERE
    cacheFirst: async (key, fetchFunction, ttl = 300000) => {
        console.log('TODO: Implement cache-first strategy');
        throw new Error('Not implemented');
    },

    networkFirst: async (key, fetchFunction, ttl = 300000) => {
        console.log('TODO: Implement network-first strategy');
        throw new Error('Not implemented');
    },

    staleWhileRevalidate: async (key, fetchFunction, ttl = 300000) => {
        console.log('TODO: Implement stale-while-revalidate strategy');
        throw new Error('Not implemented');
    }
};