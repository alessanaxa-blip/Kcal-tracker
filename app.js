const PROFILE_PREFIX = 'profile_';
const ACTIVE_PROFILE_KEY = 'activeProfileId';
const MEALS_KEY_PREFIX = 'meals_';
const LIBRARY_KEY = 'CALORIE_APP_LIBRERIA_GLOBAL';

let currentDate = new Date().toISOString().split('T')[0];
let currentProfileId = null;
let isLibraryEditMode = false;

document.addEventListener('DOMContentLoaded', () => {
    init();
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./service-worker.js')
            .then(reg => console.log('SW registered:', reg))
            .catch(err => console.error('SW registration failed:', err));
    }
});

function init() {
    // Force Start Screen - Do NOT auto-login
    renderStartScreen();

    // Global Listeners
    const mainMenuBtn = document.getElementById('btn-main-menu');
    if (mainMenuBtn) {
        mainMenuBtn.onclick = () => {
            currentProfileId = null; // Logout effect
            localStorage.removeItem(ACTIVE_PROFILE_KEY);
            renderStartScreen();
        };
    }
}

function renderStartScreen() {
    document.getElementById('start-screen').classList.remove('hidden');
    document.getElementById('onboarding').classList.add('hidden');
    document.getElementById('dashboard').classList.add('hidden');

    // Setup Buttons
    document.getElementById('btn-new-profile').onclick = () => {
        renderOnboarding();
    };

    document.getElementById('btn-login-id').onclick = () => {
        const id = prompt("Inserisci il tuo ID Profilo (6 cifre):");
        if (id) {
            loginWithId(id);
        }
    };

    // Load Local Profiles
    const localList = document.getElementById('local-profiles-list');
    localList.innerHTML = '';
    const profiles = getAllLocalProfiles();

    profiles.forEach(p => {
        const btn = document.createElement('button');
        btn.className = 'btn-secondary start-btn';
        btn.textContent = `${p.name}`;
        btn.onclick = () => loginWithId(p.id);
        localList.appendChild(btn);
    });
}

function generateProfileId() {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

function getAllLocalProfiles() {
    const profiles = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key.startsWith(PROFILE_PREFIX)) {
            try {
                const p = JSON.parse(localStorage.getItem(key));
                if (p && p.id) profiles.push(p);
            } catch (e) {
                console.error("Error parsing profile", e);
            }
        }
    }
    return profiles;
}

function loginWithId(id) {
    const profile = getProfileById(id);
    if (profile) {
        currentProfileId = id;
        localStorage.setItem(ACTIVE_PROFILE_KEY, id);
        renderDashboard(profile);
    } else {
        alert("Profilo non trovato. Controlla l'ID.");
    }
}

function getProfileById(id) {
    const data = localStorage.getItem(PROFILE_PREFIX + id);
    return data ? JSON.parse(data) : null;
}

function getProfile() {
    if (!currentProfileId) return null;
    return getProfileById(currentProfileId);
}

function saveProfile(profileData) {
    if (!profileData.id) {
        profileData.id = generateProfileId();
        alert(`Il tuo codice di accesso è: ${profileData.id}\nConservalo per accedere da altri dispositivi!`);
    }
    localStorage.setItem(PROFILE_PREFIX + profileData.id, JSON.stringify(profileData));
    localStorage.setItem(ACTIVE_PROFILE_KEY, profileData.id);
    currentProfileId = profileData.id;
}

function getMealsHistory() {
    if (!currentProfileId) return {};
    const data = localStorage.getItem(MEALS_KEY_PREFIX + currentProfileId);
    return data ? JSON.parse(data) : {};
}

function getMealsForDate(date) {
    const history = getMealsHistory();
    return history[date] || [];
}

function saveMeal(meal, date) {
    const history = getMealsHistory();
    if (!history[date]) {
        history[date] = [];
    }
    // Add ID if new
    if (!meal.id) {
        meal.id = Date.now();
    }
    history[date].push(meal);
    localStorage.setItem(MEALS_KEY_PREFIX + currentProfileId, JSON.stringify(history));
}

function deleteMeal(id, date) {
    const history = getMealsHistory();
    if (history[date]) {
        history[date] = history[date].filter(m => m.id !== id);
        localStorage.setItem(MEALS_KEY_PREFIX + currentProfileId, JSON.stringify(history));
        renderDashboard(getProfile());
    }
}

function editMeal(id, date) {
    const history = getMealsHistory();
    if (history[date]) {
        const meal = history[date].find(m => m.id === id);
        if (meal) {
            // Remove from history first (will be re-added on save)
            deleteMeal(id, date);

            // Populate Form
            const profile = getProfile();
            if (profile.mode === 'calcolo_alimento') {
                document.getElementById('food-name').value = meal.name || '';
                document.getElementById('food-density').value = meal.density || '';
                document.getElementById('food-unit').value = meal.unit || '100g';
                document.getElementById('food-qty').value = meal.qty || '';
                document.getElementById('edit-meal-id').value = id;
            }
        }
    }
}

function getLibrary() {
    const data = localStorage.getItem(LIBRARY_KEY);
    let library = data ? JSON.parse(data) : null;

    // Migration or Seed
    if (!library || Array.isArray(library)) {
        library = seedLibrary(library); // Pass existing array if any to migrate
        localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
    }

    // Ensure new categories exist if migrating from older version
    const defaultCats = ["frutta", "verdura", "carne", "pesce", "latticini", "farinacei", "snack_biscotti", "dolci", "salse_e_condimenti", "bevande", "alcolici", "altro"];
    let updated = false;
    defaultCats.forEach(cat => {
        if (!library[cat]) {
            library[cat] = [];
            updated = true;
        }
    });
    if (updated) {
        localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
    }

    return library;
}

function seedLibrary(existingArray = []) {
    const initialData = {
        "frutta": [
            { name: 'Banana', density: 90, unit: '100g' },
            { name: 'Mela', density: 52, unit: '100g' },
            { name: 'Pera', density: 57, unit: '100g' },
            { name: 'Fragole', density: 32, unit: '100g' }
        ],
        "verdura": [
            { name: 'Pomodoro', density: 18, unit: '100g' },
            { name: 'Lattuga', density: 15, unit: '100g' },
            { name: 'Zucca', density: 26, unit: '100g' },
            { name: 'Patate', density: 77, unit: '100g' }
        ],
        "carne": [],
        "pesce": [],
        "latticini": [],
        "farinacei": [],
        "snack_biscotti": [],
        "dolci": [],
        "salse_e_condimenti": [],
        "bevande": [],
        "alcolici": [],
        "altro": []
    };

    // Migrate existing items to 'altro' if they exist and are an array
    if (Array.isArray(existingArray)) {
        existingArray.forEach(item => {
            // Avoid duplicates
            if (!initialData.altro.some(i => i.name === item.name)) {
                initialData.altro.push(item);
            }
        });
    }

    return initialData;
}

function saveToLibrary(food, category = 'altro') {
    const library = getLibrary();
    if (!library[category]) {
        library[category] = [];
    }

    if (!library[category].some(item => item.name.toLowerCase() === food.name.toLowerCase())) {
        library[category].push(food);
        localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
    }
}

function renderOnboarding() {
    const startScreen = document.getElementById('start-screen');
    const onboardingSection = document.getElementById('onboarding');
    const dashboardSection = document.getElementById('dashboard');

    startScreen.classList.add('hidden');
    onboardingSection.classList.remove('hidden');
    dashboardSection.classList.add('hidden');

    const form = document.getElementById('profile-form');
    const newForm = form.cloneNode(true);
    form.parentNode.replaceChild(newForm, form);

    newForm.addEventListener('submit', handleProfileSubmit);

    // Wire main menu if present here too
    const displayId = document.getElementById('display-profile-id');
    if (displayId) displayId.textContent = '';
}

function handleProfileSubmit(e) {
    e.preventDefault();

    const nameInput = document.getElementById('name');
    const weightInput = document.getElementById('weight');
    const caloriesInput = document.getElementById('calories');
    const minCaloriesInput = document.getElementById('min-calories');
    const goalInput = document.querySelector('input[name="goal"]:checked');
    const modeInput = document.querySelector('input[name="mode"]:checked');

    const profileData = {
        name: nameInput.value.trim(),
        weight: parseFloat(weightInput.value),
        calories: parseInt(caloriesInput.value, 10),
        minCalories: parseInt(minCaloriesInput.value, 10),
        goal: goalInput ? goalInput.value : 'aumento_peso',
        mode: modeInput ? modeInput.value : 'calcolo_pasto'
    };

    if (profileData.name && profileData.weight && profileData.calories && profileData.minCalories) {
        saveProfile(profileData);
        renderDashboard(profileData);
    }
}

function renderDashboard(profile) {
    const startScreen = document.getElementById('start-screen');
    const onboardingSection = document.getElementById('onboarding');
    const dashboardSection = document.getElementById('dashboard');

    startScreen.classList.add('hidden');
    onboardingSection.classList.add('hidden');
    dashboardSection.classList.remove('hidden');

    // Display Profile ID
    const displayId = document.getElementById('display-profile-id');
    if (displayId) {
        displayId.textContent = `ID: ${profile.id}`;
    }

    const welcomeMsg = document.getElementById('welcome-msg');
    const displayGoal = document.getElementById('display-goal');

    welcomeMsg.textContent = `Bentornato, ${profile.name}`;

    // Setup Date Picker
    const dateInput = document.getElementById('current-date');
    if (dateInput) {
        dateInput.value = currentDate;
        // Remove old listeners to avoid duplicates if re-rendering
        const newDateInput = dateInput.cloneNode(true);
        dateInput.parentNode.replaceChild(newDateInput, dateInput);

        newDateInput.addEventListener('change', (e) => {
            currentDate = e.target.value;
            renderDashboard(profile);
        });
    }

    // Setup Report Generation
    const generatePdfBtn = document.getElementById('generate-pdf-btn');
    if (generatePdfBtn) {
        const newBtn = generatePdfBtn.cloneNode(true);
        generatePdfBtn.parentNode.replaceChild(newBtn, generatePdfBtn);

        newBtn.addEventListener('click', () => {
            const startDate = document.getElementById('report-date').value;
            const period = document.getElementById('report-period').value;
            if (startDate) {
                generatePDF(startDate, parseInt(period));
            } else {
                alert('Seleziona una data di inizio per il report.');
            }
        });
        // Set default report date to today
        document.getElementById('report-date').value = currentDate;
    }


    if (profile.goal === 'dimagrimento') {
        displayGoal.textContent = `${Math.max(0, profile.minCalories - 50)} - ${profile.minCalories + 50}`;
    } else {
        displayGoal.textContent = `${Math.max(0, profile.calories - 50)} - ${profile.calories + 50}`;
    }

    const modeAContainer = document.getElementById('mode-a-container');
    const modeBContainer = document.getElementById('mode-b-container');

    if (profile.mode === 'calcolo_pasto') {
        modeAContainer.classList.remove('hidden');
        modeBContainer.classList.add('hidden');
        setupModeA(profile);
    } else {
        modeAContainer.classList.add('hidden');
        modeBContainer.classList.remove('hidden');
        setupModeB(profile);
    }

    updateDashboardStats(profile);
    renderChart(profile);
}

function setupModeA(profile) {
    const daily = profile.calories;
    const targetBreakfast = Math.round(daily / 5);
    const targetLunch = Math.round(daily * 2 / 5);
    const targetDinner = Math.round(daily * 2 / 5);

    document.getElementById('target-breakfast').textContent = targetBreakfast;
    document.getElementById('target-lunch').textContent = targetLunch;
    document.getElementById('target-dinner').textContent = targetDinner;

    const forms = document.querySelectorAll('.mini-meal-form');
    forms.forEach(form => {
        const newForm = form.cloneNode(true);
        form.parentNode.replaceChild(newForm, form);

        newForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const mealType = newForm.dataset.meal;
            const input = newForm.querySelector('input');
            const kcal = parseInt(input.value, 10);

            if (kcal) {
                saveMeal({
                    description: capitalize(mealType),
                    calories: kcal,
                    type: mealType
                }, currentDate);
                input.value = '';
                updateDashboardStats(profile);
                renderChart(profile);
            }
        });
    });
}

function setupModeB(profile) {
    const libraryList = document.getElementById('library-list');
    const searchInput = document.getElementById('library-search');
    const foodForm = document.getElementById('food-form');
    const btnEditLib = document.getElementById('btn-edit-library');

    // Edit Mode Toggle
    if (btnEditLib) {
        const newBtn = btnEditLib.cloneNode(true);
        btnEditLib.parentNode.replaceChild(newBtn, btnEditLib);
        newBtn.addEventListener('click', () => {
            isLibraryEditMode = !isLibraryEditMode;
            newBtn.style.color = isLibraryEditMode ? 'var(--primary-btn)' : 'var(--text-secondary)';
            populateLibrary(searchInput.value);
        });
    }

    const populateLibrary = (filter = '') => {
        const library = getLibrary();
        libraryList.innerHTML = '';

        const ORDERED_CATEGORIES = [
            "frutta", "verdura", "carne", "pesce", "latticini",
            "farinacei", "snack_biscotti", "dolci", "salse_e_condimenti",
            "bevande", "alcolici", "altro"
        ];

        let hasItems = false;

        ORDERED_CATEGORIES.forEach(category => {
            if (!library[category]) return;

            const items = library[category].filter(item => item.name.toLowerCase().includes(filter.toLowerCase()));

            if (items.length > 0) {
                hasItems = true;
                const catHeader = document.createElement('h3');
                catHeader.className = 'library-category-header';
                catHeader.textContent = capitalize(category.replace(/_/g, ' '));
                libraryList.appendChild(catHeader);

                items.forEach((item, index) => {
                    const itemDiv = document.createElement('div');
                    itemDiv.className = 'library-item';
                    if (isLibraryEditMode) itemDiv.classList.add('edit-mode');

                    if (!isLibraryEditMode) {
                        // Checkbox Mode
                        const checkbox = document.createElement('input');
                        checkbox.type = 'checkbox';
                        checkbox.id = `lib-item-${category}-${index}`;
                        checkbox.dataset.name = item.name;
                        checkbox.dataset.density = item.density;
                        checkbox.dataset.unit = item.unit;
                        checkbox.dataset.category = category;

                        checkbox.addEventListener('change', (e) => {
                            if (e.target.checked) {
                                const allChecks = libraryList.querySelectorAll('input[type="checkbox"]');
                                allChecks.forEach(cb => {
                                    if (cb !== e.target) cb.checked = false;
                                });

                                document.getElementById('food-name').value = item.name;
                                document.getElementById('food-density').value = item.density;
                                document.getElementById('food-unit').value = item.unit;
                                const catSelect = document.getElementById('food-category');
                                if (catSelect) catSelect.value = category;
                            }
                        });
                        itemDiv.appendChild(checkbox);
                    } else {
                        // Edit Mode Actions
                        const actionsDiv = document.createElement('div');
                        actionsDiv.className = 'library-actions';

                        const editBtn = document.createElement('button');
                        editBtn.className = 'action-btn edit';
                        editBtn.innerHTML = '✎';
                        editBtn.onclick = () => openEditModal(category, index);

                        const delBtn = document.createElement('button');
                        delBtn.className = 'action-btn delete';
                        delBtn.innerHTML = '🗑';
                        delBtn.onclick = () => deleteLibraryItem(category, index);

                        actionsDiv.appendChild(editBtn);
                        actionsDiv.appendChild(delBtn);
                        itemDiv.appendChild(actionsDiv);
                    }

                    const infoDiv = document.createElement('div');
                    infoDiv.className = 'library-item-info';

                    const nameSpan = document.createElement('span');
                    nameSpan.className = 'library-item-name';
                    nameSpan.textContent = item.name;

                    const densitySpan = document.createElement('span');
                    densitySpan.className = 'library-item-density';
                    densitySpan.textContent = `${item.density} kcal / ${item.unit}`;

                    infoDiv.appendChild(nameSpan);
                    infoDiv.appendChild(densitySpan);

                    itemDiv.appendChild(infoDiv);
                    libraryList.appendChild(itemDiv);
                });
            }
        });

        if (!hasItems) {
            libraryList.innerHTML = '<div style="padding:1rem; color:#999;">Nessun alimento trovato</div>';
        }
    };

    populateLibrary();

    const newSearch = searchInput.cloneNode(true);
    searchInput.parentNode.replaceChild(newSearch, searchInput);
    newSearch.addEventListener('input', (e) => {
        populateLibrary(e.target.value);
    });

    const newForm = foodForm.cloneNode(true);
    foodForm.parentNode.replaceChild(newForm, foodForm);
    newForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('food-name').value.trim();
        const density = parseFloat(document.getElementById('food-density').value);
        const unit = document.getElementById('food-unit').value;
        const qty = parseFloat(document.getElementById('food-qty').value);
        const category = document.getElementById('food-category').value;
        const save = document.getElementById('save-to-library').checked;

        if (name && density && qty) {
            let totalKcal = 0;
            if (unit === '100g') {
                totalKcal = Math.round((density / 100) * qty);
            } else {
                totalKcal = Math.round(density * qty);
            }

            saveMeal({
                description: `${name} (${qty}${unit === '100g' ? 'g/ml' : 'pz'})`,
                calories: totalKcal,
                name: name,
                density: density,
                unit: unit,
                qty: qty
            }, currentDate);

            if (save) {
                saveToLibrary({ name, density, unit }, category);
                populateLibrary(newSearch.value);
            }

            document.getElementById('food-name').value = '';
            document.getElementById('food-density').value = '';
            document.getElementById('food-qty').value = '';
            document.getElementById('save-to-library').checked = false;

            // Uncheck all library items
            const allChecks = libraryList.querySelectorAll('input[type="checkbox"]');
            allChecks.forEach(cb => cb.checked = false);

            updateDashboardStats(profile);
            renderChart(profile);
        }
    });

    // Modal Logic
    const modal = document.getElementById('edit-modal');
    const editForm = document.getElementById('edit-library-form');
    const btnCancel = document.getElementById('btn-cancel-edit');

    const newEditForm = editForm.cloneNode(true);
    editForm.parentNode.replaceChild(newEditForm, editForm);

    const newBtnCancel = btnCancel.cloneNode(true);
    btnCancel.parentNode.replaceChild(newBtnCancel, btnCancel);

    newBtnCancel.onclick = () => {
        modal.classList.add('hidden');
    };

    newEditForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const cat = document.getElementById('edit-lib-category').value;
        const idx = parseInt(document.getElementById('edit-lib-index').value);
        const name = document.getElementById('edit-lib-name').value;
        const density = document.getElementById('edit-lib-density').value;

        if (name && density) {
            const library = getLibrary();
            if (library[cat] && library[cat][idx]) {
                library[cat][idx].name = name;
                library[cat][idx].density = density;
                localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
                modal.classList.add('hidden');
                populateLibrary(newSearch.value);
            }
        }
    });
}

function openEditModal(category, index) {
    const library = getLibrary();
    const item = library[category][index];
    if (item) {
        document.getElementById('edit-lib-category').value = category;
        document.getElementById('edit-lib-index').value = index;
        document.getElementById('edit-lib-name').value = item.name;
        document.getElementById('edit-lib-density').value = item.density;
        document.getElementById('edit-modal').classList.remove('hidden');
    }
}

function deleteLibraryItem(category, index) {
    if (confirm("Sei sicuro di voler eliminare questo alimento dalla libreria?")) {
        const library = getLibrary();
        if (library[category]) {
            library[category].splice(index, 1);
            localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
            // Refresh list
            const searchInput = document.getElementById('library-search');
            searchInput.dispatchEvent(new Event('input'));
        }
    }
}

// Logic: Check Status based on +/- 50 tolerance
function getStatusForDay(consumed, profile) {
    if (profile.goal === 'aumento_peso') {
        // Goal used to be >= target. Now: target +/- 50.
        // Wait, "Aumento Peso" usually means >= target. 
        // User request: "Aumento Peso: Stato Verde se kcal_consumate è nel range: Fabbisogno Calorico ± 50 kcal"
        // This implies they want to match the goal exactly, not exceed it? 
        // Or implies a minimum? Usually "Aumento" means "eat at least X". 
        // But the constraint "range di tolleranza" implies a window.
        // If I need 3000 to gain weight, eating 4000 is also gain, but maybe too much fat?
        // I will follow the instruction strictly: Target +/- 50.
        const min = profile.calories - 50;
        const max = profile.calories + 50;
        if (consumed >= min && consumed <= max) return 'green';
        if (consumed < min) return 'yellow'; // Under
        return 'red'; // Over (too much)
    } else if (profile.goal === 'dimagrimento') {
        const min = profile.minCalories - 50;
        const max = profile.minCalories + 50;
        if (consumed >= min && consumed <= max) return 'green';
        if (consumed < min) return 'yellow'; // Under min is dangerous? Or good? Usually dangerous.
        return 'red'; // Over max
    }
    return 'yellow';
}

function updateDashboardStats(profile) {
    const meals = getMealsForDate(currentDate);
    const totalConsumed = meals.reduce((sum, meal) => sum + meal.calories, 0);

    document.getElementById('display-consumed').textContent = totalConsumed;

    if (profile.mode === 'calcolo_pasto') {
        const breakfast = meals.filter(m => m.type === 'colazione').reduce((sum, m) => sum + m.calories, 0);
        const lunch = meals.filter(m => m.type === 'pranzo').reduce((sum, m) => sum + m.calories, 0);
        const dinner = meals.filter(m => m.type === 'cena').reduce((sum, m) => sum + m.calories, 0);

        document.getElementById('current-breakfast').textContent = breakfast;
        document.getElementById('current-lunch').textContent = lunch;
        document.getElementById('current-dinner').textContent = dinner;
    }

    const mealList = document.getElementById('meal-list');
    mealList.innerHTML = '';
    meals.forEach(meal => {
        const li = document.createElement('li');
        li.className = 'meal-item';
        li.innerHTML = `
            <div class="meal-info">
                <span class="meal-name">${meal.description}</span>
            </div>
            <span class="meal-kcal">${meal.calories} kcal</span>
            <div class="meal-actions">
                <button class="action-btn edit" onclick="editMeal(${meal.id}, '${currentDate}')">✎</button>
                <button class="action-btn delete" onclick="deleteMeal(${meal.id}, '${currentDate}')">🗑</button>
            </div>
        `;
        mealList.appendChild(li);
    });

    updateStatus(totalConsumed, profile);
}

function updateStatus(consumed, profile) {
    const statusIndicator = document.getElementById('status-indicator');
    const statusMessage = document.getElementById('status-message');

    statusIndicator.className = 'status-light';
    const status = getStatusForDay(consumed, profile);

    if (status === 'green') {
        statusIndicator.classList.add('green');
        statusMessage.textContent = 'Obiettivo raggiunto (Range ±50)!';
    } else if (status === 'yellow') {
        statusIndicator.classList.add('yellow');
        statusMessage.textContent = 'Non sei nel range ottimale';
    } else {
        statusIndicator.classList.add('red');
        statusMessage.textContent = 'Fuori dal range';
    }
}

function renderChart(profile) {
    const chartContainer = document.getElementById('history-chart');
    if (!chartContainer) return;

    chartContainer.innerHTML = '';

    const history = getMealsHistory();
    const today = new Date();
    const days = [];

    for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        days.push(d.toISOString().split('T')[0]);
    }

    let maxVal = profile.calories * 1.2;
    days.forEach(date => {
        const meals = history[date] || [];
        const total = meals.reduce((sum, m) => sum + m.calories, 0);
        if (total > maxVal) maxVal = total;
    });

    days.forEach(date => {
        const meals = history[date] || [];
        const total = meals.reduce((sum, m) => sum + m.calories, 0);
        const heightPct = (total / maxVal) * 100;

        // Calculate functionality retroactively here for visualization
        const status = getStatusForDay(total, profile);

        const bar = document.createElement('div');
        bar.className = 'chart-bar';
        if (status === 'green') bar.classList.add('success');
        if (status === 'red') bar.classList.add('fail');

        bar.style.height = `${heightPct}%`;
        bar.dataset.value = `${total}`;
        bar.title = `${date}: ${total} kcal (${status})`;

        chartContainer.appendChild(bar);
    });

    const targetPct = (profile.calories / maxVal) * 100;
    const line = document.createElement('div');
    line.className = 'chart-target-line';
    line.style.bottom = `${targetPct}%`;
    chartContainer.appendChild(line);
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

async function generatePDF(startDate, periodDays) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const profile = getProfile();
    const history = getMealsHistory();

    doc.setFontSize(20);
    doc.text("Report Calorie Tracker", 105, 15, { align: "center" });

    doc.setFontSize(12);
    doc.text(`Utente: ${profile.name} (ID: ${profile.id})`, 20, 30);
    doc.text(`Obiettivo: ${profile.goal === 'aumento_peso' ? 'Aumento Peso' : 'Dimagrimento'}`, 20, 36);

    // Updated Target Description in report
    const targetDesc = profile.goal === 'dimagrimento'
        ? `${profile.minCalories} +/- 50`
        : `${profile.calories} +/- 50`;
    doc.text(`Target: ${targetDesc} kcal`, 20, 42);

    let yPos = 55;
    const start = new Date(startDate);

    for (let i = 0; i < periodDays; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        const dateStr = d.toISOString().split('T')[0];
        const meals = history[dateStr] || [];
        const total = meals.reduce((sum, m) => sum + m.calories, 0);
        const status = getStatusForDay(total, profile);

        if (yPos > 270) {
            doc.addPage();
            yPos = 20;
        }

        doc.setFontSize(14);
        doc.setFont(undefined, 'bold');

        // Color Indicator
        if (status === 'green') {
            doc.setFillColor(76, 175, 80); // Success Green
        } else if (status === 'red') {
            doc.setFillColor(244, 67, 54); // Danger Red
        } else {
            doc.setFillColor(255, 193, 7); // Warning Yellow
        }

        // Draw circle
        doc.circle(23, yPos - 1.5, 2, 'F');
        doc.text(`${dateStr} - Totale: ${total} kcal`, 28, yPos);

        yPos += 8;

        doc.setFontSize(10);
        doc.setFont(undefined, 'normal');

        if (meals.length === 0) {
            doc.text("- Nessun dato inserito", 30, yPos);
            yPos += 6;
        } else {
            meals.forEach(meal => {
                const desc = meal.description.replace(/[^\x20-\x7E]/g, '');
                doc.text(`- ${desc}: ${meal.calories} kcal`, 30, yPos);
                yPos += 6;
            });
        }
        yPos += 5;
    }

    doc.save(`report_calorie_${startDate}.pdf`);
}

window.deleteMeal = deleteMeal;
window.editMeal = editMeal;
window.openEditModal = openEditModal;
window.deleteLibraryItem = deleteLibraryItem;
