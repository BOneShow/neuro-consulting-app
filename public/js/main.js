// Navigation between pages
function navigateTo(page) {
    window.location.href = page;
}

// Initialize app
document.addEventListener('DOMContentLoaded', function() {
    // Check if user has completed onboarding (only on main page)
    if (window.location.pathname === '/') {
        const hasCompletedOnboarding = localStorage.getItem('onboardingCompleted');
        
        if (!hasCompletedOnboarding) {
            document.getElementById('swipes').classList.remove('hidden');
            document.getElementById('main').classList.add('hidden');
        } else {
            document.getElementById('swipes').classList.add('hidden');
            document.getElementById('main').classList.remove('hidden');
        }
    }
    
    // Initialize Telegram Web App if available
    if (window.Telegram && window.Telegram.WebApp) {
        const tg = window.Telegram.WebApp;
        tg.expand();
        tg.enableClosingConfirmation();
    }
});

// Set active nav item based on current page
function setActiveNavItem() {
    const currentPage = window.location.pathname;
    const navItems = document.querySelectorAll('.nav-item');
    
    navItems.forEach(item => {
        item.classList.remove('active');
    });
    
    // Set active based on current page
    if (currentPage === '/') {
        document.querySelector('.nav-item:nth-child(1)').classList.add('active');
    } else if (currentPage === '/services') {
        document.querySelector('.nav-item:nth-child(2)').classList.add('active');
    } else if (currentPage === '/academy') {
        document.querySelector('.nav-item:nth-child(3)').classList.add('active');
    } else if (currentPage === '/profile') {
        document.querySelector('.nav-item:nth-child(4)').classList.add('active');
    }
}

// Call this function on each page
document.addEventListener('DOMContentLoaded', setActiveNavItem);