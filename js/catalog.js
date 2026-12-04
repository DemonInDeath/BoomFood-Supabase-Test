"use strict";

const catalogText = {
    lt: {
        promotions: "Pasiūlymai",
        catalogSearchLabel: "Restoranas arba patiekalas",
        catalogSearchPlaceholder: "Pvz., pica, sušiai",
        searchAction: "Ieškoti",
        sortRestaurants: "Rikiuoti restoranus",
        sortDefault: "Numatytoji tvarka",
        sortTime: "Greičiausias pristatymas",
        sortRating: "Geriausiai įvertinti",
        sortFee: "Mažiausias pristatymo mokestis",
        noRestaurants: "Restoranų nerasta. Pabandyk kitą paiešką arba pasirink visus restoranus.",
        restaurantResults: "Rasta restoranų: {count}",
        dishResults: "Rasta patiekalų: {count}",
        deliveryShort: "pristatymas",
        popularDishes: "Ką verta paragauti",
        allCuisines: "Visi",
        cuisineCategories: "Restoranų kategorijos",
        lithuanianChip: "Lietuviška",
        pizzaChip: "Picos",
        burgerChip: "Mėsainiai",
        sushiChip: "Sušiai",
        greenChip: "Salotos",
        allRestaurants: "Visi restoranai",
        noFavourites: "Dar neturi mėgstamiausių restoranų.",
        restaurantInformation: "Restorano informacija",
        chooseLocation: "Pasirinkti vietą",
        vilnius: "Vilnius",
        locationAddress: "Adresas Vilniuje",
        locationHelp: "Jei adreso neįvesi, rodysime Vilnių.",
        saveLocation: "Išsaugoti vietą",
        searchMenu: "Ieškoti meniu",
        menuSections: "Meniu skiltys",
        featuredDishes: "Rekomenduojame",
        restaurantOffers: "Pasiūlymai ir privalumai",
        orderRewards: "Kaupk XP už užsakymus",
        showDetails: "Rodyti detales",
        noDishes: "Pagal šią paiešką patiekalų nerasta.",
        addedDish: "Pridėta į krepšelį",
        addDishToCart: "Į krepšelį",
        dishQuantity: "Kiekis",
        decreaseDishQuantity: "Sumažinti kiekį",
        increaseDishQuantity: "Padidinti kiekį",
        ratingLabel: "Įvertinimas",
        deliveryFee: "Pristatymo mokestis",
        deliveryTime: "Numatomas pristatymo laikas",
        close: "Uždaryti"
    },
    en: {
        promotions: "Offers",
        catalogSearchLabel: "Restaurant or dish",
        catalogSearchPlaceholder: "E.g. pizza, sushi",
        searchAction: "Search",
        sortRestaurants: "Sort restaurants",
        sortDefault: "Default order",
        sortTime: "Fastest delivery",
        sortRating: "Highest rated",
        sortFee: "Lowest delivery fee",
        noRestaurants: "No restaurants found. Try a different search or browse all restaurants.",
        restaurantResults: "Restaurants found: {count}",
        dishResults: "Dishes found: {count}",
        deliveryShort: "delivery",
        popularDishes: "What to try",
        allCuisines: "All",
        cuisineCategories: "Restaurant categories",
        lithuanianChip: "Lithuanian",
        pizzaChip: "Pizza",
        burgerChip: "Burgers",
        sushiChip: "Sushi",
        greenChip: "Salads",
        allRestaurants: "All restaurants",
        noFavourites: "You haven’t saved any restaurants yet.",
        restaurantInformation: "Restaurant information",
        chooseLocation: "Choose a location",
        vilnius: "Vilnius",
        locationAddress: "Address in Vilnius",
        locationHelp: "Leave the address blank to show Vilnius.",
        saveLocation: "Save location",
        searchMenu: "Search the menu",
        menuSections: "Menu sections",
        featuredDishes: "Recommended",
        restaurantOffers: "Offers and benefits",
        orderRewards: "Earn XP on orders",
        showDetails: "See details",
        noDishes: "No dishes match your search.",
        addedDish: "Added to the cart",
        addDishToCart: "Add to cart",
        dishQuantity: "Quantity",
        decreaseDishQuantity: "Decrease quantity",
        increaseDishQuantity: "Increase quantity",
        ratingLabel: "Rating",
        deliveryFee: "Delivery fee",
        deliveryTime: "Estimated delivery time",
        close: "Close"
    }
};

const cuisineLabels = { lt: "lithuanianChip", pizza: "pizzaChip", burger: "burgerChip", sushi: "sushiChip", green: "greenChip" };
const selectedDishes = ["Pica Margarita", "Klasikinis burgeris", "Suši rinkinys", "Veganiškas bowl"];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let catalogFilter = "all";
let catalogOrigin = null;
let returnFromRestaurantRewards = false;

function restaurantCategory(id) {
    const categories = currentLanguage === "en" ? restaurantCategoriesEnglish : restaurantCategories;
    return categories[id];
}

function restaurantSearchText(restaurant) {
    const cuisine = cuisineLabels[restaurant.id];
    return searchableName([
        restaurant.name, restaurantCategories[restaurant.id], restaurantCategoriesEnglish[restaurant.id],
        catalogText.lt[cuisine], catalogText.en[cuisine]
    ].join(" "));
}

function searchWords(value) {
    return searchableName(value).split(/\s+/).filter(Boolean);
}

function dishMatches(dish, words) {
    const text = searchableName(`${dish.name} ${dish.nameEn || ""}`);
    return words.every(word => text.includes(word));
}

function renderRestaurants() {
    const search = document.getElementById("catalogSearch");
    const words = searchWords(search.value);
    const matching = restaurants.filter(restaurant => {
        const matchesCuisine = catalogFilter === "all" || restaurant.id === catalogFilter
            || (catalogFilter === "favourites" && profileData.favouriteRestaurants.includes(restaurant.id));
        if (!matchesCuisine) return false;
        const searchText = restaurantSearchText(restaurant);
        const dishWords = words.filter(word => !searchText.includes(word));
        return restaurant.dishes.some(dish => dishMatches(dish, dishWords));
    });

    const sorters = {
        time: (a, b) => a.delivery.minutes[0] - b.delivery.minutes[0],
        rating: (a, b) => {
            const first = getRestaurantRating(a.id);
            const second = getRestaurantRating(b.id);
            return second.average - first.average || second.count - first.count;
        },
        fee: (a, b) => a.delivery.fee - b.delivery.fee
    };
    const sort = sorters[document.getElementById("sortRestaurants").value];
    if (sort) matching.sort(sort);

    document.getElementById("restaurantList").innerHTML = matching.map(restaurantCard).join("");
    const showPicks = catalogFilter === "all" && !words.length;
    document.getElementById("nearbySection").hidden = !showPicks;
    if (showPicks) {
        document.getElementById("nearbyList").innerHTML = selectedDishes.map(name => {
            const index = items.findIndex(dish => dish.name === name);
            return index < 0 ? "" : dishCard(items[index], index, true);
        }).join("");
    }

    const results = document.getElementById("catalogResult");
    results.textContent = t("restaurantResults").replace("{count}", String(matching.length));
    results.hidden = !words.length && catalogFilter === "all";
    document.getElementById("catalogEmpty").hidden = matching.length > 0;
    document.getElementById("catalogEmptyText").textContent =
        t(words.length ? "noRestaurants" : "noFavourites");
    document.getElementById("restaurantsTitle").textContent = catalogFilter === "favourites"
        ? t("favourites")
        : catalogFilter === "all" ? t("restaurants") : restaurantCategory(catalogFilter);
    document.querySelectorAll("[data-cuisine]").forEach(button => {
        button.setAttribute("aria-pressed", String(button.dataset.cuisine === catalogFilter));
    });
}

function restaurantCard(restaurant) {
    const stats = getRestaurantRating(restaurant.id);
    const score = stats.average.toLocaleString(currentLanguage, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const ratingLabel = `${t("ratingLabel")} ${score} / 5 · ${stats.count} ${t("reviewCount")}`;
    const delivery = restaurant.delivery;
    const fee = formatMoney(delivery.fee);
    const time = `${delivery.minutes.join("–")} min`;

    return `
        <button class="catalog-card" type="button" data-open-restaurant="${escapeHTML(restaurant.id)}">
            <span class="catalog-card-image">
                <img src="${escapeHTML(restaurant.image)}" alt="" loading="lazy" decoding="async">
                ${stats.count ? `<span class="catalog-card-rating">
                    <span aria-hidden="true">★ ${score} (${stats.count})</span>
                    <span class="visually-hidden">${escapeHTML(ratingLabel)}</span>
                </span>` : ""}
            </span>
            <span class="catalog-card-copy">
                <strong>${escapeHTML(restaurant.name)}</strong>
                <span class="catalog-card-category">${escapeHTML(restaurantCategory(restaurant.id))}</span>
                <span class="catalog-card-delivery">
                    <span title="${escapeHTML(t("deliveryFee"))}">
                        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/>
                            <path d="m5.5 17.5 4-7h5l4 7M8 8.5h3M13 6.5h2.5l1.5 4"/>
                        </svg>
                        <span class="visually-hidden">${escapeHTML(t("deliveryFee"))} </span>${fee}
                    </span>
                    <span title="${escapeHTML(t("deliveryTime"))}">
                        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                            <circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>
                        </svg>
                        <span class="visually-hidden">${escapeHTML(t("deliveryTime"))} </span>${time}
                    </span>
                </span>
            </span>
        </button>`;
}

function selectCuisine(id) {
    catalogFilter = id;
    renderRestaurants();
}

function showCatalog(filter) {
    document.getElementById("catalogSearch").value = "";
    document.getElementById("sortRestaurants").value = "default";
    catalogFilter = filter;
    setTab("restaurants");
    focusCatalogResults();
}

function focusCatalogResults() {
    const heading = document.getElementById("restaurantsTitle");
    heading.scrollIntoView({block: "start", behavior: reducedMotion.matches ? "instant" : "smooth"});
    heading.focus({preventScroll: true});
}

function openRestaurant(restaurantId) {
    const restaurant = restaurants.find(entry => entry.id === restaurantId);
    if (!restaurant) return;
    selectedRestaurant = restaurantId;
    const restaurantText = restaurantSearchText(restaurant);
    const dishWords = searchWords(document.getElementById("catalogSearch").value)
        .filter(word => !restaurantText.includes(word));
    document.getElementById("menuSearch").value = dishWords.join(" ");
    document.querySelector(".menu-navigation").scrollLeft = 0;
    returnFromRestaurantRewards = false;
    renderMenu();
    setTab("menu");
    window.scrollTo(0, 0);
    document.getElementById("menu-title").focus({ preventScroll: true });
}

function renderMenu() {
    const restaurant = restaurants.find(item => item.id === selectedRestaurant);
    const cover = document.getElementById("restaurantCoverImage");
    const icon = document.getElementById("restaurantDetailIcon");

    // Optional cover and logo paths can be set in the restaurant data.
    if (cover.getAttribute("src") !== (restaurant.cover || restaurant.image)) {
        cover.src = restaurant.cover || restaurant.image;
    }
    icon.replaceChildren();
    if (restaurant.logo) {
        const logo = new Image();
        logo.alt = "";
        logo.src = restaurant.logo;
        icon.append(logo);
    } else {
        icon.textContent = restaurant.icon;
    }

    document.getElementById("menu-title").textContent = restaurant.name;
    document.getElementById("restaurantDetailCategory").textContent = restaurantCategory(restaurant.id);
    const delivery = restaurant.delivery;
    const deliveryTime = delivery.minutes.join("–") + " min";
    const deliveryFee = formatMoney(delivery.fee);
    document.getElementById("menuDeliveryTime").textContent = deliveryTime;
    document.getElementById("menuDeliveryFee").textContent = deliveryFee + " " + t("deliveryShort");
    document.getElementById("restaurantInfoTime").textContent = deliveryTime;
    document.getElementById("restaurantInfoFee").textContent = deliveryFee;
    document.getElementById("menuSearch").placeholder = t("searchMenu");
    document.getElementById("featuredItems").innerHTML = items
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => item.restaurantId === restaurant.id)
        .slice(0, 3)
        .map(({ item, index }) => dishCard(item, index)).join("");
    updateMenuRating();
    updateFavouriteButton();
    renderMenuDishes();
}

function updateMenuRating() {
    const stats = getRestaurantRating(selectedRestaurant);
    const average = stats.average.toLocaleString(currentLanguage === "en" ? "en" : "lt", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1
    });
    document.getElementById("menuRating").textContent = stats.count ? `★ ${average} / 5` : "";
    document.getElementById("menuRating").hidden = !stats.count;
    document.getElementById("menuReviewCount").textContent = stats.count ? `${average} / 5 (${stats.count})` : t("noReviews");
}

function dishName(item) {
    return currentLanguage === "en" ? item.nameEn || item.name : item.name;
}

function dishCard(item, index, showRestaurant = false) {
    const focus = item.photoFocus ? ` style="object-position: ${escapeHTML(item.photoFocus)}"` : "";
    const photo = item.image
        ? `<img src="${escapeHTML(item.image)}" alt="" loading="lazy" decoding="async"${focus}>`
        : `<span class="dish-placeholder">${escapeHTML(item.icon || "🍽️")}</span>`;
    const name = escapeHTML(dishName(item));
    const description = item.description[currentLanguage] || item.description.lt;
    return `
        <article class="dish-card">
            <div class="dish-card-image" aria-hidden="true">${photo}</div>
            <div class="dish-card-copy">
                <h3><button class="dish-open" type="button" data-open-dish="${index}" aria-haspopup="dialog">${name}</button></h3>
                <p class="dish-card-description">${escapeHTML(showRestaurant ? item.restaurant : description)}</p>
                <strong class="dish-card-price">${formatMoney(item.price)}</strong>
            </div>
            <button class="dish-add" type="button" data-add-dish="${index}"
                aria-label="${escapeHTML(t("add"))}: ${name}">+</button>
        </article>`;
}

function initDishDialog() {
    const dialog = document.getElementById("dishDialog");
    const body = dialog.querySelector(".dish-dialog-body");
    const visual = document.getElementById("dishDialogVisual");
    const image = document.getElementById("dishDialogImage");
    const title = document.getElementById("dishDialogTitle");
    const price = document.getElementById("dishDialogPrice");
    const description = document.getElementById("dishDialogDescription");
    const decrease = document.getElementById("dishQuantityDecrease");
    const increase = document.getElementById("dishQuantityIncrease");
    const quantityLabel = document.getElementById("dishQuantity");
    const total = document.getElementById("dishDialogTotal");
    let dishIndex;
    let quantity = 1;

    function renderQuantity() {
        quantityLabel.value = String(quantity);
        total.textContent = formatMoney(items[dishIndex].price * quantity);
        decrease.disabled = quantity === 1;
    }

    document.getElementById("mainContent").addEventListener("click", event => {
        const button = event.target.closest("[data-open-dish]");
        if (!button) return;

        const index = Number(button.dataset.openDish);
        const item = items[index];
        if (!item) return;

        dishIndex = index;
        quantity = 1;
        title.textContent = dishName(item);
        price.textContent = formatMoney(item.price);
        description.textContent = item.description[currentLanguage] || item.description.lt;
        visual.hidden = !item.image;
        if (item.image) {
            image.src = item.image;
            image.style.objectPosition = item.photoFocus || "";
        }
        renderQuantity();
        button.focus({ preventScroll: true });
        dialog.showModal();
        body.scrollTop = 0;
    });

    decrease.addEventListener("click", () => {
        if (quantity <= 1) return;
        quantity -= 1;
        renderQuantity();
        if (decrease.disabled && document.activeElement === decrease) increase.focus();
    });
    increase.addEventListener("click", () => {
        quantity += 1;
        renderQuantity();
    });
    document.getElementById("dishDialogAdd").addEventListener("click", () => {
        add(dishIndex, quantity);
        dialog.close();
        showToast(t("addedDish"));
    });
    document.getElementById("dishDialogClose").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
        if (event.target === dialog) dialog.close();
    });
}

function searchableName(value) {
    return value.trim().toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

function renderMenuDishes() {
    const words = searchWords(document.getElementById("menuSearch").value);
    const dishes = items.map((item, index) => {
        if (item.restaurantId !== selectedRestaurant) return "";
        if (!dishMatches(item, words)) return "";
        return dishCard(item, index);
    }).join("");

    document.getElementById("menu").innerHTML = dishes;
    const result = document.getElementById("menuResult");
    result.textContent = words.length ? t("dishResults").replace("{count}", String(document.getElementById("menu").childElementCount)) : "";
    document.getElementById("menuEmpty").hidden = Boolean(dishes);
    document.getElementById("restaurantOffers").hidden = words.length > 0;
    document.getElementById("restaurantFeatured").hidden = words.length > 0;
    document.querySelector(".menu-navigation").hidden = words.length > 0;
}

function updateFavouriteButton() {
    const favourite = profileData.favouriteRestaurants.includes(selectedRestaurant);
    const button = document.getElementById("restaurantFavorite");
    button.setAttribute("aria-pressed", String(favourite));
    button.firstElementChild.textContent = favourite ? "♥" : "♡";
}

function updateLocationLabels() {
    const location = profileData.address || t("vilnius");
    const headerLabel = document.getElementById("headerLocationLabel");
    headerLabel.textContent = location;
    headerLabel.closest("button").classList.toggle("has-address", Boolean(profileData.address));
    document.getElementById("restaurantLocationLabel").textContent = location;
}

function localizeCatalog() {
    document.querySelectorAll("[data-label]").forEach(node => {
        node.setAttribute("aria-label", t(node.dataset.label));
    });
    updateLocationLabels();
    document.getElementById("catalogSearch").placeholder = t("catalogSearchPlaceholder");
}

function initCatalog() {
    Object.assign(TEXT.lt, catalogText.lt);
    Object.assign(TEXT.en, catalogText.en);
    profileData.address = typeof profileData.address === "string" ? profileData.address.slice(0, 90) : "";
    if (!Array.isArray(profileData.favouriteRestaurants)) profileData.favouriteRestaurants = [];

    const view = document.getElementById("restaurantsView");
    const menuView = document.getElementById("menuView");
    initDishDialog();
    const cuisineNav = document.getElementById("cuisineNav");
    const cuisineOptions = [
        { id: "all", text: "allCuisines" },
        ...restaurants.map(({ id }) => ({ id, text: cuisineLabels[id] })),
        { id: "favourites", text: "favourites" }
    ];

    cuisineNav.innerHTML = cuisineOptions.map(({ id, text }) =>
        `<button type="button" data-cuisine="${id}" aria-pressed="false" data-i18n="${text}">${t(text)}</button>`
    ).join("");

    const header = document.querySelector(".site-header");
    new ResizeObserver(() => {
        document.documentElement.style.setProperty("--site-header-size", `${header.offsetHeight}px`);
    }).observe(header);

    document.getElementById("catalogSearch").addEventListener("input", renderRestaurants);
    document.getElementById("sortRestaurants").addEventListener("change", renderRestaurants);
    document.getElementById("catalogSearchForm").addEventListener("submit", event => {
        event.preventDefault();
        focusCatalogResults();
    });
    document.querySelectorAll("[data-show-catalog]").forEach(button => {
        button.addEventListener("click", () => showCatalog(button.dataset.showCatalog));
    });

    view.addEventListener("click", event => {
        const button = event.target.closest("button");
        if (!button) return;

        const {cuisine, openRestaurant: restaurantId, addDish} = button.dataset;
        if (button.hasAttribute("data-reset-catalog")) showCatalog("all");
        if (cuisine) selectCuisine(cuisine);
        if (restaurantId) {
            catalogOrigin = {top: window.scrollY, restaurantId};
            openRestaurant(restaurantId);
        }
        if (addDish !== undefined) {
            add(Number(addDish));
            showToast(t("addedDish"));
        }
    });

    document.getElementById("restaurantBackButton").addEventListener("click", () => {
        setTab("restaurants");
        const origin = catalogOrigin;
        catalogOrigin = null;
        if (origin) {
            const track = document.getElementById("restaurantList");
            window.scrollTo(0, origin.top);
            const button = [...track.querySelectorAll("[data-open-restaurant]")]
                .find(card => card.dataset.openRestaurant === origin.restaurantId);
            if (button) {
                button.focus({ preventScroll: true });
                return;
            }
        } else {
            window.scrollTo(0, 0);
        }
        document.getElementById("restaurantsTitle").focus({ preventScroll: true });
    });

    const info = document.getElementById("restaurantInfo");
    document.getElementById("restaurantInfoButton").addEventListener("click", () => info.showModal());
    function openReviews() {
        if (info.open) info.close();
        setTab("reviews");
        window.scrollTo(0, 0);
        document.getElementById("reviewsTitle").focus({ preventScroll: true });
    }
    document.getElementById("openRestaurantReviews").addEventListener("click", openReviews);
    document.getElementById("menuRating").addEventListener("click", openReviews);
    document.getElementById("reviewsBackButton").addEventListener("click", () => {
        renderMenu();
        setTab("menu");
        window.scrollTo(0, 0);
        document.getElementById("restaurantInfoButton").focus({ preventScroll: true });
    });

    const locationDialog = document.getElementById("locationDialog");
    const locationInput = document.getElementById("locationInput");
    document.querySelectorAll("[data-open-location]").forEach(button => {
        button.addEventListener("click", () => {
            button.focus({preventScroll: true});
            locationInput.value = profileData.address;
            locationDialog.showModal();
            locationInput.focus();
        });
    });
    document.getElementById("locationForm").addEventListener("submit", event => {
        event.preventDefault();
        profileData.address = locationInput.value.trim();
        saveProfile();
        updateLocationLabels();
        locationDialog.close();
    });

    document.getElementById("restaurantFavorite").addEventListener("click", () => {
        const favourites = profileData.favouriteRestaurants;
        const index = favourites.indexOf(selectedRestaurant);
        if (index >= 0) favourites.splice(index, 1);
        else favourites.push(selectedRestaurant);
        saveProfile();
        updateFavouriteButton();
    });
    document.getElementById("favoritesButton").addEventListener("click", () => showCatalog("favourites"));

    document.getElementById("menuSearch").addEventListener("input", renderMenuDishes);
    menuView.addEventListener("click", event => {
        const button = event.target.closest("button");
        if (!button) return;
        const { menuSection, addDish } = button.dataset;
        if (menuSection) {
            const sections = { offers: "restaurantOffers", featured: "restaurantFeatured", menu: "restaurantDishes" };
            const section = document.getElementById(sections[menuSection]);
            section.scrollIntoView({
                block: "start", behavior: reducedMotion.matches ? "instant" : "smooth"
            });
            section.querySelector("h2").focus({ preventScroll: true });
        }
        if (addDish !== undefined) {
            add(Number(addDish));
            showToast(t("addedDish"));
        }
    });

    document.getElementById("restaurantRewards").addEventListener("click", () => {
        returnFromRestaurantRewards = true;
        setTab("level");
        window.scrollTo(0, 0);
        document.getElementById("levelBackButton").focus({ preventScroll: true });
    });

    localizeCatalog();
}
