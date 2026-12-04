// Krepšelis ir sąsajos nuostatos saugomi šiame įrenginyje.
const STORAGE_KEYS = {
    cart: "boomfood.cart.v1",
    history: "boomfood.orderHistory.v1",
    xp: "boomfood.xp.v1",
    reviews: "boomfood.reviews.v1",
    reviewsByRestaurant: "boomfood.reviewsByRestaurant.v1",
    balance: "boomfood.balance.v1",
    rewardLevel: "boomfood.rewardedThroughLevel.v1",
    profile: "boomfood.profile.v1",
    guestPreferences: "boomfood.guestPreferences.v1",
    theme: "boomfood.theme.v1",
    language: "boomfood.language.v1"
};

function readStoredValue(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
    } catch (error) {
        console.warn(`Nepavyko nuskaityti ${key} iš localStorage:`, error);
        return fallback;
    }
}

function writeStoredValue(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.warn(`Nepavyko išsaugoti ${key} localStorage:`, error);
        return false;
    }
}

let cart = [];
let orderHistory = [];
try {
    // Pašalinamas ankstesnės versijos laikinas svečio užsakymas.
    sessionStorage.removeItem("boomfood.guestOrder.v1");
} catch { /* Sesijos saugykla gali būti neprieinama. */ }

let xp = 0;
let baseAccountXP = 0;
let walletBalance = 0;
let baseAccountBalance = 0;
let rewardedThroughLevel = 1;
let profileData = { name: "BoomFood User", avatar: "", lastNameChangeAt: 0, address: "", favouriteRestaurants: [] };

const deviceAccountKeys = [
    STORAGE_KEYS.history, STORAGE_KEYS.xp, STORAGE_KEYS.balance, STORAGE_KEYS.rewardLevel, STORAGE_KEYS.profile
];

function accountStorageKey(key) {
    return `${key}.${accountId}`;
}

function accountNumber(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : fallback;
}

function loadAccountData(displayName) {
    const storedProfile = readStoredValue(
        accountId ? accountStorageKey(STORAGE_KEYS.profile) : STORAGE_KEYS.guestPreferences,
        null
    );
    const storedHistory = accountId ? readStoredValue(accountStorageKey(STORAGE_KEYS.history), []) : [];
    const name = storedProfile?.name || displayName;
    profileData = {
        name: typeof name === "string" && name.trim().length >= 2 ? name.trim().slice(0, 30) : "BoomFood User",
        avatar: /^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(storedProfile?.avatar || "") ? storedProfile.avatar : "",
        lastNameChangeAt: accountNumber(storedProfile?.lastNameChangeAt),
        address: typeof storedProfile?.address === "string" ? storedProfile.address.slice(0, 90) : "",
        favouriteRestaurants: Array.isArray(storedProfile?.favouriteRestaurants) ? storedProfile.favouriteRestaurants : []
    };
    orderHistory = Array.isArray(storedHistory) ? storedHistory.filter(order => order && typeof order === "object") : [];
    baseAccountXP = baseAccountBalance = 0;
    xp = accountId ? accountNumber(readStoredValue(accountStorageKey(STORAGE_KEYS.xp), 0)) : 0;
    walletBalance = accountId ? accountNumber(readStoredValue(accountStorageKey(STORAGE_KEYS.balance), 0)) : 0;
    rewardedThroughLevel = accountId
        ? Math.max(getCurrentLevel(), accountNumber(readStoredValue(accountStorageKey(STORAGE_KEYS.rewardLevel), 1), 1))
        : 1;
}

function renderAccountData() {
    refreshAccountUI();
    renderCart();
    renderProfile();
    renderHistory();
    renderLevelUI();
    updateLocationLabels();
    if (!document.getElementById("restaurantsView").hidden) renderRestaurants();
    if (!document.getElementById("menuView").hidden) updateFavouriteButton();
    if (!document.getElementById("levelView").hidden) renderLevelCenter();
}

let currentLanguage = readStoredValue(STORAGE_KEYS.language, "lt") === "en" ? "en" : "lt";
let currentTheme = readStoredValue(STORAGE_KEYS.theme, "light") === "dark" ? "dark" : "light";
const euroFormat = {
    lt: new Intl.NumberFormat("lt-LT", {style: "currency", currency: "EUR"}),
    en: new Intl.NumberFormat("en-IE", {style: "currency", currency: "EUR"})
};
let levelUpTimer = null;
let levelUpReturnFocus = null;

function saveWallet() {
    if (accountId) writeStoredValue(accountStorageKey(STORAGE_KEYS.balance), walletBalance - baseAccountBalance);
}

function renderWalletBalance() {
    const balance = `${walletBalance.toFixed(2)} EUR`;
    for (const id of ["headerBalance", "profileBalance", "rewardBalance"]) {
        document.getElementById(id).textContent = balance;
    }
}

function saveProfile() {
    if (accountId) {
        writeStoredValue(accountStorageKey(STORAGE_KEYS.profile), profileData);
    } else {
        const { address, favouriteRestaurants } = profileData;
        writeStoredValue(STORAGE_KEYS.guestPreferences, { address, favouriteRestaurants });
    }
}

function showToast(message) {
    const toast = document.getElementById("appToast");
    if (!toast) return;

    toast.textContent = message;
    toast.hidden = false;

    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => {
        toast.hidden = true;
    }, 3200);
}

const TEXT = {
    lt: {
        balance: "Balansas",
        skipContent: "Pereiti prie turinio",
        mainNavigation: "Pagrindinė navigacija",
        profileDetails: "Profilio duomenys",
        cancelAction: "Atšaukti",
        guestFinish: "Tęsti naršymą",
        guestCheckout: "Tęsti be paskyros",
        guestCartHint: "Svečio užsakymas nebus įrašytas į istoriją. Už jį XP nekaupiami.",
        trackOrderAction: "Sekti užsakymą",
        homeLabel: "BoomFood – pagrindinis puslapis",
        heroTitle: "Ko norėtum paragauti?",
        heroCaption: "Atrask restoranus ir išsirink mėgstamus patiekalus.",
        restaurants: "Restoranai",
        profile: "Profilis",
        logout: "Atsijungti",
        language: "Kalba",
        settings: "Nustatymai",
        account: "BOOMFOOD PASKYRA",
        changePhoto: "Pakeisti nuotrauką",
        profileName: "Profilio vardas",
        saveName: "Išsaugoti vardą",
        favourites: "Mėgstamiausi",
        activeOrders: "Aktyvūs užsakymai",
        activeOrdersEmpty: "Aktyvių užsakymų nėra.",
        orderHistory: "Pirkimų istorija",
        backToProfile: "← Grįžti į profilį",
        preferences: "PREFERENCIJOS",
        appearance: "Išvaizda",
        themeHint: "Pasirink šviesią arba tamsią temą.",
        lightMode: "Šviesi",
        darkMode: "Tamsi",
        deleteAccount: "Išvalyti įrenginio duomenis",
        deleteAccountHint: "Išvalyk šios paskyros vietinę istoriją, nuotrauką ir apdovanojimus.",
        localDataNotice: "Paskyros duomenys saugomi šioje naršyklėje.",
        walletBalance: "Balansas",
        levelWalletHint: "Lygio apdovanojimai pridedami prie balanso.",
        viewReviews: "Peržiūrėti atsiliepimus",
        backToRestaurant: "← Grįžti į restoraną",
        restaurantReviews: "RESTORANO ATSILIEPIMAI",
        leaveReview: "Palik atsiliepimą",
        yourName: "Vardas",
        rating: "Įvertinimas",
        comment: "Komentaras",
        publishReview: "Paskelbti atsiliepimą",
        menu: "Meniu",
        add: "Pridėti",
        reviewCount: "atsiliepimų",
        noReviews: "Atsiliepimų dar nėra.",
        profileSaved: "Profilio vardas išsaugotas.",
        cooldown: "Vardą vėl galėsi keisti po",
        minute: "min.",
        reviewSaved: "Atsiliepimas paskelbtas.",
        deleteConfirm: "Išvalyti šios paskyros istoriją, nuotrauką ir apdovanojimus šiame įrenginyje?",
        loggedOut: "Atsijungei nuo paskyros.",
        photoTooLarge: "Nepavyko paruošti nuotraukos. Pabandyk kitą failą.",
        historyEmpty: "Čia matysi pristatytus užsakymus.",
        order: "Užsakymas",
        products: "prek.",
        noName: "Įvesk profilio vardą (2–30 simbolių).",
        imageOnly: "Pasirink paveikslėlio failą.",
        backToRestaurants: "← Visi restoranai",
        back: "← Atgal",
        levelCenterTitle: "Lygių sistema",
        levelLabel: "Lygis",
        levelReached: "Pasiekei naują lygį!",
        levelContinue: "Puiku!",
        levelCenterHint: "Kaupk XP už užsakymus, kelk lygius ir atrakink apdovanojimus.",
        currentLevel: "DABARTINIS LYGIS",
        progressToNext: "Progresas iki kito lygio",
        levelHowTo: "Už pateiktą užsakymą gauni XP, o už pristatytą užsakymą – papildomų XP.",
        totalXP: "Iš viso sukaupta",
        allOrderXP: "Visų užsakymų XP",
        unlockedMilestones: "Pasiekti etapai",
        milestoneHint: "Kas penktą lygį laukia didesnis apdovanojimas",
        rewardPath: "Apdovanojimų kelias",
        rewardPathHint: "Už kiekvieną naują lygį gausi apdovanojimą. Kas penktą lygį laukia didesnis apdovanojimas.",
        yourCart: "Tavo krepšelis",
        cartSubtotal: "Patiekalai",
        cartQuantity: "Patiekalų kiekis: {count}",
        pricePerUnit: "už vnt.",
        total: "Iš viso",
        checkoutContinue: "Tęsti užsakymą",
        checkoutTitle: "Atsiskaitymas",
        checkoutNotice: "Kortelės laukams užpildyti naudok pateiktą pavyzdį. Įvesti duomenys nesaugomi ir nesiunčiami.",
        checkoutDelivery: "Pristatymas",
        checkoutStreet: "Gatvė ir namo numeris",
        checkoutCity: "Miestas",
        checkoutCard: "Kortelė",
        checkoutSampleCard: "Užpildyti pavyzdžiu",
        checkoutCardNumber: "Kortelės numeris",
        checkoutExpiry: "Galioja iki",
        checkoutConfirm: "Patvirtinti užsakymą",
        checkoutBack: "Grįžti į krepšelį",
        checkoutMissingStreet: "Įvesk gatvę ir namo numerį.",
        checkoutMissingCity: "Įvesk miestą.",
        checkoutInvalidCard: "Įvesk 4242 4242 4242 4242 arba paspausk „Užpildyti pavyzdžiu“.",
        checkoutInvalidExpiry: "Įvesk galiojimo mėnesį ir metus, pvz., 12/29.",
        checkoutInvalidCvc: "Įvesk trijų skaitmenų CVC kodą.",
        viewOrders: "Peržiūrėti užsakymus",
        orderProgress: "Užsakymo eiga",
        orderTotal: "Užsakymo suma",
        backToMenu: "← Grįžti į meniu",
        emptyCart: "Krepšelis tuščias.",
        chooseDishes: "Pasirink patiekalus iš meniu.",
        remove: "Pašalinti",
        levelNext: "Dar {xp} XP iki {level} lygio.",
        regularReward: "Lygio apdovanojimas",
        milestoneReward: "Etapo apdovanojimas",
        milestoneLabel: "ETAPAS",
        allReviews: "Visi atsiliepimai",
        filterStars: "Rodyti {score} žvaigždučių atsiliepimus",
        rewardUnlocked: "Apdovanojimas atrakintas",
        rewardLocked: "Pasiek šį lygį, kad atrakintum",
        received: "✓ Gauta",
        locked: "🔒 Užrakinta",
        orderAccepted: "Užsakymas priimtas",
        preparing: "Gaminamas",
        onTheWay: "Pakeliui",
        delivered: "Pristatytas",
        preparingDescription: "Virtuvė jau ruošia tavo patiekalus.",
        onTheWayDescription: "Kurjeris paėmė užsakymą ir jau pakeliui.",
        deliveredDescription: "Užsakymas pristatytas. Skanaus!",
        placedDescription: "Tavo užsakymas perduotas virtuvei.",
        levelRewardMessage: "Apdovanojimas pridėtas prie tavo balanso."
    },
    en: {
        balance: "Balance",
        skipContent: "Skip to content",
        mainNavigation: "Main navigation",
        profileDetails: "Profile details",
        cancelAction: "Cancel",
        guestFinish: "Continue browsing",
        guestCheckout: "Continue without an account",
        guestCartHint: "Guest orders aren’t added to order history or eligible for XP.",
        trackOrderAction: "Track order",
        homeLabel: "BoomFood home",
        heroTitle: "What would you like to try?",
        heroCaption: "Explore restaurants and choose your favourite dishes.",
        restaurants: "Restaurants",
        profile: "Profile",
        logout: "Log out",
        language: "Language",
        settings: "Settings",
        account: "BOOMFOOD ACCOUNT",
        changePhoto: "Change photo",
        profileName: "Profile name",
        saveName: "Save name",
        favourites: "Favourites",
        activeOrders: "Active orders",
        activeOrdersEmpty: "There are no active orders.",
        orderHistory: "Purchase history",
        backToProfile: "← Back to profile",
        preferences: "PREFERENCES",
        appearance: "Appearance",
        themeHint: "Choose light or dark mode.",
        lightMode: "Light",
        darkMode: "Dark",
        deleteAccount: "Clear device data",
        deleteAccountHint: "Clear this account’s local history, photo and rewards.",
        localDataNotice: "Your account data is stored in this browser.",
        walletBalance: "Balance",
        levelWalletHint: "Level rewards are added to your balance.",
        viewReviews: "View reviews",
        backToRestaurant: "← Back to restaurant",
        restaurantReviews: "RESTAURANT REVIEWS",
        leaveReview: "Leave a review",
        yourName: "Name",
        rating: "Rating",
        comment: "Comment",
        publishReview: "Post review",
        menu: "Menu",
        add: "Add",
        reviewCount: "reviews",
        noReviews: "No reviews yet.",
        profileSaved: "Profile name saved.",
        cooldown: "You can change your name again in",
        minute: "min.",
        reviewSaved: "Review posted.",
        deleteConfirm: "Clear this account’s history, photo and rewards on this device?",
        loggedOut: "You’re logged out.",
        photoTooLarge: "Could not process this photo. Try another file.",
        historyEmpty: "Delivered orders will appear here.",
        order: "Order",
        products: "items",
        noName: "Enter a profile name (2–30 characters).",
        imageOnly: "Choose an image file.",
        backToRestaurants: "← All restaurants",
        back: "← Back",
        levelCenterTitle: "Level system",
        levelLabel: "Level",
        levelReached: "You reached a new level!",
        levelContinue: "Great!",
        levelCenterHint: "Earn XP from orders, level up and unlock rewards.",
        currentLevel: "CURRENT LEVEL",
        progressToNext: "Progress to next level",
        levelHowTo: "You earn XP when placing an order and extra XP when it is delivered.",
        totalXP: "Total XP earned",
        allOrderXP: "XP from all orders",
        unlockedMilestones: "Unlocked milestones",
        milestoneHint: "Every 5 levels unlocks a bigger reward",
        rewardPath: "Reward path",
        rewardPathHint: "Earn a reward with each new level. Every fifth level unlocks a bigger reward.",
        yourCart: "Your cart",
        cartSubtotal: "Items",
        cartQuantity: "Items: {count}",
        pricePerUnit: "each",
        total: "Total",
        checkoutContinue: "Continue to checkout",
        checkoutTitle: "Checkout",
        checkoutNotice: "Use the example to fill in the card fields. Your entries are neither stored nor sent.",
        checkoutDelivery: "Delivery",
        checkoutStreet: "Street and house number",
        checkoutCity: "City",
        checkoutCard: "Card",
        checkoutSampleCard: "Fill in example",
        checkoutCardNumber: "Card number",
        checkoutExpiry: "Expiry date",
        checkoutConfirm: "Confirm order",
        checkoutBack: "Back to cart",
        checkoutMissingStreet: "Enter the street and house number.",
        checkoutMissingCity: "Enter a city.",
        checkoutInvalidCard: "Enter 4242 4242 4242 4242 or select ‘Fill in example’.",
        checkoutInvalidExpiry: "Enter the expiry date as MM/YY, for example 12/29.",
        checkoutInvalidCvc: "Enter a three-digit CVC.",
        viewOrders: "View orders",
        orderProgress: "Order progress",
        orderTotal: "Order total",
        backToMenu: "← Back to menu",
        emptyCart: "Your cart is empty.",
        chooseDishes: "Choose dishes from a menu.",
        remove: "Remove",
        levelNext: "{xp} XP left to level {level}.",
        regularReward: "Level reward",
        milestoneReward: "Milestone reward",
        milestoneLabel: "MILESTONE",
        allReviews: "All reviews",
        filterStars: "Show {score}-star reviews",
        rewardUnlocked: "Reward unlocked",
        rewardLocked: "Reach this level to unlock",
        received: "✓ Received",
        locked: "🔒 Locked",
        orderAccepted: "Order received",
        preparing: "Preparing",
        onTheWay: "On the way",
        delivered: "Delivered",
        preparingDescription: "The kitchen is preparing your dishes.",
        onTheWayDescription: "The courier picked up your order and is on the way.",
        deliveredDescription: "Your order has been delivered. Enjoy!",
        placedDescription: "Your order has been sent to the kitchen.",
        levelRewardMessage: "The reward was added to your balance."
    }
};

function t(key) {
    return TEXT[currentLanguage]?.[key] || TEXT.lt[key] || key;
}

function applyLanguage() {
    document.documentElement.lang = currentLanguage;

    document.querySelectorAll("[data-i18n]").forEach(node => {
        const value = t(node.dataset.i18n);
        if (value) node.textContent = value;
    });

    const languageSelect = document.getElementById("languageSelect");
    if (languageSelect) languageSelect.value = currentLanguage;
    refreshAccountUI();

    const reviewNameInput = document.getElementById("reviewName");
    const reviewTextInput = document.getElementById("reviewText");
    const profileNameInput = document.getElementById("profileNameInput");

    if (reviewNameInput) reviewNameInput.placeholder = currentLanguage === "en" ? "Your name" : "Tavo vardas";
    if (reviewTextInput) reviewTextInput.placeholder = currentLanguage === "en" ? "Share your thoughts..." : "Pasidalink savo nuomone...";
    if (profileNameInput) profileNameInput.placeholder = currentLanguage === "en" ? "Your name" : "Tavo vardas";

    const ratingOptions = document.querySelectorAll("#reviewRating option");
    const ratingLabels = currentLanguage === "en"
        ? ["Excellent", "Good", "Average", "Poor", "Bad"]
        : ["Puikiai", "Gerai", "Vidutiniškai", "Prastai", "Blogai"];

    ratingOptions.forEach((option, index) => {
        option.textContent = `${"★".repeat(5 - index)}${"☆".repeat(index)} – ${ratingLabels[index]}`;
    });

    localizeCatalog();
    renderRestaurants();
    renderHistory();
    renderProfile();
    renderCart();
    if (document.getElementById("levelView").hidden) renderLevelUI();
    else renderLevelCenter();

    if (!document.getElementById("menuView").hidden) renderMenu();
    if (!document.getElementById("reviewsView").hidden) renderRestaurantReviews();
}

function applyTheme() {
    document.documentElement.dataset.theme = currentTheme;
    document.querySelector('meta[name="theme-color"]').content =
        getComputedStyle(document.documentElement).getPropertyValue("--page").trim();
    document.querySelectorAll("[data-theme-choice]").forEach(button => {
        const selected = button.dataset.themeChoice === currentTheme;
        button.classList.toggle("selected", selected);
        button.setAttribute("aria-pressed", String(selected));
    });
    writeStoredValue(STORAGE_KEYS.theme, currentTheme);
}

function saveXP() {
    if (accountId) writeStoredValue(accountStorageKey(STORAGE_KEYS.xp), xp - baseAccountXP);
}

const stepNames = [
    "Užsakymas priimtas",
    "Gaminamas",
    "Pakeliui",
    "Pristatytas"
];
const deliveryStepMs = 4000;
const deliveredStep = stepNames.length - 1;

function getOrderStep(order) {
    if (Number.isInteger(order.statusIndex)) {
        return Math.min(deliveredStep, Math.max(0, order.statusIndex));
    }

    return Math.max(0, stepNames.indexOf(order.status), [
        TEXT.en.orderAccepted, TEXT.en.preparing, TEXT.en.onTheWay, TEXT.en.delivered
    ].indexOf(order.status));
}

function getLocalizedStepNames() {
    return currentLanguage === "en"
        ? [t("orderAccepted"), t("preparing"), t("onTheWay"), t("delivered")]
        : stepNames;
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function saveHistory() {
    if (accountId) writeStoredValue(accountStorageKey(STORAGE_KEYS.history), orderHistory);
}

function renderHistory() {
    const activeList = document.getElementById("activeOrdersList");
    const historyList = document.getElementById("historyList");
    const activeCount = document.getElementById("activeOrdersCount");
    const historyCount = document.getElementById("historyCount");
    if (!signedIn) {
        activeCount.textContent = historyCount.textContent = "";
        activeList.replaceChildren();
        historyList.replaceChildren();
        return;
    }

    const openOrders = new Set([...document.querySelectorAll(".history-list details[open]")]
        .map(card => card.dataset.orderId));
    const focusedOrder = document.activeElement?.closest(".history-list details")?.dataset.orderId;
    const active = [];
    const delivered = [];

    for (const order of orderHistory) {
        (getOrderStep(order) === deliveredStep ? delivered : active).push(order);
    }

    for (const [orders, list, count, emptyKey] of [
        [active, activeList, activeCount, "activeOrdersEmpty"],
        [delivered, historyList, historyCount, "historyEmpty"]
    ]) {
        count.textContent = String(orders.length);
        const markup = orders.length
            ? orders.map(order => renderOrderCard(order, openOrders.has(String(order.id)))).join("")
            : `<div class="empty-history"><p>${t(emptyKey)}</p>${
                emptyKey === "historyEmpty" ? `<button type="button" class="catalog-link" data-browse-history>${t("allRestaurants")}</button>` : ""
            }</div>`;
        if (list.innerHTML !== markup) list.innerHTML = markup;
    }

    if (focusedOrder && document.activeElement === document.body) {
        [...document.querySelectorAll(".history-list details")]
            .find(card => card.dataset.orderId === focusedOrder)
            ?.querySelector("summary").focus({preventScroll: true});
    }
}

function renderOrderCard(order, expanded) {
    const parsedDate = new Date(order.createdAt);
    const dateLabel = Number.isNaN(parsedDate.getTime())
        ? "—"
        : new Intl.DateTimeFormat(
            currentLanguage === "en" ? "en-GB" : "lt-LT",
            { dateStyle: "medium", timeStyle: "short" }
        ).format(parsedDate);
    const orderItems = Array.isArray(order.items) ? order.items : [];
    let itemCount = 0;
    const lines = orderItems.map(item => {
        const quantity = Math.max(1, Number(item.quantity) || 1);
        itemCount += quantity;
        const dish = items.find(product => product.name === item.name)
            || discontinuedDishes.find(product => product.name === item.name);
        const photo = dish?.image
            ? `<img class="history-item-photo" src="${escapeHTML(dish.image)}" alt="" loading="lazy">`
            : "";
        return `<li><span class="history-item-label">${photo}<span>${escapeHTML(dishName(dish || item))} ×${quantity}</span></span><strong>${formatMoney((Number(item.price) || 0) * quantity)}</strong></li>`;
    }).join("");
    const restaurantNames = [...new Set(orderItems.map(item => item.restaurant).filter(Boolean))].join(", ");
    const active = getOrderStep(order) < deliveredStep;

    return `<details class="history-card history-detail" data-order-id="${escapeHTML(order.id)}"${expanded ? " open" : ""}>
            <summary class="history-summary">
                <span class="history-summary-main">
                    <span class="history-id">${t("order")} #${escapeHTML(order.id)}</span>
                    ${restaurantNames ? `<span class="history-restaurants">${escapeHTML(restaurantNames)}</span>` : ""}
                    <span class="history-date">${escapeHTML(dateLabel)}</span>
                </span>
                <span class="history-summary-right">
                    <span class="history-status">${escapeHTML(getLocalizedStepNames()[getOrderStep(order)])}</span>
                    <strong class="history-total">${formatMoney(Number(order.total) || 0)}</strong>
                    <span class="history-chevron" aria-hidden="true">⌄</span>
                </span>
            </summary>
            <div class="history-detail-body">
                <ul class="history-items">${lines}</ul>
                ${Number.isFinite(order.deliveryFee) ? `<div class="history-delivery-fee"><span>${t("deliveryFee")}</span><strong>${formatMoney(order.deliveryFee)}</strong></div>` : ""}
                <div class="history-bottom">
                    <span class="history-date">${itemCount} ${t("products")}</span>
                    <strong class="history-total">${formatMoney(Number(order.total) || 0)}</strong>
                </div>
                ${active ? `<button class="secondary-button history-track-button" type="button" data-track-order="${escapeHTML(order.id)}">${t("trackOrderAction")}</button>` : ""}
            </div>
        </details>`;
}

function renderProfile() {
    const name = document.getElementById("profileNameDisplay");
    const input = document.getElementById("profileNameInput");
    const summary = document.getElementById("profileLevelSummary");
    const headerAvatar = document.getElementById("headerAvatar");
    const avatarInitial = document.getElementById("profileAvatarInitial");
    const avatarImage = document.getElementById("profileAvatarImage");

    if (name) name.textContent = profileData.name;
    if (input && document.activeElement !== input) input.value = profileData.name;

    if (summary) {
        summary.textContent = `${getCurrentLevel()} ${currentLanguage === "en" ? "level" : "lygis"} · ${xp.toLocaleString("lt-LT")} XP`;
    }

    if (headerAvatar) {
        if (!signedIn) {
            headerAvatar.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a7 7 0 0 1 14 0v1"/></svg>';
        } else if (profileData.avatar) {
            headerAvatar.innerHTML = `<img src="${profileData.avatar}" alt="">`;
        } else {
            headerAvatar.textContent = (profileData.name.trim()[0] || "B").toUpperCase();
        }
    }

    if (avatarInitial) {
        avatarInitial.textContent = (profileData.name.trim()[0] || "B").toUpperCase();
    }

    if (avatarImage) {
        if (profileData.avatar) {
            avatarImage.src = profileData.avatar;
            avatarImage.hidden = false;
            if (avatarInitial) avatarInitial.hidden = true;
        } else {
            avatarImage.removeAttribute("src");
            avatarImage.hidden = true;
            if (avatarInitial) avatarInitial.hidden = false;
        }
    }

    updateNameCooldown();
}

function updateNameCooldown() {
    const hint = document.getElementById("nameCooldown");
    const saveButton = document.getElementById("saveProfileName");

    if (!hint || !saveButton) return;

    const remaining = Math.max(
        0,
        30 * 60 * 1000 - (Date.now() - profileData.lastNameChangeAt)
    );

    saveButton.disabled = remaining > 0 || savingProfileName;

    if (remaining > 0) {
        const mins = Math.ceil(remaining / 60000);
        hint.textContent = `${t("cooldown")} ${mins} ${t("minute")}`;
    } else {
        hint.textContent = currentLanguage === "en"
            ? "You can update your profile name every 30 minutes."
            : "Vardą galima keisti kas 30 minučių.";
    }
}

function setTab(viewName) {
    const views = {
        menu: "menuView",
        restaurants: "restaurantsView",
        reviews: "reviewsView",
        profile: "profileView",
        settings: "settingsView",
        level: "levelView"
    };

    if (!Object.prototype.hasOwnProperty.call(views, viewName)) return;
    if ((viewName === "profile" || viewName === "settings") && !signedIn) {
        openAuth();
        return;
    }

    Object.entries(views).forEach(([name, id]) => {
        const view = document.getElementById(id);
        if (view) view.hidden = name !== viewName;
    });

    if (viewName === "profile") {
        renderProfile();
        renderHistory();
    }

    if (viewName === "reviews") renderRestaurantReviews();
    if (viewName === "settings") applyTheme();
    if (viewName === "level") renderLevelCenter();
    if (viewName === "restaurants") renderRestaurants();
}

function goHome() {
    const delivery = document.getElementById("deliveryOverlay");
    const cartOverlay = document.getElementById("cartOverlay");

    if (delivery && !delivery.hidden) closeDelivery();

    if (cartOverlay && !cartOverlay.hidden) closeCart();

    hideLevelUp();
    catalogOrigin = null;
    document.getElementById("catalogSearch").value = "";
    document.getElementById("sortRestaurants").value = "default";
    catalogFilter = "all";
    setTab("restaurants");
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.getElementById("restaurantsTitle").focus({preventScroll: true});
}

// Restoranai ir patiekalai.
const restaurants = [
    {
        id: "lt",
        name: "Lietuviška Virtuvė",
        icon: "🥟",
        image: "images/restaurants/lietuviska-virtuve.webp",
        delivery: { fee: 1.49, minutes: [20, 30] },
        dishes: [
            {
                name: "Cepelinai su mėsa", nameEn: "Meat-filled cepelinai", price: 7.9, image: "images/dishes/lietuviska-virtuve/cepelinai.webp",
                description: {
                    lt: "Bulviniai cepelinai su mėsos įdaru, patiekiami šilti su spirgučiais ir žalumynais.",
                    en: "Potato dumplings with a savoury meat filling, served warm with crispy bacon bits and herbs."
                }
            },
            {
                name: "Šaltibarščiai", nameEn: "Cold beetroot soup", price: 4.8, image: "images/dishes/lietuviska-virtuve/saltibarsciai.webp",
                photoFocus: "50% 72%",
                description: {
                    lt: "Šalta burokėlių ir kefyro sriuba su agurkais, krapais ir virtu kiaušiniu. Šalia – virtos bulvės.",
                    en: "Chilled beetroot and kefir soup with cucumber, dill and boiled egg, served with boiled potatoes."
                }
            },
            {
                name: "Bulvių kugelis", nameEn: "Kugelis potato bake", price: 6.5, image: "images/dishes/lietuviska-virtuve/bulviu-kugelis.webp",
                description: {
                    lt: "Orkaitėje keptas tarkuotų bulvių plokštainis su auksine plutele ir šaukštu grietinės.",
                    en: "Oven-baked grated potato pudding with a golden crust and a spoonful of sour cream."
                }
            },
            {
                name: "Kibinai (3 vnt.)", nameEn: "Kibinai pastries (3 pcs)", price: 5.9, image: "images/dishes/lietuviska-virtuve/kibinai.webp",
                description: {
                    lt: "Trys auksiniai tešlos pyragėliai su sultingu mėsos įdaru ir traškiu užspaustu krašteliu.",
                    en: "Three golden pastries with a juicy meat filling and crisp crimped edges."
                }
            },
            {
                name: "Bulviniai blynai", nameEn: "Potato pancakes", price: 6.2, image: "images/dishes/lietuviska-virtuve/bulviniai-blynai.webp",
                description: {
                    lt: "Keptuvėje apskrudinti tarkuotų bulvių blynai, patiekiami su grietine.",
                    en: "Pan-fried grated potato pancakes with crisp edges, served with sour cream."
                }
            }
        ]
    },
    {
        id: "pizza",
        name: "Pizza Corner",
        icon: "🍕",
        image: "images/restaurants/pizza-corner.webp",
        delivery: { fee: 1.99, minutes: [30, 40] },
        dishes: [
            {
                name: "Pica Margarita", nameEn: "Margherita pizza", price: 9.5, image: "images/dishes/pizza-corner/margarita.webp",
                description: {
                    lt: "Klasikinė pica su pomidorų padažu, lydyta mocarela ir šviežiais bazilikais.",
                    en: "Classic pizza with tomato sauce, melted mozzarella and fresh basil."
                }
            },
            {
                name: "Pica Pepperoni", nameEn: "Pepperoni pizza", price: 10.9, image: "images/dishes/pizza-corner/pepperoni.webp",
                description: {
                    lt: "Pica su pomidorų padažu, lydytu sūriu ir pikantiškomis peperoni dešros riekelėmis.",
                    en: "Pizza with tomato sauce, melted cheese and slices of spicy pepperoni."
                }
            },
            {
                name: "Pica Keturi sūriai", nameEn: "Four-cheese pizza", price: 11.5, image: "images/dishes/pizza-corner/keturi-suriai.webp",
                description: {
                    lt: "Sodri pica su keturių lydytų sūrių deriniu ir auksiniu, traškiu krašteliu.",
                    en: "A rich four-cheese pizza with a crisp, golden crust."
                }
            },
            {
                name: "Pica Hawaii", nameEn: "Hawaiian pizza", price: 10.5, image: "images/dishes/pizza-corner/hawaii.webp",
                description: {
                    lt: "Saldžiarūgštės ananasų skiltelės, kumpis ir lydytas sūris ant pomidorų padažu padengto picos pagrindo.",
                    en: "Sweet-tangy pineapple, ham and melted cheese on a tomato-based pizza."
                }
            },
            {
                name: "Calzone", price: 9.9, image: "images/dishes/pizza-corner/calzone.webp",
                photoFocus: "50% 56%",
                description: {
                    lt: "Orkaitėje kepta perlenkta pica su kumpiu ir lydytu sūriu. Tešla išorėje traški, o įdaras minkštas.",
                    en: "Oven-baked folded pizza with ham and melted cheese, with a crisp crust and a soft filling."
                }
            }
        ]
    },
    {
        id: "burger",
        name: "Burger House",
        icon: "🍔",
        image: "images/restaurants/burger-house.webp",
        delivery: { fee: 1.49, minutes: [20, 35] },
        dishes: [
            {
                name: "Klasikinis burgeris", nameEn: "Classic burger", price: 7.5, image: "images/dishes/burger-house/klasikinis-burgeris.webp",
                description: {
                    lt: "Jautienos paplotėlis, salotos, pomidorai ir lydytas sūris skrudintoje sezamų bandelėje.",
                    en: "A beef patty, lettuce, tomato and melted cheese in a toasted sesame bun."
                }
            },
            {
                name: "Sūrio burgeris", nameEn: "Cheeseburger", price: 8.2, image: "images/dishes/burger-house/surio-burgeris.webp",
                photoFocus: "50% 56%",
                description: {
                    lt: "Jautienos paplotėliai su gausiu lydyto sūrio sluoksniu ir kreminiu padažu sezamų bandelėje.",
                    en: "Beef patties layered with generous melted cheese and creamy sauce in a sesame bun."
                }
            },
            {
                name: "Bekono burgeris", nameEn: "Bacon burger", price: 8.9, image: "images/dishes/burger-house/bekono-burgeris.webp",
                photoFocus: "50% 57%",
                description: {
                    lt: "Jautienos paplotėlis su traškiu bekonu, lydytu sūriu ir raudonaisiais svogūnais minkštoje bandelėje.",
                    en: "A beef patty with crispy bacon, melted cheese and red onion in a soft bun."
                }
            },
            {
                name: "Vištienos burgeris", nameEn: "Chicken burger", price: 7.9, image: "images/dishes/burger-house/vistienos-burgeris.webp",
                photoFocus: "50% 57%",
                description: {
                    lt: "Traški vištiena su salotomis, lydytu sūriu ir kreminiu padažu sezamų bandelėje.",
                    en: "Crispy chicken with lettuce, melted cheese and creamy sauce in a sesame bun."
                }
            },
            {
                name: "Veggie burgeris", nameEn: "Veggie burger", price: 7.8, image: "images/dishes/burger-house/veggie-burgeris.webp",
                description: {
                    lt: "Daržovių burgeris su salotomis, pomidorais, svogūnais ir padažu minkštoje bandelėje.",
                    en: "A veggie burger with lettuce, tomato, onion and sauce in a soft bun."
                }
            }
        ]
    },
    {
        id: "sushi",
        name: "Sushi Point",
        icon: "🍣",
        image: "images/restaurants/sushi-point.webp",
        delivery: { fee: 2.29, minutes: [35, 45] },
        dishes: [
            {
                name: "Suši rinkinys", nameEn: "Sushi platter", price: 12.9, image: "images/dishes/sushi-point/susi-rinkinys.webp",
                description: {
                    lt: "Įvairių sušių rinkinys su ritinėliais ir nigiri. Tinka keliems skoniams paragauti.",
                    en: "An assorted sushi platter with rolls and nigiri, ideal for trying several flavours."
                }
            },
            {
                name: "Kalifornijos ritiniai", nameEn: "California rolls", price: 9.9, image: "images/dishes/sushi-point/kalifornijos-ritiniai.webp",
                photoFocus: "50% 55%",
                description: {
                    lt: "Ryžių ritinėliai su avokadu, agurku ir krabų skonio įdaru, apibarstyti sezamais.",
                    en: "Rice rolls with avocado, cucumber and a crab-style filling, finished with sesame seeds."
                }
            },
            {
                name: "Lašišos burgeris", nameEn: "Salmon burger", price: 8.5, image: "images/dishes/sushi-point/lasisos-burgeris.webp",
                photoFocus: "50% 53%",
                description: {
                    lt: "Traški lašiša minkštoje bandelėje su salotomis, sūriu ir kreminiu padažu. Šalia – bulvytės ir citrina.",
                    en: "Crispy salmon in a soft bun with lettuce, cheese and creamy sauce, served with fries and lemon."
                }
            },
            {
                name: "Miso sriuba", nameEn: "Miso soup", price: 3.9, image: "images/dishes/sushi-point/miso-sriuba.webp",
                photoFocus: "50% 69%",
                description: {
                    lt: "Šiltas miso sultinys su tofu kubeliais, grybais ir svogūnų laiškais.",
                    en: "Warm miso broth with cubes of tofu, mushrooms and spring onion."
                }
            },
            {
                name: "Edamame", price: 4.2, image: "images/dishes/sushi-point/edamame.webp",
                description: {
                    lt: "Šiltos žaliosios sojų pupelės ankštyse, pagardintos sezamais. Valgomos išlukštentos.",
                    en: "Warm green soybeans served in their pods and topped with sesame. Pop the beans out to eat."
                }
            }
        ]
    },
    {
        id: "green",
        name: "Green Bite",
        icon: "🥗",
        image: "images/restaurants/green-bite.webp",
        delivery: { fee: 1.79, minutes: [25, 35] },
        dishes: [
            {
                name: "Cezario salotos", nameEn: "Caesar salad", price: 7.2, image: "images/dishes/green-bite/cezario-salotos.webp",
                description: {
                    lt: "Traškios salotos su kepta vištiena, skrebučiais, kietuoju sūriu ir kreminiu Cezario padažu.",
                    en: "Crisp lettuce with grilled chicken, croutons, hard cheese and creamy Caesar dressing."
                }
            },
            {
                name: "Veganiškas bowl", nameEn: "Vegan bowl", price: 8.9, image: "images/dishes/green-bite/veganiskas-bowl.webp",
                description: {
                    lt: "Dubuo su avokadu, agurkais, brokoliais, edamame pupelėmis ir grūdais.",
                    en: "A bowl of avocado, cucumber, broccoli, edamame and grains."
                }
            },
            {
                name: "Humusas su daržovėmis", nameEn: "Hummus with vegetables", price: 5.5, image: "images/dishes/green-bite/humusas.webp",
                photoFocus: "50% 55%",
                description: {
                    lt: "Kreminė avinžirnių užtepėlė su alyvuogių aliejumi ir traškiomis daržovių lazdelėmis.",
                    en: "Creamy chickpea hummus with olive oil and crunchy vegetable sticks."
                }
            },
            {
                name: "Žaliasis smoothie", nameEn: "Green smoothie", price: 4.5, image: "images/dishes/green-bite/zaliasis-smoothie.webp",
                description: {
                    lt: "Tirštas žaliasis kokteilis iš špinatų, bananų ir kivių.",
                    en: "A thick green smoothie blended with spinach, banana and kiwi."
                }
            },
            {
                name: "Veganiškas wrap", nameEn: "Vegan wrap", price: 6.9, image: "images/dishes/green-bite/veganiskas-wrap.webp",
                description: {
                    lt: "Minkšta tortilija su lapinėmis salotomis, traškiomis daržovėmis ir augaliniu įdaru.",
                    en: "A soft tortilla packed with leafy greens, crunchy vegetables and a plant-based filling."
                }
            }
        ]
    }
];

const items = restaurants.flatMap(restaurant =>
    restaurant.dishes.map(dish => ({
        ...dish,
        restaurant: restaurant.name,
        restaurantId: restaurant.id
    }))
);

// Keep previously saved nigiri orders separate from the new salmon burger.
const discontinuedDishes = [
    { name: "Lašišos nigiri (4 vnt.)", nameEn: "Salmon nigiri (4 pcs)", price: 8.5, restaurant: "Sushi Point", restaurantId: "sushi" }
];
const storedCart = readStoredValue(STORAGE_KEYS.cart, []);

if (Array.isArray(storedCart)) {
    cart = storedCart.map(entry => {
        const name = typeof entry === "string" ? entry : entry?.name;
        return items.find(product => product.name === name)
            || discontinuedDishes.find(product => product.name === name);
    }).filter(Boolean);
}

let selectedRestaurant = restaurants[0].id;

const restaurantCategories = {
    lt: "Lietuviška virtuvė",
    pizza: "Picos ir itališki skoniai",
    burger: "Mėsainiai",
    sushi: "Sušiai ir azijietiški patiekalai",
    green: "Salotos ir sveikesni pasirinkimai"
};

const seedReviews = {
    lt: [
        ["Austėja", 5, "Cepelinai priminė namuose gamintus. Porcija soti, o šaltibarščiai labai gaivūs."],
        ["Mantas", 4, "Kugelis skanus, tik norėtųsi šiek tiek daugiau padažo."],
        ["Gabija", 5, "Labai patiko kibinai ir greitas užsakymo paruošimas."],
        ["Paulius", 4, "Geras tradicinis maistas, kainos visai normalios."],
        ["Ieva", 3, "Skonis geras, bet bulviniai blynai galėtų būti traškesni."],
        ["Lukas", 5, "Puikus pasirinkimas, kai norisi lietuviško maisto."]
    ],
    pizza: [
        ["Greta", 5, "Pepperoni pica su daug sūrio – tikrai užsisakysiu dar."],
        ["Nojus", 4, "Plona plutelė ir geras padažas. Calzone taip pat patiko."],
        ["Emilija", 3, "Pica skani, bet tikėjausi traškesnių kraštų."],
        ["Dovydas", 5, "Keturių sūrių pica viena geriausių šiame meniu."],
        ["Karolina", 4, "Gera porcija ir subalansuotas skonis."],
        ["Tadas", 4, "Hawaii pica nustebino – ananasas čia tikrai tinka."]
    ],
    burger: [
        ["Jonas", 4, "Sūrio burgeris sotus, mėsa gerai iškepta."],
        ["Viktorija", 5, "Bekono burgeris labai geras, patiko padažas."],
        ["Rokas", 3, "Skonis neblogas, bet bandelė buvo kiek sausa."],
        ["Monika", 4, "Vištienos burgeris lengvesnis, bet vis tiek sotus."],
        ["Simas", 5, "Didelė porcija ir geras ingredientų santykis."],
        ["Eglė", 3, "Norėtųsi daugiau daržovių, tačiau bendrai visai gerai."]
    ],
    sushi: [
        ["Lina", 5, "Sušiai atrodė švieži, ryžiai gerai paruošti."],
        ["Arnas", 4, "Kalifornijos ritiniai puikūs, miso sriuba taip pat patiko."],
        ["Viltė", 5, "Lašišos nigiri buvo labai skanūs."],
        ["Darius", 3, "Skonis geras, bet rinkinyje norėtųsi daugiau įvairovės."],
        ["Ugnė", 4, "Tvarkingas meniu ir geras skonių balansas."],
        ["Kamilė", 5, "Edamame ir sušiai – puikus derinys."]
    ],
    green: [
        ["Rūta", 5, "Cezario salotos šviežios, padažas labai geras."],
        ["Andrius", 5, "Veganiškas bowl sotus ir spalvingas."],
        ["Miglė", 4, "Humusas skanus, daržovės traškios."],
        ["Erikas", 5, "Smoothie gaivus, ne per saldus."],
        ["Saulė", 4, "Geras pasirinkimas lengvesniems pietums."],
        ["Nedas", 3, "Wrap skanus, bet norėtųsi šiek tiek didesnės porcijos."]
    ]
};

let reviewsByRestaurant = readStoredValue(STORAGE_KEYS.reviewsByRestaurant, null);

if (!reviewsByRestaurant || typeof reviewsByRestaurant !== "object" || Array.isArray(reviewsByRestaurant)) {
    reviewsByRestaurant = {};

    restaurants.forEach(restaurant => {
        reviewsByRestaurant[restaurant.id] = (seedReviews[restaurant.id] || []).map((review, index) => ({
            id: `${restaurant.id}-seed-${index + 1}`,
            name: review[0],
            rating: review[1],
            comment: review[2],
            createdAt: new Date(Date.now() - (index + 1) * 86400000).toISOString(),
            dateLabel: `${index + 1} d. prieš`,
            source: "seed"
        }));
    });

    // Migruojami tik seni atsiliepimai, kurie jau turi restorano ID.
    // Restoranas senam bendram atsiliepimui nespėjamas.
    const legacyReviews = readStoredValue(STORAGE_KEYS.reviews, []);

    if (Array.isArray(legacyReviews)) {
        legacyReviews
            .filter(review => review && review.restaurantId && reviewsByRestaurant[review.restaurantId])
            .forEach(review => {
                reviewsByRestaurant[review.restaurantId].unshift({
                    ...review,
                    id: review.id || `legacy-${Date.now()}-${Math.random()}`,
                    source: "user"
                });
            });
    }

    writeStoredValue(STORAGE_KEYS.reviewsByRestaurant, reviewsByRestaurant);
}

restaurants.forEach(restaurant => {
    if (!Array.isArray(reviewsByRestaurant[restaurant.id])) {
        reviewsByRestaurant[restaurant.id] = [];
    }
});

function saveRestaurantReviews() {
    writeStoredValue(STORAGE_KEYS.reviewsByRestaurant, reviewsByRestaurant);
}

function getRestaurantReviews(id) {
    return Array.isArray(reviewsByRestaurant[id]) ? reviewsByRestaurant[id] : [];
}

function getRestaurantRating(id) {
    const reviews = getRestaurantReviews(id);
    if (!reviews.length) return { average: 0, count: 0 };

    return {
        average: reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviews.length,
        count: reviews.length
    };
}

function starsFor(rating) {
    const rounded = Math.round(rating);
    return "★".repeat(rounded) + "☆".repeat(5 - rounded);
}

let reviewFilter = 0;
let reviewFilterRestaurant = "";

function renderRestaurantReviews() {
    const restaurant = restaurants.find(item => item.id === selectedRestaurant);
    const list = document.getElementById("reviewList");

    if (!restaurant || !list) return;
    if (reviewFilterRestaurant !== restaurant.id) {
        reviewFilterRestaurant = restaurant.id;
        reviewFilter = 0;
    }

    const stats = getRestaurantRating(restaurant.id);

    document.getElementById("reviewsTitle").textContent = currentLanguage === "en"
        ? `${restaurant.name} reviews`
        : `${restaurant.name} atsiliepimai`;

    const locale = currentLanguage === "en" ? "en-IE" : "lt-LT";
    const rating = stats.average.toLocaleString(locale, {minimumFractionDigits: 1, maximumFractionDigits: 1});
    const plural = new Intl.PluralRules(locale).select(stats.count);
    const reviewWord = (currentLanguage === "en" ? {one: "review", other: "reviews"}
        : {one: "atsiliepimas", few: "atsiliepimai", other: "atsiliepimų"})[plural];
    document.getElementById("reviewRestaurantName").textContent = `${stats.count} ${reviewWord}`;

    document.getElementById("ratingSummary").textContent =
        stats.count ? `★ ${rating} / 5` : "";

    const reviews = getRestaurantReviews(restaurant.id);
    const dateFormat = new Intl.DateTimeFormat(locale, {dateStyle: "medium"});
    const distribution = Array.from({length: 5}, (_, index) => {
        const score = 5 - index;
        const count = reviews.filter(review => Number(review.rating) === score).length;
        return `<button type="button" class="rating-filter" data-review-score="${score}" aria-pressed="${reviewFilter === score}" aria-controls="reviewList" aria-label="${t("filterStars").replace("{score}", score)}"${count ? "" : " disabled"}><span>${score} ★</span><meter min="0" max="${stats.count || 1}" value="${count}" aria-hidden="true"></meter><span>${count}</span></button>`;
    });
    document.getElementById("reviewDistribution").innerHTML = stats.count > 5
        ? distribution.join("") + `<button type="button" class="catalog-link review-filter-reset" data-review-score="0" aria-controls="reviewList"${reviewFilter ? "" : " hidden"}>${t("allReviews")}</button>`
        : "";

    const visibleReviews = reviewFilter ? reviews.filter(review => Number(review.rating) === reviewFilter) : reviews;
    list.innerHTML = visibleReviews.length
        ? visibleReviews.map(review => {
            const date = new Date(review.createdAt);
            const dateLabel = Number.isFinite(date.getTime()) ? dateFormat.format(date) : review.dateLabel || "";
            return `
            <article class="review-card">
                <div class="review-top">
                    <strong>${escapeHTML(review.name)}</strong>
                    <span class="stars">${starsFor(Number(review.rating) || 0)}</span>
                </div>
                <p>„${escapeHTML(review.comment)}“</p>
                <span class="review-author">${escapeHTML(dateLabel)}</span>
            </article>
        `;
        }).join("")
        : `<div class="empty-history">${t("noReviews")}</div>`;

    const reviewName = document.getElementById("reviewName");
    if (signedIn && !reviewName.value && profileData.name !== "BoomFood User") reviewName.value = profileData.name;
}

const restaurantCategoriesEnglish = {
    lt: "Lithuanian cuisine",
    pizza: "Pizza and Italian food",
    burger: "Burgers",
    sushi: "Sushi and Asian food",
    green: "Salads and healthy choices"
};

initCatalog();
renderHistory();

document.getElementById("writeReviewButton").addEventListener("click", () => {
    const formTitle = document.getElementById("reviewFormTitle");
    formTitle.scrollIntoView({block: "start", behavior: reducedMotion.matches ? "instant" : "smooth"});
    formTitle.focus({preventScroll: true});
});

document.getElementById("reviewDistribution").addEventListener("click", event => {
    const button = event.target.closest("[data-review-score]");
    if (!button) return;
    const score = Number(button.dataset.reviewScore);
    reviewFilter = reviewFilter === score ? 0 : score;
    renderRestaurantReviews();
    event.currentTarget.querySelector(`[data-review-score="${score || 5}"]`)?.focus({preventScroll: true});
});

document.getElementById("reviewForm")?.addEventListener("submit", event => {
    event.preventDefault();

    const form = event.currentTarget;
    const name = form.elements.namedItem("name").value.trim();
    const rating = Number(form.elements.namedItem("rating").value);
    const comment = form.elements.namedItem("comment").value.trim();
    const message = document.getElementById("reviewMessage");

    if (!name || !comment || !Number.isInteger(rating) || rating < 1 || rating > 5) {
        message.textContent = currentLanguage === "en"
            ? "Please complete all fields and choose a rating."
            : "Užpildyk visus laukus ir pasirink įvertinimą.";
        return;
    }

    reviewsByRestaurant[selectedRestaurant].unshift({
        id: `user-${Date.now()}`,
        name: name.slice(0, 40),
        rating,
        comment: comment.slice(0, 500),
        createdAt: new Date().toISOString(),
        source: "user"
    });

    saveRestaurantReviews();
    renderRestaurantReviews();
    renderRestaurants();
    updateMenuRating();
    form.reset();
    form.elements.namedItem("name").value = name;
    message.textContent = t("reviewSaved");
});

const userMenu = document.getElementById("userMenu");

function closeUserMenu() {
    if (userMenu) userMenu.hidden = true;
    if (signedIn) document.getElementById("profileButton")?.setAttribute("aria-expanded", "false");
}

document.getElementById("profileButton")?.addEventListener("click", event => {
    event.stopPropagation();

    if (!signedIn) {
        openAuth();
        return;
    }
    if (!userMenu) return;

    userMenu.hidden = !userMenu.hidden;

    document.getElementById("profileButton").setAttribute(
        "aria-expanded",
        String(!userMenu.hidden)
    );
});

userMenu?.addEventListener("click", event => event.stopPropagation());

document.addEventListener("click", event => {
    if (!event.target.closest(".header-user-wrap")) closeUserMenu();
});

document.getElementById("userMenuProfile")?.addEventListener("click", () => {
    closeUserMenu();
    setTab("profile");
    window.scrollTo(0, 0);
    document.getElementById("profileTitle").focus({preventScroll: true});
});

document.getElementById("userMenuLogout")?.addEventListener("click", logoutAccount);
document.getElementById("profileLogout")?.addEventListener("click", logoutAccount);
document.getElementById("profileBackButton")?.addEventListener("click", goHome);

document.getElementById("languageSelect")?.addEventListener("change", event => {
    currentLanguage = event.target.value === "en" ? "en" : "lt";
    writeStoredValue(STORAGE_KEYS.language, currentLanguage);
    applyLanguage();
});

document.getElementById("openSettings")?.addEventListener("click", () => {
    setTab("settings");
    window.scrollTo(0, 0);
    document.getElementById("settingsTitle").focus({preventScroll: true});
});

document.getElementById("settingsBackButton")?.addEventListener("click", () => {
    setTab("profile");
    window.scrollTo(0, 0);
    document.getElementById("openSettings").focus({preventScroll: true});
});

document.querySelectorAll("[data-theme-choice]").forEach(button => {
    button.addEventListener("click", () => {
        currentTheme = button.dataset.themeChoice === "dark" ? "dark" : "light";
        applyTheme();
    });
});

const deleteAccountDialog = document.getElementById("deleteAccountDialog");
let resetDeviceOwner = null;
document.getElementById("deleteAccountButton").addEventListener("click", () => {
    if (!accountId) return;
    resetDeviceOwner = accountId;
    deleteAccountDialog.returnValue = "";
    deleteAccountDialog.showModal();
});
deleteAccountDialog.addEventListener("close", () => {
    if (!accountId || accountId !== resetDeviceOwner || deleteAccountDialog.returnValue !== "delete") return;
    for (const key of deviceAccountKeys) localStorage.removeItem(accountStorageKey(key));
    loadAccountData(profileData.name);
    renderAccountData();
    void loadSupabaseProfile(accountId);
});

document.getElementById("saveProfileName")?.addEventListener("click", async () => {
    if (!accountId || savingProfileName) return;
    const owner = accountId;
    const revision = accountRevision;
    const input = document.getElementById("profileNameInput");
    const value = input.value.trim();
    const message = document.getElementById("profileMessage");

    if (value.length < 2 || value.length > 30) {
        message.textContent = t("noName");
        return;
    }

    if (Date.now() - profileData.lastNameChangeAt < 30 * 60 * 1000) {
        updateNameCooldown();
        return;
    }

    savingProfileName = true;
    updateNameCooldown();
    try {
        const { data, error } = await boomFoodApi.from("profiles")
            .update({ display_name: value }).eq("id", owner).select("display_name").single();
        if (error || !data) throw error ?? new Error("Missing updated profile");
        if (accountRevision !== revision) return;

        profileData.name = data.display_name;
        profileData.lastNameChangeAt = Date.now();
        saveProfile();
        renderProfile();
        message.textContent = t("profileSaved");
    } catch {
        if (accountRevision === revision) message.textContent = t("authProfileSaveError");
    } finally {
        savingProfileName = false;
        updateNameCooldown();
    }
});

document.getElementById("changeProfilePhoto").addEventListener("click", () => {
    document.getElementById("profilePictureInput").click();
});
document.getElementById("profilePictureInput")?.addEventListener("change", event => {
    const revision = accountRevision;
    const file = event.target.files?.[0];
    if (!file || !accountId) return;

    if (!file.type.startsWith("image/")) {
        showToast(t("imageOnly"));
        return;
    }

    const reader = new FileReader();

    reader.onload = () => {
        const image = new Image();

        image.onload = () => {
            if (accountRevision !== revision) return;
            try {
                const canvas = document.createElement("canvas");
                const size = 320;
                const scale = Math.min(size / image.width, size / image.height, 1);

                canvas.width = Math.max(1, Math.round(image.width * scale));
                canvas.height = Math.max(1, Math.round(image.height * scale));

                const context = canvas.getContext("2d");
                context.drawImage(image, 0, 0, canvas.width, canvas.height);

                profileData.avatar = canvas.toDataURL("image/jpeg", 0.82);
                saveProfile();
                renderProfile();
            } catch (error) {
                console.error(error);
                showToast(t("photoTooLarge"));
            }
        };

        image.onerror = () => showToast(t("photoTooLarge"));
        image.src = String(reader.result);
    };

    reader.onerror = () => showToast(t("photoTooLarge"));
    reader.readAsDataURL(file);
});

loadAccountData();
initAccount();
applyTheme();
applyLanguage();
renderProfile();

document.getElementById("levelButton")?.addEventListener("click", () => {
    closeUserMenu();
    returnFromRestaurantRewards = false;
    setTab("level");
    window.scrollTo(0, 0);
    document.getElementById("levelBackButton").focus({ preventScroll: true });
});

document.getElementById("levelBackButton")?.addEventListener("click", () => {
    if (returnFromRestaurantRewards) {
        returnFromRestaurantRewards = false;
        setTab("menu");
        document.getElementById("restaurantRewards").focus();
        return;
    }
    goHome();
});

document.getElementById("levelUpClose")?.addEventListener("click", hideLevelUp);
document.getElementById("homeButton")?.addEventListener("click", goHome);

document.querySelectorAll("[data-home-button]").forEach(button => {
    button.addEventListener("click", goHome);
});

// Pradinis puslapis – restoranų katalogas.
setTab("restaurants");

// Krepšelis: vienodi produktai rodomi viena eilute su kiekiu.
function getGroupedCart() {
    const grouped = new Map();

    cart.forEach(item => {
        const key = item.name;

        if (!grouped.has(key)) {
            grouped.set(key, {
                ...item,
                quantity: 0
            });
        }

        grouped.get(key).quantity += 1;
    });

    return [...grouped.values()];
}

function formatMoney(value) {
    return euroFormat[currentLanguage].format(value);
}

function getCartTotals(grouped) {
    const restaurantIds = new Set(grouped.map(item => item.restaurantId));
    const subtotalCents = grouped.reduce((sum, item) => sum + Math.round(item.price * 100) * item.quantity, 0);
    const deliveryCents = restaurants.reduce((sum, restaurant) =>
        sum + (restaurantIds.has(restaurant.id) ? Math.round(restaurant.delivery.fee * 100) : 0), 0);
    return {
        subtotal: subtotalCents / 100,
        deliveryFee: deliveryCents / 100,
        total: (subtotalCents + deliveryCents) / 100
    };
}

function renderCart() {
    writeStoredValue(STORAGE_KEYS.cart, cart.map(item => item.name));

    const grouped = getGroupedCart();
    const totalQuantity = cart.length;
    const { subtotal, deliveryFee, total } = getCartTotals(grouped);
    document.getElementById("checkoutTotal").textContent = formatMoney(total);

    const count = document.getElementById("cartCount");
    count.textContent = totalQuantity > 99 ? "99+" : String(totalQuantity);
    count.hidden = totalQuantity === 0;
    const headerTotal = document.getElementById("headerCartTotal");
    headerTotal.hidden = totalQuantity === 0;
    headerTotal.textContent = formatMoney(total);
    document.getElementById("cartItemCount").textContent =
        t("cartQuantity").replace("{count}", String(totalQuantity));

    const restaurantGroups = new Map();
    for (const item of grouped) {
        if (!restaurantGroups.has(item.restaurantId)) restaurantGroups.set(item.restaurantId, []);
        restaurantGroups.get(item.restaurantId).push(item);
    }

    document.getElementById("cartItems").innerHTML = restaurantGroups.size
        ? Array.from(restaurantGroups, ([id, dishes]) => {
            const restaurant = restaurants.find(entry => entry.id === id);
            return `<section class="cart-group">
                <h3>${escapeHTML(dishes[0].restaurant)}</h3>
                ${restaurant ? `<p>${t("deliveryFee")} · ${formatMoney(restaurant.delivery.fee)}</p>` : ""}
                ${dishes.map(renderCartLine).join("")}
            </section>`;
        }).join("")
        : `<div class="cart-empty">
            <strong>${t("emptyCart")}</strong><p>${t("chooseDishes")}</p>
            <button type="button" class="secondary-button" data-continue-shopping>${t("allRestaurants")}</button>
        </div>`;

    document.getElementById("cartBreakdown").hidden = !totalQuantity;
    document.getElementById("cartSubtotal").textContent = formatMoney(subtotal);
    document.getElementById("cartDeliveryFee").textContent = formatMoney(deliveryFee);
    document.getElementById("cartTotal").textContent = formatMoney(total);
    const checkoutButton = document.getElementById("order");
    checkoutButton.textContent = t(signedIn ? "checkoutContinue" : "guestCheckout");
    checkoutButton.disabled = totalQuantity === 0;
    if (signedIn) checkoutButton.removeAttribute("aria-describedby");
    else checkoutButton.setAttribute("aria-describedby", "cartGuestHint");
    document.getElementById("cartGuestOptions").hidden = signedIn;
    document.querySelector(".cart-dialog-footer").hidden = totalQuantity === 0;
}

function renderCartLine(item) {
    return `
            <article class="cart-line">
                ${item.image ? `<img class="cart-line-photo" src="${escapeHTML(item.image)}" alt="">` : '<span class="cart-line-photo" aria-hidden="true">🍽️</span>'}
                <div>
                    <p class="cart-line-name">${escapeHTML(dishName(item))}</p>
                    <p class="cart-line-meta">${formatMoney(item.price)} ${t("pricePerUnit")}</p>
                </div>
                    <strong class="cart-line-total">${formatMoney(item.price * item.quantity)}</strong>
                    <div class="cart-line-actions">
                        <button class="cart-qty-button" type="button"
                            data-cart-action="decrease" data-item="${escapeHTML(item.name)}"
                            aria-label="${t("decreaseDishQuantity")}: ${escapeHTML(dishName(item))}">−</button>
                        <span class="cart-qty-value">${item.quantity}</span>
                        <button class="cart-qty-button" type="button"
                            data-cart-action="increase" data-item="${escapeHTML(item.name)}"
                            aria-label="${t("increaseDishQuantity")}: ${escapeHTML(dishName(item))}">+</button>
                        <button class="cart-remove" type="button"
                            data-cart-action="remove" data-item="${escapeHTML(item.name)}"
                            aria-label="${t("remove")}: ${escapeHTML(dishName(item))}">${t("remove")}</button>
                    </div>
            </article>
        `;
}

function add(index, quantity = 1) {
    const item = items[index];
    if (!item || !Number.isSafeInteger(quantity) || quantity < 1) return;
    for (let count = 0; count < quantity; count++) cart.push(item);
    renderCart();
}

function openCart() {
    const overlay = document.getElementById("cartOverlay");
    const toast = document.getElementById("appToast");
    toast.hidden = true;

    overlay.hidden = false;
    document.getElementById("cartButton").setAttribute("aria-expanded", "true");
    syncOverlayState();
    document.getElementById("cartClose").focus();
}

function closeCart() {
    document.getElementById("cartOverlay").hidden = true;
    document.getElementById("cartButton").setAttribute("aria-expanded", "false");
    syncOverlayState();
    document.getElementById("cartButton").focus();
}

document.getElementById("cartButton").addEventListener("click", openCart);
document.getElementById("cartClose").addEventListener("click", closeCart);
document.getElementById("cartLogin").addEventListener("click", openAuth);

document.getElementById("cartOverlay").addEventListener("click", event => {
    if (event.target.id === "cartOverlay") closeCart();
});

document.getElementById("cartItems").addEventListener("click", event => {
    if (event.target.closest("[data-continue-shopping]")) {
        closeCart();
        showCatalog("all");
        return;
    }
    const button = event.target.closest("button[data-cart-action]");
    if (!button) return;

    const action = button.dataset.cartAction;
    const name = button.dataset.item;
    const index = cart.findIndex(item => item.name === name);

    if (index < 0) return;

    if (action === "increase") {
        cart.push(cart[index]);
    } else if (action === "decrease") {
        cart.splice(index, 1);
    } else if (action === "remove") {
        cart = cart.filter(item => item.name !== name);
    }

    const controls = event.currentTarget;
    const keepFocus = document.activeElement === button;
    renderCart();
    if (keepFocus) {
        const matchingControl = [...controls.querySelectorAll("[data-cart-action]")]
            .find(control => control.dataset.item === name && control.dataset.cartAction === action);
        (matchingControl || controls.querySelector("button") || document.getElementById("cartClose"))
            .focus({preventScroll: true});
    }
});

function syncOverlayState() {
    const cartOverlay = document.getElementById("cartOverlay");
    const deliveryOverlay = document.getElementById("deliveryOverlay");
    const levelUpOpen = !document.getElementById("levelUpOverlay").hidden;
    const isOpen = !cartOverlay.hidden || !deliveryOverlay.hidden || levelUpOpen;

    document.body.classList.toggle("overlay-open", isOpen);
    document.querySelector(".site-header").inert = isOpen;
    document.querySelector("main").inert = isOpen;
    document.querySelector(".site-footer").inert = isOpen;
    cartOverlay.inert = levelUpOpen;
    deliveryOverlay.inert = levelUpOpen;
}

function closeDelivery(openProfile = false) {
    const previousOrder = displayedOrder;
    document.getElementById("deliveryOverlay").hidden = true;
    displayedOrder = null;
    if (previousOrder?.guest) {
        for (const id of ["deliveryNumber", "deliveryRestaurants", "deliveryTotal"]) {
            document.getElementById(id).textContent = "";
        }
        showStep(-1);
    }
    hideLevelUp();
    syncOverlayState();
    if (openProfile) {
        setTab("profile");
        window.scrollTo(0, 0);
        document.getElementById("profileTitle").focus({preventScroll: true});
    } else {
        const orderCard = !document.getElementById("profileView").hidden && previousOrder
            ? Array.from(document.querySelectorAll(".history-card"))
                .find(card => card.dataset.orderId === String(previousOrder.id))
            : null;
        (orderCard?.querySelector("summary") || document.getElementById("cartButton")).focus({preventScroll: true});
    }
}

document.getElementById("deliveryBack").addEventListener("click", () => closeDelivery());
document.getElementById("deliveryOrders").addEventListener("click", () => {
    if (displayedOrder?.guest) {
        closeDelivery();
        showCatalog("all");
    } else {
        closeDelivery(true);
    }
});
document.getElementById("profileView").addEventListener("click", event => {
    if (event.target.closest("[data-browse-history]")) showCatalog("all");
    const button = event.target.closest("[data-track-order]");
    if (!button || !signedIn) return;
    const order = orderHistory.find(entry => String(entry.id) === button.dataset.trackOrder);
    if (order) openDelivery(order);
});

document.addEventListener("keydown", event => {
    if (document.querySelector("dialog[open]")) return;
    const overlay = ["levelUpOverlay", "deliveryOverlay", "cartOverlay"]
        .map(id => document.getElementById(id))
        .find(element => !element.hidden);

    if (!overlay) {
        if (event.key === "Escape" && !userMenu.hidden) {
            closeUserMenu();
            document.getElementById("profileButton").focus();
        }
        return;
    }

    if (event.key === "Escape") {
        event.preventDefault();

        if (overlay.id === "levelUpOverlay") {
            hideLevelUp();
        } else if (overlay.id === "deliveryOverlay") {
            closeDelivery();
        } else {
            closeCart();
        }

        return;
    }

    if (event.key !== "Tab") return;

    const buttons = [...overlay.querySelectorAll("button:not(:disabled)")]
        .filter(button => button.getClientRects().length);

    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    const current = document.activeElement;

    if (event.shiftKey && (current === first || !buttons.includes(current))) {
        event.preventDefault();
        last?.focus();
    } else if (!event.shiftKey && (current === last || !buttons.includes(current))) {
        event.preventDefault();
        first?.focus();
    }
});

renderCart();

// Užsakymo eiga rodoma viso ekrano lange.
let displayedOrder = null;

function getStepDescriptions() {
    return currentLanguage === "en"
        ? [
            t("placedDescription"),
            t("preparingDescription"),
            t("onTheWayDescription"),
            t("deliveredDescription")
        ]
        : [
            "Tavo užsakymas perduotas virtuvei.",
            "Virtuvė jau ruošia tavo patiekalus.",
            "Kurjeris paėmė užsakymą ir jau pakeliui.",
            "Užsakymas pristatytas. Skanaus!"
        ];
}

function showStep(number) {
    const labels = getLocalizedStepNames();
    const descriptions = getStepDescriptions();

    document.getElementById("steps").innerHTML = labels.map((step, index) =>
        `<li class="${index <= number ? "done" : ""} ${index === number ? "now" : ""}"${
            index === number ? ' aria-current="step"' : ""
        }>${step}</li>`
    ).join("");

    if (number < 0) return;

    document.getElementById("deliveryTitle").textContent = labels[number];
    document.getElementById("deliverySubtitle").textContent = descriptions[number];

    document.querySelector(".delivery-symbol").classList.toggle(
        "is-delivered",
        number === deliveredStep
    );

}

function trackOrder(order, announce = true) {
    if (order.guest ? displayedOrder !== order : !orderHistory.includes(order)) return;
    const previousStep = getOrderStep(order);
    const createdAt = Date.parse(order.createdAt);
    if (previousStep === deliveredStep || !Number.isFinite(createdAt)) return;

    const elapsed = Date.now() - createdAt;
    const step = Math.min(deliveredStep, Math.floor(elapsed / deliveryStepMs));
    if (step > previousStep) {
        order.statusIndex = step;
        order.status = stepNames[step];
        if (displayedOrder === order) showStep(step);
        if (!order.guest) {
            saveHistory();
            renderHistory();
            if (step === deliveredStep) addXP(20, announce);
        }
    }

    const currentStep = Math.max(step, previousStep);
    if (currentStep < deliveredStep) {
        setTimeout(() => trackOrder(order), (currentStep + 1) * deliveryStepMs - elapsed);
    }
}

showStep(-1);

function openDelivery(order) {
    displayedOrder = order;
    document.getElementById("deliveryNumber").textContent = `${t("order")} #${order.id}`;
    document.getElementById("deliveryTotal").textContent = formatMoney(order.total);
    const restaurantNames = [...new Set((order.items || []).map(item => item.restaurant).filter(Boolean))];
    document.getElementById("deliveryRestaurants").textContent = restaurantNames.join(" · ");
    document.getElementById("deliveryOrders").textContent = t(order.guest ? "guestFinish" : "viewOrders");
    showStep(getOrderStep(order));

    const overlay = document.getElementById("deliveryOverlay");
    overlay.hidden = false;
    overlay.scrollTop = 0;
    syncOverlayState();
    document.getElementById("deliveryTitle").focus({preventScroll: true});
}

function placeOrder() {
    if (!cart.length) return;
    const count = cart.length;

    const groupedItems = getGroupedCart().map(({
        name,
        price,
        quantity,
        restaurant,
        restaurantId
    }) => ({
        name,
        price,
        quantity,
        restaurant,
        restaurantId
    }));

    const { deliveryFee, total } = getCartTotals(groupedItems);

    const order = {
        id: Date.now(),
        createdAt: new Date().toISOString(),
        items: groupedItems,
        deliveryFee,
        total,
        status: getLocalizedStepNames()[0],
        statusIndex: 0
    };

    if (signedIn) {
        orderHistory.unshift(order);
        saveHistory();
        renderHistory();
    } else {
        order.guest = true;
    }

    cart = [];
    renderCart();

    document.getElementById("cartOverlay").hidden = true;
    document.getElementById("cartButton").setAttribute("aria-expanded", "false");

    openDelivery(order);

    if (!order.guest) addXP(10 + count * 5);

    trackOrder(order);
}

initCheckout();

// XP, lygiai ir apdovanojimai.
function getCurrentLevel() {
    return Math.floor(xp / 100) + 1;
}

function getLevelReward(level) {
    if (level % 5 === 0) {
        return 25 + (Math.floor(level / 5) - 1) * 25;
    }

    const regularRewards = [4, 7, 9, 6, 11, 8, 13, 10, 15, 7, 12];
    return regularRewards[(level - 2) % regularRewards.length];
}

function formatReward(amount) {
    return formatMoney(amount);
}

function renderLevelUI() {
    renderWalletBalance();
    const level = getCurrentLevel();
    const progressXP = xp % 100;
    const percent = progressXP;

    document.getElementById("lvl").textContent = level;
    document.getElementById("xp").textContent = progressXP;
    document.getElementById("xpfill").style.width = percent + "%";

    const big = document.getElementById("levelBig");
    if (big) big.textContent = level;

    const progressText = document.getElementById("levelProgressText");
    if (progressText) progressText.textContent = `${progressXP} / 100 XP`;

    const progressFill = document.getElementById("levelProgressFill");
    if (progressFill) progressFill.style.width = percent + "%";

    const progressBar = document.getElementById("levelProgressBar");
    if (progressBar) progressBar.setAttribute("aria-valuenow", String(progressXP));

    const nextText = document.getElementById("levelNextText");
    if (nextText) {
        nextText.textContent = t("levelNext")
            .replace("{xp}", String(100 - progressXP))
            .replace("{level}", String(level + 1));
    }

    const total = document.getElementById("totalXP");
    if (total) total.textContent = `${xp.toLocaleString("lt-LT")} XP`;

    const milestones = document.getElementById("milestoneCount");
    if (milestones) milestones.textContent = Math.floor(level / 5);

    const profileLevel = document.getElementById("profileLevelSummary");
    if (profileLevel) {
        profileLevel.textContent = `${level} ${
            currentLanguage === "en" ? "level" : "lygis"
        } · ${xp.toLocaleString("lt-LT")} XP`;
    }
}

function renderLevelCenter() {
    renderLevelUI();

    const currentLevel = getCurrentLevel();
    const firstLevel = Math.max(2, currentLevel - 2);
    const lastLevel = Math.max(10, currentLevel + 7);
    const rewardCards = [];

    for (let level = firstLevel; level <= lastLevel; level++) {
        const milestone = level % 5 === 0;
        const earned = level <= currentLevel;
        const amount = getLevelReward(level);

        rewardCards.push(`
            <article class="reward-card ${earned ? "earned" : "locked"} ${milestone ? "milestone" : ""}">
                <div class="reward-card-icon" aria-hidden="true">${milestone ? "🏆" : "🎁"}</div>
                <div class="reward-card-info">
                    <span class="reward-level">${currentLanguage === "en" ? "LEVEL" : "LYGIS"} ${level}${milestone ? " · " + t("milestoneLabel") : ""}</span>
                    <strong>${milestone ? t("milestoneReward") : t("regularReward")}</strong>
                    <small>${earned ? t("rewardUnlocked") : t("rewardLocked")}</small>
                </div>
                <div class="reward-card-amount">
                    <strong>${formatReward(amount)}</strong>
                    <span>${earned ? t("received") : t("locked")}</span>
                </div>
            </article>
        `);
    }

    document.getElementById("rewardList").innerHTML = rewardCards.join("");
}

function hideLevelUp() {
    const overlay = document.getElementById("levelUpOverlay");

    overlay.classList.remove("visible");

    const wasVisible = !overlay.hidden;
    overlay.hidden = true;

    if (wasVisible) {
        syncOverlayState();
        if (levelUpReturnFocus?.getClientRects().length) {
            levelUpReturnFocus.focus({preventScroll: true});
        } else if (!document.getElementById("deliveryOverlay").hidden) {
            document.getElementById("deliveryTitle").focus({preventScroll: true});
        }
        levelUpReturnFocus = null;
    }

    if (levelUpTimer) {
        clearTimeout(levelUpTimer);
        levelUpTimer = null;
    }
}

function showLevelUp(level, earnedAmount, levelsGained) {
    const overlay = document.getElementById("levelUpOverlay");

    document.getElementById("levelUpNumber").textContent = level;

    document.getElementById("levelUpReward").textContent = currentLanguage === "en"
        ? (
            levelsGained > 1
                ? `You gained ${levelsGained} levels and received ${formatReward(earnedAmount)}!`
                : `${formatReward(earnedAmount)} was added to your balance!`
        )
        : (
            levelsGained > 1
                ? `Pakilai per ${levelsGained} lygius ir gavai ${formatReward(earnedAmount)}!`
                : `Prie tavo balanso pridėta ${formatReward(earnedAmount)}!`
        );

    if (overlay.hidden) levelUpReturnFocus = document.activeElement;
    overlay.hidden = false;
    syncOverlayState();

    requestAnimationFrame(() => {
        if (overlay.hidden) return;
        overlay.classList.add("visible");
        document.getElementById("levelUpClose").focus();
    });

    if (levelUpTimer) clearTimeout(levelUpTimer);
    levelUpTimer = setTimeout(hideLevelUp, 4200);
}

function addXP(amountToAdd, announce = true) {
    const amount = Math.max(0, Math.floor(Number(amountToAdd) || 0));
    if (!amount) return;

    const previousLevel = getCurrentLevel();

    xp += amount;

    const newLevel = getCurrentLevel();

    saveXP();

    let earnedAmount = 0;

    if (newLevel > rewardedThroughLevel) {
        for (
            let level = rewardedThroughLevel + 1;
            level <= newLevel;
            level++
        ) {
            earnedAmount += getLevelReward(level);
        }

        rewardedThroughLevel = newLevel;
        walletBalance = Math.round((walletBalance + earnedAmount) * 100) / 100;

        if (accountId) writeStoredValue(accountStorageKey(STORAGE_KEYS.rewardLevel), rewardedThroughLevel);
        saveWallet();
    }

    renderLevelUI();
    renderProfile();

    if (newLevel > previousLevel) {
        renderLevelCenter();
        if (announce && !document.querySelector("dialog[open]")) {
            showLevelUp(newLevel, earnedAmount, newLevel - previousLevel);
        }
    }
}

// Krepšelis atkuriamas tame pačiame naršyklės profilyje.
window.addEventListener("pagehide", () => {
    if (displayedOrder?.guest) closeDelivery();
    writeStoredValue(STORAGE_KEYS.cart, cart.map(item => item.name));
});

renderLevelUI();
renderCart();
renderHistory();
renderProfile();

setInterval(updateNameCooldown, 15000);
