class PopupController {
    constructor() {
        this.elements = {};
        this.currentFilters = {
            minRam: 0,
            maxRam: 999,
            minPrice: 0,
            maxPrice: 999,
            gpu: '',
            cpu: ''
        };
        this.init();
    }

    init() {
        this.bindElements();
        this.bindEvents();
        this.loadCurrentFilters();
        this.loadHiddenComputers();
    }

    bindElements() {
        this.elements = {
            minRam: document.getElementById('min-ram'),
            maxRam: document.getElementById('max-ram'),
            minPrice: document.getElementById('min-price'),
            maxPrice: document.getElementById('max-price'),
            gpuFilter: document.getElementById('gpu-filter'),
            cpuFilter: document.getElementById('cpu-filter'),
            applyBtn: document.getElementById('apply-btn'),
            resetBtn: document.getElementById('reset-btn'),
            hiddenToggle: document.getElementById('hidden-computers-toggle'),
            hiddenList: document.getElementById('hidden-computers-list'),
            hiddenContent: document.getElementById('hidden-computers-content'),
            hiddenCount: document.getElementById('hidden-count')
        };
    }

    bindEvents() {
        this.elements.applyBtn.addEventListener('click', () => this.applyFilters());
        this.elements.resetBtn.addEventListener('click', () => this.resetFilters());
        this.elements.hiddenToggle.addEventListener('click', () => this.toggleHiddenList());

        const inputElements = [
            this.elements.minRam,
            this.elements.maxRam,
            this.elements.minPrice,
            this.elements.maxPrice,
            this.elements.gpuFilter,
            this.elements.cpuFilter
        ];

        inputElements.forEach(element => {
            element.addEventListener('input', () => this.onInputChange());
            element.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.applyFilters();
                }
            });
        });


        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                window.close();
            }
        });
    }

    onInputChange() {
        this.updateApplyButtonState();
    }

    updateApplyButtonState() {
        const hasChanges = this.hasFilterChanges();
        this.elements.applyBtn.disabled = !hasChanges;
        this.elements.applyBtn.textContent = hasChanges ? 'Применить' : 'Применено';
    }

    hasFilterChanges() {
        const currentFormValues = this.getFormValues();
        return JSON.stringify(currentFormValues) !== JSON.stringify(this.currentFilters);
    }

    getFormValues() {
        return {
            minRam: parseInt(this.elements.minRam.value) || 0,
            maxRam: parseInt(this.elements.maxRam.value) || 999,
            minPrice: parseInt(this.elements.minPrice.value) || 0,
            maxPrice: parseInt(this.elements.maxPrice.value) || 999,
            gpu: this.elements.gpuFilter.value.trim(),
            cpu: this.elements.cpuFilter.value.trim()
        };
    }

    setFormValues(filters) {
        this.elements.minRam.value = filters.minRam || 0;
        this.elements.maxRam.value = filters.maxRam === 999 ? '' : filters.maxRam;
        this.elements.minPrice.value = filters.minPrice || 0;
        this.elements.maxPrice.value = filters.maxPrice === 999 ? '' : filters.maxPrice;
        this.elements.gpuFilter.value = filters.gpu || '';
        this.elements.cpuFilter.value = filters.cpu || '';
    }

    async loadCurrentFilters() {
        try {
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tabs[0] && tabs[0].url.includes('fogplay.mts.ru')) {
                const response = await chrome.tabs.sendMessage(tabs[0].id, { type: 'getFilters' });
                if (response && response.filters) {
                    this.currentFilters = response.filters;
                    this.setFormValues(this.currentFilters);
                }
            } else {
                this.showError('Откройте сайт fogplay.mts.ru для использования фильтра');
            }
        } catch (error) {
            console.error('Error loading filters:', error);
            this.showError('Ошибка подключения к странице. Обновите страницу и попробуйте снова.');
        }
        this.updateApplyButtonState();
    }

    async applyFilters() {
        const newFilters = this.getFormValues();
        
        if (!this.validateFilters(newFilters)) {
            return;
        }

        try {
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tabs[0]) {
                await chrome.tabs.sendMessage(tabs[0].id, {
                    type: 'updateFilters',
                    filters: newFilters
                });
                
                this.currentFilters = newFilters;
                this.updateApplyButtonState();
                this.showSuccess('Фильтры применены!');
            }
        } catch (error) {
            console.error('Error applying filters:', error);
            this.showError('Ошибка применения фильтров');
        }
    }

    validateFilters(filters) {
        if (filters.minRam > filters.maxRam) {
            this.showError('Минимальное значение ОЗУ не может быть больше максимального');
            return false;
        }
        
        if (filters.minPrice > filters.maxPrice) {
            this.showError('Минимальная цена не может быть больше максимальной');
            return false;
        }
        
        return true;
    }

    async resetFilters() {
        const defaultFilters = {
            minRam: 0,
            maxRam: 999,
            minPrice: 0,
            maxPrice: 999,
            gpu: '',
            cpu: ''
        };

        this.setFormValues(defaultFilters);
        await this.applyFilters();
        this.showSuccess('Фильтры сброшены!');
    }


    showError(message) {
        this.showMessage(message, 'error');
    }

    showSuccess(message) {
        this.showMessage(message, 'success');
    }

    showMessage(message, type) {
        const existingMessage = document.querySelector('.message');
        if (existingMessage) {
            existingMessage.remove();
        }

        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}`;
        messageDiv.textContent = message;
        
        document.querySelector('.container').insertBefore(messageDiv, document.querySelector('main'));
        
        setTimeout(() => {
            if (messageDiv.parentNode) {
                messageDiv.remove();
            }
        }, 3000);
    }

    async loadHiddenComputers() {
        try {
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tabs[0] && tabs[0].url.includes('fogplay.mts.ru')) {
                const response = await chrome.tabs.sendMessage(tabs[0].id, { type: 'getHiddenComputers' });
                if (response && response.hiddenComputers) {
                    this.updateHiddenComputersList(response.hiddenComputers);
                }
            }
        } catch (error) {
            console.error('Error loading hidden computers:', error);
        }
    }

    updateHiddenComputersList(hiddenComputers) {
        this.elements.hiddenCount.textContent = hiddenComputers.length;
        
        if (hiddenComputers.length === 0) {
            this.elements.hiddenContent.innerHTML = '<p class="empty-message">Нет скрытых компьютеров</p>';
        } else {
            this.elements.hiddenContent.innerHTML = hiddenComputers
                .map(computerName => `
                    <div class="hidden-computer-item">
                        <span class="computer-name">${computerName}</span>
                        <button class="btn-show" data-computer="${computerName}">Показать</button>
                    </div>
                `).join('');
            
            // Добавляем обработчики для кнопок "Показать"
            this.elements.hiddenContent.querySelectorAll('.btn-show').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    const computerName = e.target.dataset.computer;
                    this.showComputer(computerName);
                });
            });
        }
    }

    toggleHiddenList() {
        const isVisible = this.elements.hiddenList.style.display !== 'none';
        this.elements.hiddenList.style.display = isVisible ? 'none' : 'block';
        
        const arrow = this.elements.hiddenToggle.querySelector('.arrow');
        arrow.textContent = isVisible ? '▼' : '▲';
        
        if (!isVisible) {
            this.loadHiddenComputers(); // Обновляем список при открытии
        }
    }

    async showComputer(computerName) {
        try {
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tabs[0]) {
                await chrome.tabs.sendMessage(tabs[0].id, {
                    type: 'showComputer',
                    computerName: computerName
                });
                
                // Обновляем список
                this.loadHiddenComputers();
                this.showSuccess(`Компьютер "${computerName}" снова отображается`);
            }
        } catch (error) {
            console.error('Error showing computer:', error);
            this.showError('Ошибка при показе компьютера');
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new PopupController();
});