function initCheckout() {
    const dialog = document.getElementById("checkoutDialog");
    const form = document.getElementById("checkoutForm");
    const continueButton = document.getElementById("order");
    const error = document.getElementById("checkoutError");
    const street = document.getElementById("checkoutStreet");
    const city = document.getElementById("checkoutCity");
    const number = document.getElementById("checkoutCardNumber");
    const expiry = document.getElementById("checkoutExpiry");
    const cvc = document.getElementById("checkoutCvc");
    const exampleCardNumber = "4242424242424242";

    function clearError() {
        const invalid = form.querySelector("[aria-invalid]");
        invalid?.removeAttribute("aria-invalid");
        invalid?.removeAttribute("aria-errormessage");
        error.hidden = true;
        error.textContent = "";
    }

    function showError(field, message) {
        field.setAttribute("aria-invalid", "true");
        field.setAttribute("aria-errormessage", error.id);
        error.hidden = false;
        error.textContent = t(message);
        field.focus();
    }

    function clearForm() {
        form.reset();
        clearError();
    }

    continueButton.addEventListener("click", () => {
        if (!cart.length || dialog.open) return;
        clearForm();
        city.value = t("vilnius");
        dialog.returnValue = "";
        dialog.showModal();
        street.focus();
    });

    for (const id of ["checkoutClose", "checkoutBack"]) {
        document.getElementById(id).addEventListener("click", () => {
            clearForm();
            dialog.close();
        });
    }
    form.addEventListener("input", clearError);
    document.getElementById("checkoutSampleCard").addEventListener("click", () => {
        number.value = exampleCardNumber.replace(/(.{4})(?=.)/g, "$1 ");
        expiry.value = `12/${String(new Date().getFullYear() + 3).slice(-2)}`;
        cvc.value = "123";
        clearError();
    });

    form.addEventListener("submit", event => {
        event.preventDefault();
        if (!dialog.open || !cart.length) return;
        clearError();

        if (!street.value.trim()) return showError(street, "checkoutMissingStreet");
        if (!city.value.trim()) return showError(city, "checkoutMissingCity");
        if (number.value.replace(/[\s-]/g, "") !== exampleCardNumber) {
            return showError(number, "checkoutInvalidCard");
        }
        if (!/^(0[1-9]|1[0-2])\/?\d{2}$/.test(expiry.value.trim())) {
            return showError(expiry, "checkoutInvalidExpiry");
        }
        if (!/^\d{3}$/.test(cvc.value.trim())) return showError(cvc, "checkoutInvalidCvc");

        clearForm();
        dialog.close("confirmed");
    });

    dialog.addEventListener("close", () => {
        const confirmed = dialog.returnValue === "confirmed";
        clearForm();
        if (confirmed) placeOrder();
        else continueButton.focus({preventScroll: true});
    });
    dialog.addEventListener("cancel", clearForm);
    window.addEventListener("pagehide", clearForm);
}
