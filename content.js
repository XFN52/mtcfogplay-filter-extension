class FogplayFilter {
    constructor() {
        this.cards = [];
        this.filters = {
            minRam: 0,
            maxRam: 999,
            minPrice: 0,
            maxPrice: 999,
            gpu: '',
            cpu: ''
        };
        this.hiddenComputers = new Set();
        this.init();
    }

    init() {
        this.loadFilters();
        this.loadHiddenComputers();
        this.scanCards();
        this.setupMessageListener();
        
        const observer = new MutationObserver(() => {
            this.scanCards();
            this.applyFilters();
        });
        
        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    scanCards() {
        this.cards = Array.from(document.querySelectorAll('.card.card-outside'))
            .map(card => this.parseCard(card))
            .filter(card => card !== null);
        
        // Добавляем кнопки скрытия на все карточки
        this.cards.forEach(card => {
            this.addHideButtonToCard(card.element, card.title);
        });
    }

    parseCard(cardElement) {
        try {
            const title = cardElement.querySelector('.card__title')?.textContent?.trim() || '';
            
            const ramElement = cardElement.querySelector('.card__system__item:nth-child(3) .card__system__value');
            const ram = ramElement ? parseInt(ramElement.textContent.match(/(\d+)\s*Gb/)?.[1] || '0') : 0;
            
            const priceElement = cardElement.querySelector('.card__price');
            const price = priceElement ? parseFloat(priceElement.textContent.match(/(\d+)/)?.[1] || '0') : 0;
            
            const gpuElement = cardElement.querySelector('.card__system__value-gpu');
            const gpu = gpuElement ? gpuElement.textContent.trim() : '';
            
            const cpuElement = cardElement.querySelector('.card__system__item:nth-child(1) .card__system__value');
            const cpu = cpuElement ? cpuElement.textContent.trim() : '';
            
            const isAvailable = !cardElement.classList.contains('card--disabled') && 
                               cardElement.querySelector('.button.js-play') !== null;

            return {
                element: cardElement,
                title,
                ram,
                price,
                gpu,
                cpu,
                isAvailable
            };
        } catch (error) {
            console.error('Error parsing card:', error);
            return null;
        }
    }

    applyFilters() {
        this.cards.forEach(card => {
            const shouldShow = this.shouldShowCard(card);
            if (shouldShow) {
                card.element.style.removeProperty('display');
                card.element.classList.remove('fogplay-filter-hidden');
            } else {
                card.element.style.display = 'none';
                card.element.classList.add('fogplay-filter-hidden');
            }
        });
    }

    shouldShowCard(card) {
        // Всегда скрывать недоступные компьютеры
        if (!card.isAvailable) return false;
        
        // Скрывать компьютеры из списка скрытых
        if (this.hiddenComputers.has(card.title)) return false;
        
        if (card.ram < this.filters.minRam || card.ram > this.filters.maxRam) return false;
        if (card.price < this.filters.minPrice || card.price > this.filters.maxPrice) return false;
        
        if (this.filters.gpu && !card.gpu.toLowerCase().includes(this.filters.gpu.toLowerCase())) return false;
        if (this.filters.cpu && !card.cpu.toLowerCase().includes(this.filters.cpu.toLowerCase())) return false;
        
        return true;
    }

    updateFilters(newFilters) {
        Object.assign(this.filters, newFilters);
        this.saveFilters();
        this.applyFilters();
    }

    saveFilters() {
        chrome.storage.local.set({ fogplayFilters: this.filters });
    }

    loadFilters() {
        chrome.storage.local.get('fogplayFilters', (result) => {
            if (result.fogplayFilters) {
                Object.assign(this.filters, result.fogplayFilters);
                this.applyFilters();
            }
        });
    }

    setupMessageListener() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.type === 'getFilters') {
                sendResponse({ filters: this.filters });
            } else if (message.type === 'updateFilters') {
                this.updateFilters(message.filters);
                sendResponse({ success: true });
            } else if (message.type === 'hideComputer') {
                this.hideComputer(message.computerName);
                sendResponse({ success: true });
            } else if (message.type === 'showComputer') {
                this.showComputer(message.computerName);
                sendResponse({ success: true });
            } else if (message.type === 'getHiddenComputers') {
                sendResponse({ hiddenComputers: Array.from(this.hiddenComputers) });
            }
            return true;
        });
    }

    resetFilters() {
        this.filters = {
            minRam: 0,
            maxRam: 999,
            minPrice: 0,
            maxPrice: 999,
            gpu: '',
            cpu: ''
        };
        this.saveFilters();
        this.applyFilters();
    }

    loadHiddenComputers() {
        chrome.storage.local.get('fogplayHiddenComputers', (result) => {
            if (result.fogplayHiddenComputers) {
                this.hiddenComputers = new Set(result.fogplayHiddenComputers);
                this.applyFilters();
            }
        });
    }

    saveHiddenComputers() {
        chrome.storage.local.set({ 
            fogplayHiddenComputers: Array.from(this.hiddenComputers) 
        });
    }

    hideComputer(computerName) {
        this.hiddenComputers.add(computerName);
        this.saveHiddenComputers();
        this.applyFilters();
    }

    showComputer(computerName) {
        this.hiddenComputers.delete(computerName);
        this.saveHiddenComputers();
        this.applyFilters();
    }

    addHideButtonToCard(cardElement, computerName) {
        if (cardElement.querySelector('.fogplay-hide-btn')) return;

        const hideBtn = document.createElement('button');
        hideBtn.className = 'fogplay-hide-btn';
        hideBtn.innerHTML = '✕';
        hideBtn.title = 'Скрыть этот компьютер';
        hideBtn.style.cssText = `
            position: absolute;
            top: 8px;
            right: 8px;
            width: 24px;
            height: 24px;
            border: none;
            background: rgba(0, 0, 0, 0.7);
            color: white;
            border-radius: 50%;
            cursor: pointer;
            font-size: 12px;
            z-index: 10;
            transition: all 0.2s ease;
        `;

        hideBtn.addEventListener('mouseenter', () => {
            hideBtn.style.background = 'rgba(255, 0, 0, 0.8)';
        });

        hideBtn.addEventListener('mouseleave', () => {
            hideBtn.style.background = 'rgba(0, 0, 0, 0.7)';
        });

        hideBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.hideComputer(computerName);
        });

        cardElement.style.position = 'relative';
        cardElement.appendChild(hideBtn);
    }
}

if (window.location.hostname === 'fogplay.mts.ru') {
    const filter = new FogplayFilter();
    window.fogplayFilter = filter;
}