
// =====================================
// DR RANA PHARMACY - MAIN JAVASCRIPT
// =====================================

document.addEventListener("DOMContentLoaded", () => {

    // =====================================
    // 1. REGISTER STORE VISIT
    // =====================================

    async function registerStoreVisit() {

        const VISIT_KEY = "dr_rana_visit_registered";

        try {

            // Check if this tab session was already counted
            if (sessionStorage.getItem(VISIT_KEY) === "true") {
                return;
            }

            const client = window.supabaseClient;

            if (!client) {
                console.error("Supabase client is not available.");
                return;
            }

            // Prevent duplicate requests during the same page session
            sessionStorage.setItem(VISIT_KEY, "true");

            const { data, error } = await client.rpc(
                "register_store_visit"
            );

            if (error) {
                // Allow retry if registration failed
                sessionStorage.removeItem(VISIT_KEY);

                console.error("Visit registration error:", error);

                return;
            }

            console.log("Store visit registered:", data);

        } catch (error) {

            try {
                sessionStorage.removeItem(VISIT_KEY);
            } catch (storageError) {
                console.error("Session storage error:", storageError);
            }

            console.error("Visit registration failed:", error);

        }

    }

    registerStoreVisit();


    // =====================================
    // 2. PRODUCT CARDS
    // =====================================

    const productCards = document.querySelectorAll(
        ".products-section .product-card"
    );

    productCards.forEach((card, index) => {

        // Preserve existing ID or generate a new one
        const productId =
            card.dataset.productId || `home-${index + 1}`;

        card.dataset.productId = productId;

        const addButton = card.querySelector(".add-cart-btn");
        const favoriteButton = card.querySelector(".favorite-btn");

        // =====================================
        // 3. ADD TO CART
        // =====================================

        if (addButton) {

            addButton.addEventListener("click", () => {

                const nameElement = card.querySelector("h3");
                const priceElement = card.querySelector(".product-price");
                const categoryElement = card.querySelector(".product-category");
                const imageIcon = card.querySelector(".product-image > i");

                if (!nameElement || !priceElement || !categoryElement) {

                    console.error(
                        "Product card is missing required information:",
                        card
                    );

                    alert("تعذر إضافة المنتج. بيانات المنتج غير مكتملة.");

                    return;
                }

                const name = nameElement.textContent.trim();

                const price = Number(
                    priceElement.textContent.replace(/[^\d.]/g, "")
                );

                const category = categoryElement.textContent.trim();

                const icon = imageIcon
                    ? imageIcon.className
                    : "";

                if (
                    !name ||
                    !category ||
                    !Number.isFinite(price) ||
                    price < 0
                ) {

                    alert("بيانات المنتج غير صحيحة.");

                    return;
                }

                const product = {
                    id: productId,
                    name: name,
                    price: price,
                    category: category,
                    icon: icon
                };

                if (typeof window.addToCart === "function") {

                    try {

                        window.addToCart(product);

                    } catch (error) {

                        console.error("Cart Error:", error);

                        alert(
                            "حدث خطأ أثناء إضافة المنتج. حاول مرة أخرى."
                        );

                    }

                } else {

                    console.error(
                        "addToCart function was not found. Check cart.js."
                    );

                    alert(
                        "نظام السلة غير متاح حاليًا. حاول مرة أخرى."
                    );

                }

            });

        }


        // =====================================
        // 4. FAVORITE BUTTON
        // =====================================

        if (favoriteButton) {

            const icon = favoriteButton.querySelector("i");

            if (!favoriteButton.hasAttribute("aria-pressed")) {
                favoriteButton.setAttribute("aria-pressed", "false");
            }

            favoriteButton.addEventListener("click", () => {

                if (!icon) return;

                const isFavorite =
                    favoriteButton.classList.toggle("is-favorite");

                icon.classList.toggle("fa-regular", !isFavorite);
                icon.classList.toggle("fa-solid", isFavorite);

                favoriteButton.setAttribute(
                    "aria-pressed",
                    String(isFavorite)
                );

            });

        }

    });


    // =====================================
    // 5. SEARCH PRODUCTS
    // =====================================

    const searchInput = document.querySelector(
        ".search-box input"
    );

    if (searchInput) {

        searchInput.addEventListener("input", () => {

            const searchValue = searchInput.value
                .trim()
                .toLowerCase();

            productCards.forEach(card => {

                const nameElement = card.querySelector("h3");

                const categoryElement = card.querySelector(
                    ".product-category"
                );

                const descriptionElement = card.querySelector(
                    ".product-description"
                );

                const productName = nameElement
                    ? nameElement.textContent.trim().toLowerCase()
                    : "";

                const category = categoryElement
                    ? categoryElement.textContent.trim().toLowerCase()
                    : "";

                const description = descriptionElement
                    ? descriptionElement.textContent.trim().toLowerCase()
                    : "";

                const matches =
                    productName.includes(searchValue) ||
                    category.includes(searchValue) ||
                    description.includes(searchValue);

                card.style.display = matches ? "" : "none";

            });

        });

    }


    // =====================================
    // 6. UPDATE CART COUNT
    // =====================================

    if (typeof window.updateCartCount === "function") {

        window.updateCartCount();

    }

});
