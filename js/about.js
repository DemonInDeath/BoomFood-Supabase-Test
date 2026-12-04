// BoomFood – „Apie mus“ puslapis.
// Šis failas kraunamas PO script.js, todėl script.js keisti nereikia.

Object.assign(TEXT.lt, {
    about: "Apie mus",
    aboutTitle: "Apie BoomFood",
    aboutIntro: "„BoomFood“ vienoje vietoje rasi restoranus ir jų meniu. Išsirink patiekalus, o pateikto užsakymo būseną sek savo paskyroje.",
    aboutFeatures: "Už užsakymus gauni XP ir atrakini apdovanojimus. Mėgstamus restoranus gali išsisaugoti, o patirtimi pasidalyti atsiliepime."
});

Object.assign(TEXT.en, {
    about: "About",
    aboutTitle: "About BoomFood",
    aboutIntro: "Browse restaurants and their menus in one place. Pick your dishes and track your order in your BoomFood account.",
    aboutFeatures: "Orders earn XP and unlock rewards. Save your favourite restaurants and share your experience in a review."
});

(function () {
    const originalSetTab = setTab;
    const otherViews = ["menuView", "restaurantsView", "reviewsView", "profileView", "settingsView", "levelView"];

    setTab = function (viewName) {
        const about = document.getElementById("aboutView");

        if (viewName === "about" && about) {
            otherViews.forEach(id => {
                const view = document.getElementById(id);
                if (view) view.hidden = true;
            });

            about.hidden = false;
            return;
        }

        if (about) about.hidden = true;
        originalSetTab(viewName);
    };
})();

document.getElementById("openAbout")?.addEventListener("click", () => {
    closeUserMenu();
    setTab("about");
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.getElementById("aboutTitle").focus({ preventScroll: true });
});

document.getElementById("aboutBackButton")?.addEventListener("click", () => {
    setTab("restaurants");
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.getElementById("restaurantsTitle").focus({ preventScroll: true });
});

// Pritaiko naujus tekstus pagal pasirinktą kalbą.
applyLanguage();
