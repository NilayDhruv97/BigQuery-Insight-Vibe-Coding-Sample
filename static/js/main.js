// ==========================================================================
// STATE MANAGEMENT
// ==========================================================================
let state = {
    feedTitle: "BigQuery - Release Notes",
    lastUpdated: "",
    rawEntries: [], // Grouped by date
    rawItems: [],   // Individual release items
    filteredItems: [],
    
    // Filters & UI State
    activeCategory: "all",
    searchQuery: "",
    viewMode: "timeline", // 'timeline' or 'grid'
    sortOrder: "desc",    // 'desc' (newest first) or 'asc' (oldest first)
    
    // Bookmarks
    bookmarks: []
};

// ==========================================================================
// DOM ELEMENTS
// ==========================================================================
const elements = {
    feedContainer: document.getElementById('releases-feed-container'),
    statsContainer: document.getElementById('stats-container'),
    categoryFilters: document.getElementById('category-filters'),
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    refreshBtn: document.getElementById('refresh-btn'),
    feedLastUpdated: document.getElementById('feed-last-updated'),
    
    // View Selectors
    viewTimelineBtn: document.getElementById('view-timeline-btn'),
    viewGridBtn: document.getElementById('view-grid-btn'),
    sortSelect: document.getElementById('sort-select'),
    
    // Bookmarks
    bookmarksContainer: document.getElementById('bookmarks-container'),
    bookmarkCount: document.getElementById('bookmark-count'),
    
    // Modal
    modal: document.getElementById('item-modal'),
    modalCloseBtn: document.getElementById('modal-close-btn'),
    modalBadge: document.getElementById('modal-item-badge'),
    modalDate: document.getElementById('modal-item-date'),
    modalDescription: document.getElementById('modal-item-description'),
    modalCopyMd: document.getElementById('modal-copy-md'),
    modalOpenOriginal: document.getElementById('modal-open-original'),
    
    // Theme
    themeToggle: document.getElementById('theme-toggle'),
    themeMoon: document.getElementById('theme-moon'),
    themeSun: document.getElementById('theme-sun'),
    
    // Toast
    toast: document.getElementById('toast'),
    toastMessage: document.getElementById('toast-message')
};

// ==========================================================================
// INITIALIZATION
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    loadBookmarks();
    fetchData();
    setupEventListeners();
});

// ==========================================================================
// THEME MANAGEMENT
// ==========================================================================
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        elements.themeMoon.style.display = 'none';
        elements.themeSun.style.display = 'block';
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        elements.themeMoon.style.display = 'block';
        elements.themeSun.style.display = 'none';
    }
}

function toggleTheme() {
    if (document.body.classList.contains('dark-theme')) {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        elements.themeMoon.style.display = 'none';
        elements.themeSun.style.display = 'block';
        localStorage.setItem('theme', 'light');
        showToast("Switched to Light Mode");
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        elements.themeMoon.style.display = 'block';
        elements.themeSun.style.display = 'none';
        localStorage.setItem('theme', 'dark');
        showToast("Switched to Dark Mode");
    }
}

// ==========================================================================
// DATA ACQUISITION & PROCESSING
// ==========================================================================
async function fetchData(forceRefresh = false) {
    try {
        setLoadingState(true);
        
        const url = `/api/releases${forceRefresh ? '?force_refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.error) {
            throw new Error(data.error);
        }
        
        // Populate state
        state.feedTitle = data.feed_title;
        state.lastUpdated = data.last_updated;
        state.rawEntries = data.entries || [];
        state.rawItems = data.items || [];
        
        if (data.warning) {
            showToast(data.warning, 5000);
        }
        
        // Update updated time indicator
        updateLastUpdatedTime();
        
        // Calculate & display stats
        renderStats(data.stats);
        
        // Create category filter buttons
        renderCategoryFilters(data.stats.categories);
        
        // Apply filters & render notes
        filterAndRender();
        
    } catch (error) {
        console.error("Fetch error:", error);
        renderErrorState(error.message);
    } finally {
        setLoadingState(false);
    }
}

function updateLastUpdatedTime() {
    if (state.lastUpdated) {
        const date = new Date(state.lastUpdated);
        const formatted = date.toLocaleString(undefined, { 
            month: 'short', 
            day: 'numeric', 
            hour: '2-digit', 
            minute: '2-digit' 
        });
        elements.feedLastUpdated.textContent = `Last updated: ${formatted}`;
    } else {
        elements.feedLastUpdated.textContent = "Updates loaded";
    }
}

function setLoadingState(isLoading) {
    const icon = elements.refreshBtn.querySelector('svg');
    if (isLoading) {
        if (icon) icon.classList.add('spinning');
        
        // Render skeletons in feed container
        elements.feedContainer.innerHTML = `
            <div class="timeline-loading-skeleton">
                <div class="skeleton-entry">
                    <div class="skeleton-date"></div>
                    <div class="skeleton-card glass"></div>
                </div>
                <div class="skeleton-entry">
                    <div class="skeleton-date"></div>
                    <div class="skeleton-card glass"></div>
                </div>
                <div class="skeleton-entry">
                    <div class="skeleton-date"></div>
                    <div class="skeleton-card glass"></div>
                </div>
            </div>
        `;
    } else {
        if (icon) icon.classList.remove('spinning');
    }
}

function renderErrorState(message) {
    elements.feedContainer.innerHTML = `
        <div class="stat-card glass" style="grid-column: 1/-1; padding: 3rem; flex-direction: column; text-align: center; gap: 1rem;">
            <div class="stat-icon" style="color: var(--color-issue-text); width: 64px; height: 64px; background: var(--color-issue-bg); border-color: var(--color-issue-border);">
                <svg viewBox="0 0 24 24" width="32" height="32" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
            </div>
            <h3 style="font-family: 'Outfit'; font-size: 1.5rem;">Connection Error</h3>
            <p style="color: var(--text-secondary); max-width: 500px;">${message || "We encountered an issue connecting to the BigQuery Release Notes feed."}</p>
            <button id="retry-btn" class="modal-action-btn" style="background: linear-gradient(135deg, var(--accent-purple), var(--accent-blue)); border: none; color: white; margin-top: 1rem;">
                Try Again
            </button>
        </div>
    `;
    
    document.getElementById('retry-btn')?.addEventListener('click', () => fetchData(true));
}

// ==========================================================================
// RENDER STATS & FILTERS
// ==========================================================================
function renderStats(stats) {
    if (!stats) return;
    
    const categories = stats.categories || {};
    const features = categories["Feature"] || 0;
    const issues = categories["Issue"] || 0;
    const deprecations = categories["Deprecation"] || 0;
    
    elements.statsContainer.innerHTML = `
        <div class="stat-card glass">
            <div class="stat-icon">
                <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
            </div>
            <div class="stat-info">
                <span class="stat-value">${stats.total_days || 0}</span>
                <span class="stat-label">Days Logged</span>
            </div>
        </div>
        <div class="stat-card glass">
            <div class="stat-icon">
                <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                </svg>
            </div>
            <div class="stat-info">
                <span class="stat-value">${features}</span>
                <span class="stat-label">Features Added</span>
            </div>
        </div>
        <div class="stat-card glass">
            <div class="stat-icon">
                <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                    <line x1="12" y1="9" x2="12" y2="13"></line>
                    <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
            </div>
            <div class="stat-info">
                <span class="stat-value">${issues}</span>
                <span class="stat-label">Known Issues</span>
            </div>
        </div>
        <div class="stat-card glass">
            <div class="stat-icon">
                <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="8" y1="12" x2="16" y2="12"></line>
                </svg>
            </div>
            <div class="stat-info">
                <span class="stat-value">${deprecations}</span>
                <span class="stat-label">Deprecations</span>
            </div>
        </div>
    `;
}

function renderCategoryFilters(categories) {
    if (!categories) return;
    
    // Start with "All" filter
    let html = `
        <button class="filter-chip ${state.activeCategory === 'all' ? 'active' : ''}" data-category="all">
            All Releases <span class="count">${state.rawItems.length}</span>
        </button>
    `;
    
    // Add other categories
    Object.entries(categories).forEach(([name, count]) => {
        html += `
            <button class="filter-chip ${state.activeCategory === name.toLowerCase() ? 'active' : ''}" data-category="${name.toLowerCase()}">
                ${name} <span class="count">${count}</span>
            </button>
        `;
    });
    
    elements.categoryFilters.innerHTML = html;
    
    // Attach event listeners to new filter buttons
    elements.categoryFilters.querySelectorAll('.filter-chip').forEach(button => {
        button.addEventListener('click', (e) => {
            const target = e.currentTarget;
            elements.categoryFilters.querySelectorAll('.filter-chip').forEach(b => b.classList.remove('active'));
            target.classList.add('active');
            
            state.activeCategory = target.dataset.category;
            filterAndRender();
        });
    });
}

// ==========================================================================
// SEARCH, FILTER, AND SORT LOGIC
// ==========================================================================
function filterAndRender() {
    const searchVal = state.searchQuery.toLowerCase().trim();
    const activeCat = state.activeCategory;
    
    // 1. Filter items
    state.filteredItems = state.rawItems.filter(item => {
        // Category Filter
        if (activeCat !== 'all' && item.type.toLowerCase() !== activeCat) {
            return false;
        }
        
        // Search Filter
        if (searchVal) {
            const descLower = item.description.toLowerCase();
            const dateLower = item.date.toLowerCase();
            const typeLower = item.type.toLowerCase();
            
            return descLower.includes(searchVal) || 
                   dateLower.includes(searchVal) || 
                   typeLower.includes(searchVal);
        }
        
        return true;
    });
    
    // 2. Sort items
    state.filteredItems.sort((a, b) => {
        // Parse date strings to timestamps
        const timeA = new Date(a.updated || a.date).getTime();
        const timeB = new Date(b.updated || b.date).getTime();
        
        if (state.sortOrder === 'desc') {
            return timeB - timeA;
        } else {
            return timeA - timeB;
        }
    });
    
    // 3. Render feed
    renderFeed();
}

// ==========================================================================
// RENDER RELEASES FEED
// ==========================================================================
function renderFeed() {
    if (state.filteredItems.length === 0) {
        elements.feedContainer.innerHTML = `
            <div class="stat-card glass" style="grid-column: 1/-1; padding: 4rem; flex-direction: column; text-align: center; gap: 1rem;">
                <div class="stat-icon" style="width: 56px; height: 56px; margin: 0 auto;">
                    <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                </div>
                <h3 style="font-family: 'Outfit'; font-size: 1.25rem;">No release notes found</h3>
                <p style="color: var(--text-secondary);">Try adjusting your filters or clearing your search term.</p>
                ${state.searchQuery ? `<button id="clear-search-link" style="background: none; border: none; color: var(--accent-blue); font-weight: 600; cursor: pointer; text-decoration: underline;">Clear Search</button>` : ''}
            </div>
        `;
        document.getElementById('clear-search-link')?.addEventListener('click', () => {
            elements.searchInput.value = '';
            elements.clearSearchBtn.style.display = 'none';
            state.searchQuery = '';
            filterAndRender();
        });
        return;
    }
    
    if (state.viewMode === 'grid') {
        elements.feedContainer.className = "releases-feed grid-view";
        renderGridView();
    } else {
        elements.feedContainer.className = "releases-feed";
        renderTimelineView();
    }
    
    // Attach details click & bookmark click events
    attachReleaseCardEvents();
}

function renderTimelineView() {
    // Group filtered items by date
    const groups = {};
    state.filteredItems.forEach(item => {
        if (!groups[item.date]) {
            groups[item.date] = [];
        }
        groups[item.date].push(item);
    });
    
    // Generate HTML for timeline groups
    let html = '';
    
    // Iterating dates in sorted order
    const sortedDates = Object.keys(groups);
    
    sortedDates.forEach(date => {
        const items = groups[date];
        
        html += `
            <div class="timeline-group">
                <div class="timeline-date-marker">
                    <div class="timeline-node"></div>
                    <span class="timeline-date-text">${date}</span>
                </div>
                <div class="timeline-cards">
                    ${items.map(item => getReleaseCardHtml(item)).join('')}
                </div>
            </div>
        `;
    });
    
    elements.feedContainer.innerHTML = html;
}

function renderGridView() {
    let html = '<div class="timeline-group"><div class="timeline-cards">';
    html += state.filteredItems.map(item => getReleaseCardHtml(item)).join('');
    html += '</div></div>';
    elements.feedContainer.innerHTML = html;
}

function getReleaseCardHtml(item) {
    const isBookmarked = isItemBookmarked(item.id);
    const categoryClass = item.type.toLowerCase();
    
    // Highlight matching search terms safely
    const highlightedDesc = highlightText(item.description, state.searchQuery);
    
    return `
        <div class="release-card glass" data-id="${item.id}">
            <div class="card-header">
                <div class="card-meta">
                    <span class="category-tag ${categoryClass}">${item.type}</span>
                    <span class="card-date">${item.date}</span>
                </div>
                <div class="card-actions">
                    <button class="card-action-btn bookmark-btn ${isBookmarked ? 'bookmarked' : ''}" data-id="${item.id}" title="${isBookmarked ? 'Remove Bookmark' : 'Bookmark this release'}">
                        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="${isBookmarked ? 'currentColor' : 'none'}" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
                        </svg>
                    </button>
                    <button class="card-action-btn share-btn" data-id="${item.id}" title="Copy markdown snippet">
                        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
                            <rect x="8" y="2" width="8" height="4" rx="1" ry="1"></rect>
                        </svg>
                    </button>
                </div>
            </div>
            <div class="card-content">
                ${highlightedDesc}
            </div>
        </div>
    `;
}

// Highlight matching query helper without breaking HTML
function highlightText(text, search) {
    if (!search) return text;
    
    try {
        const escapedSearch = search.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
        const regex = new RegExp(`(${escapedSearch})`, 'gi');
        
        // Parse the text into elements, find text nodes, and highlight them
        const parser = new DOMParser();
        const doc = parser.parseFromString(`<div>${text}</div>`, 'text/html');
        const root = doc.body.firstChild;
        
        const walkAndHighlight = (node) => {
            if (node.nodeType === Node.TEXT_NODE) {
                const nodeVal = node.nodeValue;
                if (nodeVal && nodeVal.toLowerCase().includes(search.toLowerCase())) {
                    const temp = document.createElement('span');
                    temp.innerHTML = nodeVal.replace(regex, '<mark class="highlight">$1</mark>');
                    node.parentNode.replaceChild(temp, node);
                }
            } else if (node.nodeType === Node.ELEMENT_NODE && node.tagName !== 'A' && node.tagName !== 'CODE') {
                // Avoid highlighting within href attributes, link elements or code syntax blocks
                const children = Array.from(node.childNodes);
                children.forEach(walkAndHighlight);
            }
        };
        
        Array.from(root.childNodes).forEach(walkAndHighlight);
        return root.innerHTML;
    } catch (e) {
        console.error("Highlighting failed: ", e);
        return text; // Safe fallback on error
    }
}

// ==========================================================================
// BOOKMARKS MANAGEMENT
// ==========================================================================
function loadBookmarks() {
    try {
        const saved = localStorage.getItem('bq_bookmarks');
        state.bookmarks = saved ? JSON.parse(saved) : [];
    } catch (e) {
        state.bookmarks = [];
    }
    updateBookmarksSidebar();
}

function saveBookmarks() {
    localStorage.setItem('bq_bookmarks', JSON.stringify(state.bookmarks));
    updateBookmarksSidebar();
}

function isItemBookmarked(id) {
    return state.bookmarks.some(b => b.id === id);
}

function toggleBookmark(id) {
    const isBookmarked = isItemBookmarked(id);
    
    if (isBookmarked) {
        state.bookmarks = state.bookmarks.filter(b => b.id !== id);
        showToast("Removed from bookmarks");
    } else {
        const item = state.rawItems.find(i => i.id === id);
        if (item) {
            state.bookmarks.push(item);
            showToast("Added to bookmarks");
        }
    }
    
    saveBookmarks();
    
    // Toggle active state in UI elements on screen
    document.querySelectorAll(`.bookmark-btn[data-id="${id}"]`).forEach(btn => {
        btn.classList.toggle('bookmarked');
        const svg = btn.querySelector('svg');
        if (svg) {
            svg.setAttribute('fill', !isBookmarked ? 'currentColor' : 'none');
        }
    });
}

function updateBookmarksSidebar() {
    elements.bookmarkCount.textContent = state.bookmarks.length;
    
    if (state.bookmarks.length === 0) {
        elements.bookmarksContainer.innerHTML = `
            <p class="empty-state">No bookmarks saved yet. Click the bookmark icon on any release to save it.</p>
        `;
        return;
    }
    
    let html = '';
    state.bookmarks.forEach(item => {
        const categoryClass = item.type.toLowerCase();
        html += `
            <div class="bookmark-item" data-id="${item.id}">
                <div class="bookmark-item-text">
                    <span class="bookmark-item-date">${item.date}</span>
                    <span class="bookmark-item-title">[${item.type}]</span>
                    <span style="font-size: 0.8rem; color: var(--text-secondary); display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                        ${cleanHTMLText(item.description)}
                    </span>
                </div>
                <button class="remove-bookmark" data-id="${item.id}" title="Remove Bookmark">&times;</button>
            </div>
        `;
    });
    
    elements.bookmarksContainer.innerHTML = html;
    
    // Attach event listeners to sidebar items
    elements.bookmarksContainer.querySelectorAll('.bookmark-item').forEach(el => {
        el.addEventListener('click', (e) => {
            // Check if user clicked remove button
            if (e.target.classList.contains('remove-bookmark')) {
                e.stopPropagation();
                toggleBookmark(e.target.dataset.id);
                return;
            }
            
            const itemId = el.dataset.id;
            const item = state.rawItems.find(i => i.id === itemId);
            if (item) {
                openModal(item);
            }
        });
    });
}

function cleanHTMLText(html) {
    const temp = document.createElement('div');
    temp.innerHTML = html;
    return temp.textContent || temp.innerText || "";
}

// ==========================================================================
// DETAILS MODAL & COPY ACTIONS
// ==========================================================================
function openModal(item) {
    elements.modalBadge.className = `item-badge ${item.type.toLowerCase()}`;
    elements.modalBadge.textContent = item.type;
    elements.modalDate.textContent = item.date;
    elements.modalDescription.innerHTML = item.description;
    
    elements.modalOpenOriginal.href = item.link;
    
    // Set copy listener for this specific item
    elements.modalCopyMd.onclick = () => {
        copyMarkdownToClipboard(item);
    };
    
    elements.modal.style.display = 'flex';
    document.body.style.overflow = 'hidden'; // Lock scroll
}

function closeModal() {
    elements.modal.style.display = 'none';
    document.body.style.overflow = ''; // Unlock scroll
}

function convertToMarkdown(item) {
    let desc = item.description;
    
    // Standard replacements:
    // Links: <a href="url">Text</a> -> [Text](url)
    desc = desc.replace(/<a\s+(?:[^>]*?\s+)?href="([^"]*)"[^>]*>(.*?)<\/a>/g, '[$2]($1)');
    // Code block: <code>text</code> -> `text`
    desc = desc.replace(/<code>(.*?)<\/code>/g, '`$1`');
    // Lists: <ul>/</ul> remove, <li>text</li> -> - text\n
    desc = desc.replace(/<ul>/g, '').replace(/<\/ul>/g, '\n');
    desc = desc.replace(/<li>(.*?)<\/li>/g, '- $1\n');
    desc = desc.replace(/<\/li>/g, '');
    // Paragraphs: <p>/</p> replace with newlines
    desc = desc.replace(/<p>/g, '').replace(/<\/p>/g, '\n\n');
    // Remove residual tags
    desc = desc.replace(/<[^>]*>/g, '');
    
    // Trim and decode HTML entities
    const decoder = document.createElement('textarea');
    decoder.innerHTML = desc.trim();
    const cleanDesc = decoder.value;
    
    return `### [${item.type}] - ${item.date}\n\n${cleanDesc}\n\n*Source: [Google Cloud Release Notes](${item.link})*`;
}

function copyMarkdownToClipboard(item) {
    const md = convertToMarkdown(item);
    navigator.clipboard.writeText(md).then(() => {
        showToast("Markdown copied to clipboard!");
    }).catch(err => {
        console.error("Clipboard copy failed: ", err);
        // Fallback for browsers that don't support writeText
        const textarea = document.createElement('textarea');
        textarea.value = md;
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            showToast("Markdown copied to clipboard!");
        } catch (e) {
            showToast("Failed to copy markdown", 3000);
        }
        document.body.removeChild(textarea);
    });
}

function showToast(message, duration = 3000) {
    elements.toastMessage.textContent = message;
    elements.toast.style.display = 'flex';
    
    // Reset timer
    if (elements.toastTimeout) {
        clearTimeout(elements.toastTimeout);
    }
    
    elements.toastTimeout = setTimeout(() => {
        elements.toast.style.display = 'none';
    }, duration);
}

// ==========================================================================
// EVENT LISTENERS & BINDINGS
// ==========================================================================
function setupEventListeners() {
    // Refresh feed
    elements.refreshBtn.addEventListener('click', () => {
        fetchData(true);
        showToast("Refreshing BigQuery release notes...");
    });
    
    // Theme Toggle
    elements.themeToggle.addEventListener('click', toggleTheme);
    
    // Search Box Input
    elements.searchInput.addEventListener('input', (e) => {
        const val = e.target.value;
        state.searchQuery = val;
        
        if (val.trim()) {
            elements.clearSearchBtn.style.display = 'block';
        } else {
            elements.clearSearchBtn.style.display = 'none';
        }
        
        filterAndRender();
    });
    
    // Clear Search Input
    elements.clearSearchBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        elements.clearSearchBtn.style.display = 'none';
        state.searchQuery = '';
        filterAndRender();
    });
    
    // View mode selectors
    elements.viewTimelineBtn.addEventListener('click', () => {
        if (state.viewMode !== 'timeline') {
            state.viewMode = 'timeline';
            elements.viewTimelineBtn.classList.add('active');
            elements.viewGridBtn.classList.remove('active');
            renderFeed();
        }
    });
    
    elements.viewGridBtn.addEventListener('click', () => {
        if (state.viewMode !== 'grid') {
            state.viewMode = 'grid';
            elements.viewGridBtn.classList.add('active');
            elements.viewTimelineBtn.classList.remove('active');
            renderFeed();
        }
    });
    
    // Sort ordering select
    elements.sortSelect.addEventListener('change', (e) => {
        state.sortOrder = e.target.value;
        filterAndRender();
    });
    
    // Modal controls
    elements.modalCloseBtn.addEventListener('click', closeModal);
    elements.modal.addEventListener('click', (e) => {
        if (e.target === elements.modal) {
            closeModal();
        }
    });
    
    // Escape key closes modal
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && elements.modal.style.display === 'flex') {
            closeModal();
        }
    });
}

function attachReleaseCardEvents() {
    // Open modal on card click
    elements.feedContainer.querySelectorAll('.release-card').forEach(card => {
        card.addEventListener('click', (e) => {
            // If the user clicked bookmark or copy button, ignore card click
            if (e.target.closest('.card-action-btn')) {
                return;
            }
            
            const itemId = card.dataset.id;
            const item = state.rawItems.find(i => i.id === itemId);
            if (item) {
                openModal(item);
            }
        });
    });
    
    // Bookmark click event
    elements.feedContainer.querySelectorAll('.bookmark-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const itemId = btn.dataset.id;
            toggleBookmark(itemId);
        });
    });
    
    // Markdown Share click event
    elements.feedContainer.querySelectorAll('.share-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const itemId = btn.dataset.id;
            const item = state.rawItems.find(i => i.id === itemId);
            if (item) {
                copyMarkdownToClipboard(item);
            }
        });
    });
}
