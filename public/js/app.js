const API_BASE = '/api';

// Переменные для управления слайдами и записями
let currentSlide = 0;
const totalSlides = 8;
const swiper = document.getElementById('swipes');
const main = document.getElementById('main');
let selectedDate = '';
let selectedTime = '';
let currentBookingStep = 1;
let bookingData = {};

// Данные пользователя Telegram
let userChatId = null;
let userData = null;

/* ========== ИНИЦИАЛИЗАЦИЯ TELEGRAM WEB APP ========== */
function initTelegramWebApp() {
    if (window.Telegram && window.Telegram.WebApp) {
        const tg = window.Telegram.WebApp;
        
        // Получаем данные пользователя
        userData = tg.initDataUnsafe?.user;
        if (userData) {
            userChatId = userData.id;
            console.log('User Chat ID:', userChatId);
            
            // Сохраняем для использования
            localStorage.setItem('userChatId', userChatId);
            localStorage.setItem('userData', JSON.stringify(userData));
            
            // Заполняем данные пользователя
            fillUserData(userData);
        }
        
        // Настройки Web App
        tg.expand(); // Раскрываем на весь экран
        tg.enableClosingConfirmation(); // Подтверждение закрытия
        tg.setHeaderColor('#0A0A0A'); // Цвет заголовка
        tg.setBackgroundColor('#0A0A0A'); // Цвет фона
        
        // Кнопка "Назад" в Telegram
        tg.BackButton.onClick(() => {
            if (currentSlide > 0) {
                currentSlide--;
                updateSwiper();
                updateProgressBar();
            }
        });
        
    } else {
        // Если не в Telegram, пробуем получить сохраненные данные
        const savedChatId = localStorage.getItem('userChatId');
        const savedUserData = localStorage.getItem('userData');
        
        if (savedChatId) userChatId = savedChatId;
        if (savedUserData) userData = JSON.parse(savedUserData);
    }
}

// Заполнение данных пользователя в форме
function fillUserData(user) {
    const nameInput = document.getElementById('clientName');
    const emailInput = document.getElementById('clientEmail');
    
    if (nameInput && !nameInput.value) {
        const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ');
        if (fullName) nameInput.value = fullName;
    }
    
    if (user.username && emailInput && !emailInput.value) {
        emailInput.value = `${user.username}@telegram`;
    }
}

/* ========== УПРАВЛЕНИЕ СЛАЙДАМИ ========== */
function nextSlide() {
    if (currentSlide < totalSlides - 1) {
        currentSlide++;
        updateSwiper();
        updateProgressBar();
        updateBackButton();
    }
}

function updateSwiper() {
    swiper.style.transform = `translateX(-${currentSlide * 100}vw)`;
}

function updateProgressBar() {
    const progress = ((currentSlide + 1) / totalSlides) * 100;
    document.querySelectorAll('.progress-bar').forEach(bar => {
        bar.style.width = `${progress}%`;
    });
}

function updateBackButton() {
    if (window.Telegram && window.Telegram.WebApp) {
        const tg = window.Telegram.WebApp;
        if (currentSlide > 0) {
            tg.BackButton.show();
        } else {
            tg.BackButton.hide();
        }
    }
}

function skipOnboarding() {
    showMainScreen();
}

function completeOnboarding() {
    localStorage.setItem('onboardingCompleted', 'true');
    showMainScreen();
}

function showMainScreen() {
    swiper.classList.add('hidden');
    main.classList.remove('hidden');
    loadDates();
}

/* ========== СВАЙПЫ ДЛЯ ОНБОРДИНГА ========== */
let startX = 0;
document.addEventListener('touchstart', e => {
    startX = e.touches[0].clientX;
});

document.addEventListener('touchend', e => {
    if (!startX) return;
    
    const endX = e.changedTouches[0].clientX;
    const diff = startX - endX;
    
    if (Math.abs(diff) > 50) {
        if (diff > 0 && currentSlide < totalSlides - 1) {
            nextSlide();
        } else if (diff < 0 && currentSlide > 0) {
            currentSlide--;
            updateSwiper();
            updateProgressBar();
            updateBackButton();
        }
    }
    startX = 0;
});

/* ========== СИСТЕМА ЗАПИСИ ========== */
async function loadDates() {
    const today = new Date();
    const picker = document.getElementById('datePicker');
    if (!picker) return;
    
    picker.innerHTML = '';
    
    for (let i = 0; i < 7; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        
        const dateItem = document.createElement('div');
        dateItem.className = 'date-item';
        dateItem.innerHTML = `
            <div class="date-day">${date.getDate()}</div>
            <div class="date-month">${date.toLocaleDateString('ru-RU', { month: 'short' })}</div>
        `;
        dateItem.dataset.date = date.toISOString().split('T')[0];
        
        dateItem.onclick = () => selectDate(dateItem);
        if (i === 0) selectDate(dateItem);
        
        picker.appendChild(dateItem);
    }
}

function selectDate(element) {
    document.querySelectorAll('.date-item').forEach(item => {
        item.classList.remove('active');
    });
    element.classList.add('active');
    selectedDate = element.dataset.date;
    loadTimeSlots(selectedDate);
}

async function loadTimeSlots(date) {
    try {
        const response = await fetch(`${API_BASE}/slots?date=${date}`);
        const times = await response.json();
        renderTimeSlots(times);
    } catch (error) {
        console.error('Error loading time slots:', error);
    }
}

function renderTimeSlots(times) {
    const grid = document.getElementById('timeGrid');
    if (!grid) return;
    
    grid.innerHTML = '';
    
    times.forEach(slot => {
        const timeElement = document.createElement('div');
        timeElement.className = `time-slot ${slot.booked ? 'booked' : ''}`;
        timeElement.textContent = slot.time;
        
        if (!slot.booked) {
            timeElement.onclick = () => selectTime(timeElement);
        }
        
        grid.appendChild(timeElement);
    });
}

function selectTime(element) {
    document.querySelectorAll('.time-slot').forEach(slot => {
        slot.classList.remove('active');
    });
    element.classList.add('active');
    selectedTime = element.textContent;
}

/* ========== ФУНКЦИЯ ЗАПИСИ ========== */
async function bookSlot() {
    if (!selectedTime) return alert('Выберите время');
    
    // Получаем данные пользователя
    const nameInput = document.getElementById('clientName');
    const emailInput = document.getElementById('clientEmail');
    const chatIdInput = document.getElementById('userChatId');
    
    let name = nameInput ? nameInput.value : '';
    let email = emailInput ? emailInput.value : '';
    let userChatIdFinal = userChatId;
    
    // Если нет данных из Telegram, запрашиваем вручную
    if (!name) name = prompt('Ваше имя:');
    if (!email) email = prompt('Ваш email:');
    if (!userChatIdFinal && chatIdInput) userChatIdFinal = chatIdInput.value;
    
    if (!name || !email) return;

    try {
        const bookingData = {
            date: selectedDate, 
            time: selectedTime, 
            service: 'Нейроконсультация', 
            name, 
            email,
            user_chat_id: userChatIdFinal
        };

        const response = await fetch(`${API_BASE}/book`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bookingData)
        });
        
        const result = await response.json();
        
        if (result.error) {
            alert(result.error);
        } else {
            alert('✅ Заявка отправлена! ID: ' + result.id);
            
            // Показываем подтверждение в Telegram Web App
            if (window.Telegram && window.Telegram.WebApp) {
                window.Telegram.WebApp.showPopup({
                    title: '✅ Запись подтверждена',
                    message: `Сессия на ${selectedDate} в ${selectedTime}\nID: ${result.id}`,
                    buttons: [{ type: 'ok' }]
                });
            }
            
            // Обновляем слоты времени
            selectDate(document.querySelector('.date-item.active'));
        }
    } catch (error) {
        alert('❌ Ошибка при отправке заявки');
        console.error('Booking error:', error);
    }
}

/* ========== УПРАВЛЕНИЕ ПРОЦЕССОМ ЗАПИСИ ========== */

function openBookingModal() {
    if (!selectedTime) {
        alert('Пожалуйста, выберите время для консультации');
        return;
    }
    
    if (!selectedDate) {
        alert('Пожалуйста, выберите дату');
        return;
    }
    
    // Инициализируем данные записи
    bookingData = {
        date: selectedDate,
        time: selectedTime,
        service: 'Нейроконсультация'
    };
    
    // Сбрасываем шаги
    currentBookingStep = 1;
    resetBookingSteps();
    
    // Заполняем автоматически, если есть данные пользователя
    if (userData) {
        const fullName = [userData.first_name, userData.last_name].filter(Boolean).join(' ');
        if (fullName) {
            document.getElementById('bookingName').value = fullName;
        }
        if (userData.username) {
            document.getElementById('bookingEmail').value = `${userData.username}@telegram`;
        }
    }
    
    // Показываем модальное окно
    document.getElementById('bookingModal').classList.remove('hidden');
    updateBookingSummary();
    
    // Фокусируемся на первом поле
    setTimeout(() => {
        document.getElementById('bookingName')?.focus();
    }, 500);
}

function closeBookingModal() {
    document.getElementById('bookingModal').classList.add('hidden');
    currentBookingStep = 1;
    resetBookingSteps();
}

function nextBookingStep(currentStep) {
    // Валидация текущего шага
    if (!validateStep(currentStep)) {
        return;
    }
    
    // Сохраняем данные текущего шага
    saveStepData(currentStep);
    
    // Переходим к следующему шагу
    const nextStep = currentStep + 1;
    showBookingStep(nextStep);
    currentBookingStep = nextStep;
}

function prevBookingStep(currentStep) {
    const prevStep = currentStep - 1;
    showBookingStep(prevStep);
    currentBookingStep = prevStep;
}

function skipPhoneStep() {
    document.getElementById('bookingPhone').value = '';
    saveStepData(3);
    showBookingStep(4);
    currentBookingStep = 4;
}

function showBookingStep(stepNumber) {
    // Скрываем все шаги
    document.querySelectorAll('.booking-step').forEach(step => {
        step.classList.remove('active');
    });
    
    // Показываем нужный шаг
    const stepElement = document.querySelector(`.booking-step[data-step="${stepNumber}"]`);
    if (stepElement) {
        // Небольшая задержка для плавной анимации
        setTimeout(() => {
            stepElement.classList.add('active');
        }, 50);
    }
    
    // Обновляем прогресс
    updateProgressSteps(stepNumber);
    
    // Фокусируемся на поле ввода
    setTimeout(() => {
        focusStepInput(stepNumber);
    }, 300);
}

function focusStepInput(stepNumber) {
    let inputId = '';
    switch(stepNumber) {
        case 1:
            inputId = 'bookingName';
            break;
        case 2:
            inputId = 'bookingEmail';
            break;
        case 3:
            inputId = 'bookingPhone';
            break;
    }
    
    if (inputId) {
        const input = document.getElementById(inputId);
        if (input) {
            input.focus();
        }
    }
}

function nextBookingStep(currentStep) {
    // Валидация текущего шага
    if (!validateStep(currentStep)) {
        return;
    }
    
    // Сохраняем данные текущего шага
    saveStepData(currentStep);
    
    // Переходим к следующему шагу
    const nextStep = currentStep + 1;
    showBookingStep(nextStep);
    currentBookingStep = nextStep;
}

function prevBookingStep(currentStep) {
    const prevStep = currentStep - 1;
    showBookingStep(prevStep);
    currentBookingStep = prevStep;
}

function skipPhoneStep() {
    document.getElementById('bookingPhone').value = '';
    saveStepData(3);
    showBookingStep(4);
    currentBookingStep = 4;
}

function updateProgressSteps(currentStep) {
    document.querySelectorAll('.progress-steps .step').forEach(step => {
        const stepNum = parseInt(step.dataset.step);
        step.classList.toggle('active', stepNum <= currentStep);
    });
}

function validateStep(step) {
    switch(step) {
        case 1:
            const name = document.getElementById('bookingName').value.trim();
            if (!name) {
                showAlert('Пожалуйста, введите ваше имя');
                return false;
            }
            return true;
            
        case 2:
            const email = document.getElementById('bookingEmail').value.trim();
            if (!email) {
                showAlert('Пожалуйста, введите ваш email');
                return false;
            }
            if (!isValidEmail(email)) {
                showAlert('Пожалуйста, введите корректный email');
                return false;
            }
            return true;
            
        case 3:
            return true;
            
        default:
            return true;
    }
}

// Функция для показа алертов (совместимая с Telegram)
function showAlert(message) {
    if (window.Telegram && window.Telegram.WebApp) {
        window.Telegram.WebApp.showPopup({
            title: 'Внимание',
            message: message,
            buttons: [{ type: 'ok' }]
        });
    } else {
        alert(message);
    }
}

function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function saveStepData(step) {
    switch(step) {
        case 1:
            bookingData.name = document.getElementById('bookingName').value.trim();
            break;
        case 2:
            bookingData.email = document.getElementById('bookingEmail').value.trim();
            break;
        case 3:
            bookingData.phone = document.getElementById('bookingPhone').value.trim();
            break;
    }
    
    updateBookingSummary();
}

function updateBookingSummary() {
    document.getElementById('summaryDate').textContent = formatDate(bookingData.date);
    document.getElementById('summaryTime').textContent = bookingData.time;
    document.getElementById('summaryName').textContent = bookingData.name || 'не указано';
    document.getElementById('summaryEmail').textContent = bookingData.email || 'не указано';
    document.getElementById('summaryPhone').textContent = bookingData.phone || 'не указан';
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long'
    });
}

function resetBookingSteps() {
    showBookingStep(1);
    updateProgressSteps(1);
    
    // Очищаем только телефон (имя и email могут быть предзаполнены)
    document.getElementById('bookingPhone').value = '';
}

// Основная функция отправки записи
async function submitBooking() {
    try {
        const finalData = {
            ...bookingData,
            user_chat_id: userChatId
        };

        console.log('Sending booking data:', finalData);

        const response = await fetch(`${API_BASE}/book`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(finalData)
        });
        
        const result = await response.json();
        
        if (result.error) {
            showAlert('Ошибка: ' + result.error);
        } else {
            // Показываем успешное сообщение
            showAlert(`✅ Запись подтверждена!\n\nСессия на ${formatDate(bookingData.date)} в ${bookingData.time}\nID: ${result.id}\n\nС вами свяжутся для подтверждения.`);
            
            // Закрываем модальное окно
            closeBookingModal();
            
            // Обновляем слоты времени
            selectDate(document.querySelector('.date-item.active'));
        }
    } catch (error) {
        showAlert('❌ Ошибка при отправке заявки');
        console.error('Booking error:', error);
    }
}

// Фикс для свайпов - предотвращаем скролл страницы
document.addEventListener('touchmove', function(e) {
    if (document.getElementById('swipes').classList.contains('hidden') === false) {
        e.preventDefault();
    }
}, { passive: false });


// Фикс для инициализации
function initSwipePrevention() {
    const swiper = document.getElementById('swipes');
    let startY = 0;
    
    swiper.addEventListener('touchstart', function(e) {
        startY = e.touches[0].clientY;
    });
    
    swiper.addEventListener('touchmove', function(e) {
        const currentY = e.touches[0].clientY;
        const diffY = Math.abs(currentY - startY);
        const diffX = Math.abs(e.touches[0].clientX - startY);
        
        // Если вертикальный скролл больше горизонтального - предотвращаем
        if (diffY > diffX) {
            e.preventDefault();
        }
    }, { passive: false });
}

// Обновляем старую функцию bookSlot
function bookSlot() {
    openBookingModal();
}

// Алиас для обратной совместимости
function bookSession() {
    openBookingModal();
}


/* ========== НАВИГАЦИЯ ПО СТРАНИЦАМ ========== */
function showSection(section) {
    // Обновляем активный пункт меню
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
    });
    event.target.closest('.nav-item').classList.add('active');
    
    // Здесь можно добавить логику переключения разделов
    console.log('Switch to section:', section);
}

/* ========== ИНИЦИАЛИЗАЦИЯ ПРИ ЗАГРУЗКЕ ========== */
document.addEventListener('DOMContentLoaded', function() {
    // Инициализируем Telegram Web App
    initTelegramWebApp();
    initSwipePrevention();
    
    // Проверяем, прошел ли пользователь онбординг
    const hasCompletedOnboarding = localStorage.getItem('onboardingCompleted');
    
    if (!hasCompletedOnboarding && window.location.pathname === '/') {
        // Показываем онбординг
        swiper.classList.remove('hidden');
        main.classList.add('hidden');
        updateProgressBar();
        updateBackButton();
    } else {
        // Показываем главный экран
        showMainScreen();
    }
    
    // Добавляем обработчики для навигации
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', function() {
            const section = this.dataset.section;
            if (section) showSection(section);
        });
    });
});

// Функция для обновления следующей сессии
function updateNextSession() {
    const nextSessionElement = document.getElementById('nextSlot');
    if (nextSessionElement) {
        // Здесь можно добавить логику получения следующей сессии из API
        nextSessionElement.textContent = '15 июня, 11:00';
    }
}


// Обработка нажатия Enter в полях ввода
document.addEventListener('DOMContentLoaded', function() {
    // Обработчик для поля имени
    const nameInput = document.getElementById('bookingName');
    if (nameInput) {
        nameInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                nextBookingStep(1);
            }
        });
    }
    
    // Обработчик для поля email
    const emailInput = document.getElementById('bookingEmail');
    if (emailInput) {
        emailInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                nextBookingStep(2);
            }
        });
    }
    
    // Обработчик для поля телефона
    const phoneInput = document.getElementById('bookingPhone');
    if (phoneInput) {
        phoneInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                nextBookingStep(3);
            }
        });
    }
});