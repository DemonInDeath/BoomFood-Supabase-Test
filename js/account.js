let accountId = null;
let accountRevision = 0;
let signedIn = false;
let registering = false;
let returnToCart = false;
let authBusy = false;
let authReady = !boomFoodApi;
let authStatusKey = "";
let signingOut = false;
let savingProfileName = false;

try {
    sessionStorage.removeItem("boomfood.accountSession.v1");
} catch { /* Naršyklė gali blokuoti sesijos saugyklą. */ }

function setAccountSession(session) {
    const user = session?.user;
    const nextAccountId = user?.is_anonymous ? null : user?.id ?? null;
    authReady = true;

    if (accountId === nextAccountId) {
        refreshAccountUI();
        return;
    }

    if (displayedOrder && !displayedOrder.guest) closeDelivery();
    accountRevision++;
    accountId = nextAccountId;
    signedIn = accountId !== null;
    loadAccountData(user?.user_metadata?.display_name);
    document.getElementById("profileNameInput").value = profileData.name;
    document.getElementById("profileMessage").textContent = "";
    renderAccountData();

    if (signedIn) {
        orderHistory.forEach(order => trackOrder(order, false));
        void loadSupabaseProfile(accountId);
    } else if (["profileView", "settingsView"].some(id => !document.getElementById(id).hidden)) {
        goHome();
    }
}

async function loadSupabaseProfile(owner) {
    const revision = accountRevision;
    const lastNameChange = profileData.lastNameChangeAt;
    try {
        const { data, error } = await boomFoodApi.from("profiles")
            .select("display_name,balance_cents,xp").eq("id", owner).single();
        if (accountRevision !== revision) return;
        if (error || !data) throw error ?? new Error("Missing profile");

        if (profileData.lastNameChangeAt === lastNameChange) profileData.name = data.display_name;
        const nextBaseXP = data.xp ?? 0;
        const nextBaseBalance = (data.balance_cents ?? 0) / 100;
        xp += nextBaseXP - baseAccountXP;
        walletBalance += nextBaseBalance - baseAccountBalance;
        baseAccountXP = nextBaseXP;
        baseAccountBalance = nextBaseBalance;
        rewardedThroughLevel = Math.max(rewardedThroughLevel, getCurrentLevel());
        saveProfile();
        renderAccountData();
    } catch {
        if (accountRevision === revision) showToast(t("authProfileUnavailable"));
    }
}

function refreshAccountUI() {
    const button = document.getElementById("profileButton");
    const menu = document.getElementById("userMenu");
    button.setAttribute("aria-label", t(signedIn ? "authAccountMenu" : "authLogin"));
    button.title = t(signedIn ? "authAccount" : "authLogin");
    button.classList.toggle("guest-login", !signedIn);
    document.getElementById("headerLoginLabel").hidden = signedIn;
    button.setAttribute("aria-controls", signedIn ? "userMenu" : "authDialog");

    if (signedIn) {
        button.removeAttribute("aria-haspopup");
        button.setAttribute("aria-expanded", String(!menu.hidden));
    } else {
        button.setAttribute("aria-haspopup", "dialog");
        button.removeAttribute("aria-expanded");
        menu.hidden = true;
    }

    const action = t(registering ? "authRegister" : "authLogin");
    const intro = registering ? "authRegisterIntro" : "authLoginIntro";
    document.getElementById("authTitle").textContent = action;
    const submit = document.getElementById("authSubmit");
    submit.textContent = authBusy ? t("authWorking") : action;
    submit.disabled = authBusy || !authReady;
    document.getElementById("authForm").setAttribute("aria-busy", String(authBusy));
    for (const id of ["authLoginTab", "authRegisterTab"]) {
        document.getElementById(id).disabled = authBusy;
    }
    const status = document.getElementById("authStatus");
    status.hidden = !authStatusKey;
    status.textContent = authStatusKey ? t(authStatusKey) : "";
    document.getElementById("authIntro").textContent = t(intro);
    document.getElementById("authGuest").textContent = t(returnToCart ? "checkoutBack" : "authGuest");
    document.getElementById("authLanguage").value = currentLanguage;

    const password = document.getElementById("authPassword");
    const passwordToggle = document.getElementById("authPasswordToggle");
    const showingPassword = password.type === "text";
    passwordToggle.textContent = t(showingPassword ? "authHide" : "authShow");
    passwordToggle.setAttribute("aria-label", t(showingPassword ? "authHidePassword" : "authShowPassword"));
}

function setAuthMode(register) {
    registering = register;
    authStatusKey = "";
    const dialog = document.getElementById("authDialog");
    const password = document.getElementById("authPassword");
    const name = document.getElementById("authName");
    const confirmation = document.getElementById("authConfirm");
    dialog.classList.toggle("is-registering", register);
    document.getElementById("authLoginTab").setAttribute("aria-pressed", String(!register));
    document.getElementById("authRegisterTab").setAttribute("aria-pressed", String(register));

    for (const [fieldId, input] of [["authNameField", name], ["authConfirmField", confirmation]]) {
        document.getElementById(fieldId).hidden = !register;
        input.disabled = !register;
        input.required = register;
    }
    document.getElementById("authPasswordHint").hidden = !register;
    if (register) password.setAttribute("aria-describedby", "authPasswordHint");
    else password.removeAttribute("aria-describedby");
    password.autocomplete = register ? "new-password" : "current-password";
    if (register) password.minLength = 8;
    else password.removeAttribute("minlength");
    password.type = confirmation.type = "password";
    password.value = confirmation.value = "";
    clearAuthError();
    refreshAccountUI();
}

function clearAuthError() {
    const error = document.getElementById("authError");
    const field = document.querySelector("#authForm [aria-invalid]");
    field?.removeAttribute("aria-invalid");
    field?.removeAttribute("aria-errormessage");
    error.hidden = true;
    error.textContent = "";
}

function showAuthError(field, key) {
    const error = document.getElementById("authError");
    field?.setAttribute("aria-invalid", "true");
    field?.setAttribute("aria-errormessage", error.id);
    error.hidden = false;
    error.textContent = t(key);
    field?.focus();
}

function getAuthErrorKey(error) {
    switch (error?.code) {
        case "invalid_credentials": return "authInvalidCredentials";
        case "email_not_confirmed": return "authConfirmEmail";
        case "weak_password": return "authWeakPassword";
        case "email_address_invalid": return "authBadEmail";
        case "over_email_send_rate_limit":
        case "over_request_rate_limit": return "authRateLimited";
        default: return "authUnavailable";
    }
}

function openAuth() {
    const dialog = document.getElementById("authDialog");
    if (dialog.open || authBusy) return;

    closeUserMenu();
    returnToCart = !document.getElementById("cartOverlay").hidden;
    dialog.returnValue = "";
    setAuthMode(false);
    dialog.showModal();
}

async function logoutAccount() {
    if (!signedIn || signingOut) return;
    signingOut = true;
    closeUserMenu();
    try {
        const { error } = await boomFoodApi.auth.signOut({ scope: "local" });
        if (error) throw error;
        setAccountSession(null);
        goHome();
        showToast(t("loggedOut"));
        document.getElementById("profileButton").focus({preventScroll: true});
    } catch {
        showToast(t("authUnavailable"));
    } finally {
        signingOut = false;
    }
}

function initAccount() {
    Object.assign(TEXT.lt, {
        authAccount: "Mano paskyra",
        authAccountMenu: "Atidaryti paskyros meniu",
        authLogin: "Prisijungti",
        authRegister: "Registruotis",
        authLoginIntro: "Prisijunk prie savo „BoomFood“ paskyros.",
        authRegisterIntro: "Susikurk „BoomFood“ paskyrą ir sek savo užsakymus.",
        authEmail: "El. paštas",
        authPassword: "Slaptažodis",
        authConfirm: "Pakartok slaptažodį",
        authPasswordHint: "Bent 8 simboliai.",
        authBadEmail: "Įvesk galiojantį el. pašto adresą.",
        authMissingPassword: "Įvesk slaptažodį.",
        authShortPassword: "Slaptažodį turi sudaryti bent 8 simboliai.",
        authShowPassword: "Rodyti slaptažodį",
        authHidePassword: "Slėpti slaptažodį",
        authShow: "Rodyti",
        authHide: "Slėpti",
        authMismatch: "Slaptažodžiai nesutampa.",
        authGuest: "Tęsti be paskyros",
        authWorking: "Palauk…",
        authInvalidCredentials: "Patikrink el. paštą ir slaptažodį.",
        authConfirmEmail: "Prieš prisijungdamas patvirtink el. pašto adresą.",
        authCheckEmail: "Patikrink el. paštą. Patvirtinęs adresą galėsi prisijungti.",
        authWeakPassword: "Pasirink ilgesnį arba sunkiau atspėjamą slaptažodį.",
        authRateLimited: "Per daug bandymų. Palauk ir bandyk dar kartą.",
        authUnavailable: "Veiksmo atlikti nepavyko. Patikrink ryšį ir bandyk dar kartą.",
        authProfileUnavailable: "Profilio duomenų įkelti nepavyko.",
        authProfileSaveError: "Profilio vardo išsaugoti nepavyko. Bandyk dar kartą."
    });
    Object.assign(TEXT.en, {
        authAccount: "My account",
        authAccountMenu: "Open account menu",
        authLogin: "Log in",
        authRegister: "Sign up",
        authLoginIntro: "Log in to your BoomFood account.",
        authRegisterIntro: "Create a BoomFood account and track your orders.",
        authEmail: "Email address",
        authPassword: "Password",
        authConfirm: "Confirm password",
        authPasswordHint: "At least 8 characters.",
        authBadEmail: "Enter a valid email address.",
        authMissingPassword: "Enter your password.",
        authShortPassword: "Your password must be at least 8 characters.",
        authShowPassword: "Show password",
        authHidePassword: "Hide password",
        authShow: "Show",
        authHide: "Hide",
        authMismatch: "Passwords do not match.",
        authGuest: "Continue as a guest",
        authWorking: "Please wait…",
        authInvalidCredentials: "Check your email address and password.",
        authConfirmEmail: "Confirm your email address before signing in.",
        authCheckEmail: "Check your inbox. Once you confirm your email address, you can sign in.",
        authWeakPassword: "Choose a longer or harder-to-guess password.",
        authRateLimited: "Too many attempts. Wait a moment and try again.",
        authUnavailable: "The request could not be completed. Check your connection and try again.",
        authProfileUnavailable: "Your profile could not be loaded.",
        authProfileSaveError: "Your display name could not be saved. Try again."
    });

    const dialog = document.getElementById("authDialog");
    const form = document.getElementById("authForm");
    const name = document.getElementById("authName");
    const email = document.getElementById("authEmail");
    const password = document.getElementById("authPassword");
    const confirmation = document.getElementById("authConfirm");
    document.getElementById("authLoginTab").addEventListener("click", () => {
        if (registering) setAuthMode(false);
    });
    document.getElementById("authRegisterTab").addEventListener("click", () => {
        if (!registering) setAuthMode(true);
    });
    document.getElementById("authPasswordToggle").addEventListener("click", () => {
        password.type = password.type === "password" ? "text" : "password";
        refreshAccountUI();
    });
    document.getElementById("authClose").addEventListener("click", () => dialog.close());
    document.getElementById("authGuest").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", event => {
        if (event.target !== dialog) return;
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
    form.addEventListener("input", clearAuthError);
    document.getElementById("authLanguage").addEventListener("change", event => {
        currentLanguage = event.target.value === "en" ? "en" : "lt";
        writeStoredValue(STORAGE_KEYS.language, currentLanguage);
        clearAuthError();
        applyLanguage();
    });
    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (authBusy || !authReady) return;
        clearAuthError();
        authStatusKey = "";
        const enteredName = name.value.trim();

        if (registering && (enteredName.length < 2 || enteredName.length > 30)) {
            return showAuthError(name, "noName");
        }
        if (!email.validity.valid) return showAuthError(email, "authBadEmail");
        if (!password.value) return showAuthError(password, "authMissingPassword");
        if (registering && password.value.length < 8) {
            return showAuthError(password, "authShortPassword");
        }
        if (registering && password.value !== confirmation.value) {
            return showAuthError(confirmation, "authMismatch");
        }

        if (!boomFoodApi) return showAuthError(null, "authUnavailable");
        const isRegistration = registering;
        const credentials = { email: email.value.trim(), password: password.value };
        authBusy = true;
        refreshAccountUI();
        try {
            const options = { data: { display_name: enteredName } };
            if (["http:", "https:"].includes(location.protocol)) {
                options.emailRedirectTo = location.origin + location.pathname;
            }
            const { data, error } = await (isRegistration
                ? boomFoodApi.auth.signUp({ ...credentials, options })
                : boomFoodApi.auth.signInWithPassword(credentials));
            if (error) throw error;

            if (data.session) {
                setAccountSession(data.session);
                if (dialog.open) dialog.close("signed-in");
            } else if (!isRegistration) {
                throw new Error("Missing sign-in session");
            } else if (dialog.open) {
                setAuthMode(false);
                authStatusKey = "authCheckEmail";
            } else {
                showToast(t("authCheckEmail"));
            }
        } catch (error) {
            if (dialog.open) showAuthError(null, getAuthErrorKey(error));
        } finally {
            credentials.password = "";
            authBusy = false;
            refreshAccountUI();
        }
    });
    dialog.addEventListener("close", () => {
        const success = dialog.returnValue === "signed-in";
        const fromCart = returnToCart;
        returnToCart = false;
        form.reset();
        setAuthMode(false);

        if (fromCart) {
            if (success) {
                renderCart();
                renderProfile();
            }
            document.getElementById(success ? "order" : "cartLogin").focus({preventScroll: true});
        } else if (success) {
            renderCart();
            setTab("profile");
            window.scrollTo(0, 0);
            document.getElementById("profileTitle").focus({preventScroll: true});
        } else {
            document.getElementById("profileButton").focus({preventScroll: true});
        }
    });
    boomFoodApi?.auth.onAuthStateChange((_event, session) => {
        // Supabase užbaigia sesijos pakeitimą prieš užklausas į duomenų bazę.
        setTimeout(() => setAccountSession(session), 0);
    });
    refreshAccountUI();
}
