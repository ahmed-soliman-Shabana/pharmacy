
// =====================================
// DR RANA PHARMACY - OFFERS PRODUCTS
// SAME CARD DESIGN AS HOME FEATURED PRODUCTS
// SUPABASE + PRODUCT UNITS + DISCOUNTS
// =====================================

document.addEventListener("DOMContentLoaded", async () => {

    const client = window.supabaseClient;

    const offersGrid = document.getElementById("offers-grid");
    const searchInput = document.getElementById("offersSearch");

    if (!offersGrid) return;

    let offers = [];

    // =====================================
    // HELPERS
    // =====================================

    function createElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== undefined && text !== null) {
            element.textContent = text;
        }

        return element;
    }

    function formatPrice(price) {
        return `${Number(price).toFixed(2)} جنيه`;
    }

    function getDiscount(unit) {

        const price = Number(unit.price);
        const oldPrice = Number(unit.old_price);

        if (
            unit.old_price === null ||
            unit.old_price === undefined ||
            !Number.isFinite(price) ||
            !Number.isFinite(oldPrice) ||
            oldPrice <= price ||
            oldPrice <= 0
        ) {
            return 0;
        }

        return Math.round(
            ((oldPrice - price) / oldPrice) * 100
        );
    }

    // =====================================
    // AVAILABLE DISCOUNTED UNITS
    // =====================================

    function getAvailableUnits(product) {

        if (product.is_available === false) {
            return [];
        }

        return (product.units || []).filter(unit => {

            return (
                unit.is_available !== false &&
                Number.isFinite(Number(unit.price)) &&
                Number(unit.price) >= 0 &&
                getDiscount(unit) > 0
            );
        });
    }

    // =====================================
    // SHOW MESSAGE
    // =====================================

    function showMessage(message) {

        offersGrid.replaceChildren();

        const wrapper = createElement(
            "div",
            "products-loading",
            message
        );

        offersGrid.appendChild(wrapper);
    }

    // =====================================
    // UPDATE CARD PRICE AND DISCOUNT
    // SAME LOGIC AS HOME FEATURED PRODUCTS
    // =====================================

    function updateProductCard(card, unit) {

        if (!unit) return;

        const currentPrice = card.querySelector(".current-price");
        const oldPrice = card.querySelector(".old-price");
        const discountBadge = card.querySelector(".discount-badge");
        const priceWrapper = card.querySelector(".product-price");

        if (!currentPrice || !priceWrapper) return;

        currentPrice.textContent = formatPrice(unit.price);

        const discount = getDiscount(unit);

        if (discount > 0) {

            if (oldPrice) {

                oldPrice.textContent = formatPrice(unit.old_price);

            } else {

                const oldPriceElement = createElement(
                    "del",
                    "old-price",
                    formatPrice(unit.old_price)
                );

                priceWrapper.appendChild(oldPriceElement);
            }

            if (discountBadge) {

                discountBadge.textContent = `خصم ${discount}%`;

            } else {

                const badge = createElement(
                    "span",
                    "discount-badge",
                    `خصم ${discount}%`
                );

                // SAME DISCOUNT BADGE STYLE AS HOME CARDS

                badge.style.position = "absolute";
                badge.style.top = "10px";
                badge.style.left = "10px";
                badge.style.right = "auto";
                badge.style.zIndex = "3";

                badge.style.background = "#dc3545";
                badge.style.color = "#ffffff";
                badge.style.padding = "6px 10px";
                badge.style.borderRadius = "20px";
                badge.style.fontSize = "11px";
                badge.style.fontWeight = "800";

                badge.style.boxShadow =
                    "0 2px 8px rgba(0,0,0,0.10)";

                badge.style.display = "inline-flex";
                badge.style.alignItems = "center";

                card.querySelector(".product-image")
                    ?.appendChild(badge);
            }

        } else {

            oldPrice?.remove();
            discountBadge?.remove();
        }

        card.dataset.unitId = unit.id;
    }

    // =====================================
    // CREATE OFFER CARD
    // EXACT SAME STRUCTURE AS HOME FEATURED
    // =====================================

    function createOfferCard(product) {

        const card = createElement("article", "product-card");

        const availableUnits = getAvailableUnits(product);

        const defaultUnit = availableUnits[0];

        if (!defaultUnit) return null;

        // =====================================
        // IMAGE
        // =====================================

        const imageWrapper = createElement(
            "div",
            "product-image"
        );

        imageWrapper.style.position = "relative";

        // =====================================
        // PRODUCT IMAGE
        // =====================================

        if (product.image_url) {

            const image = document.createElement("img");

            image.src = product.image_url;
            image.alt = product.name;
            image.loading = "lazy";

            image.style.width = "100%";
            image.style.height = "100%";
            image.style.objectFit = "cover";

            image.onerror = () => {

                image.remove();

                const fallback = createElement(
                    "i",
                    "fa-solid fa-box-open image-fallback"
                );

                imageWrapper.appendChild(fallback);
            };

            imageWrapper.appendChild(image);

        } else {

            const fallback = createElement(
                "i",
                "fa-solid fa-box-open image-fallback"
            );

            imageWrapper.appendChild(fallback);
        }

        // =====================================
        // PRODUCT INFORMATION
        // =====================================

        const info = createElement(
            "div",
            "product-info"
        );

        const category = createElement(
            "span",
            "product-category",
            product.category_name
        );

        const name = createElement(
            "h3",
            "",
            product.name
        );

        const description = createElement(
            "p",
            "product-description",
            product.description || "اكتشف تفاصيل المنتج."
        );

        // =====================================
        // UNIT SELECTOR
        // SAME AS HOME FEATURED PRODUCTS
        // =====================================

        const unitWrapper = createElement(
            "div",
            "product-unit-wrapper"
        );

        const unitLabel = createElement(
            "label",
            "product-unit-label",
            "وحدة الشراء"
        );

        const unitSelect = createElement(
            "select",
            "product-unit-select"
        );

        unitSelect.setAttribute(
            "aria-label",
            `اختر وحدة شراء ${product.name}`
        );

        availableUnits.forEach(unit => {

            const option = document.createElement("option");

            option.value = unit.id;

            option.textContent =
                `${unit.unit_name} - ${formatPrice(unit.price)}`;

            unitSelect.appendChild(option);
        });

        unitSelect.style.width = "100%";
        unitSelect.style.padding = "9px 10px";
        unitSelect.style.marginTop = "6px";
        unitSelect.style.border = "1px solid #dce8e2";
        unitSelect.style.borderRadius = "8px";
        unitSelect.style.background = "#fff";
        unitSelect.style.color = "#183b32";
        unitSelect.style.fontFamily = "inherit";
        unitSelect.style.fontSize = "13px";
        unitSelect.style.cursor = "pointer";

        unitLabel.appendChild(unitSelect);
        unitWrapper.appendChild(unitLabel);

        // لو فيه وحدة واحدة فقط، نعرض اسمها بدل قائمة الاختيار

        if (availableUnits.length === 1) {

            unitSelect.hidden = true;

            const singleUnit = createElement(
                "div",
                "product-single-unit",
                defaultUnit.unit_name
            );

            singleUnit.style.marginTop = "6px";
            singleUnit.style.color = "#087f5b";
            singleUnit.style.fontSize = "13px";
            singleUnit.style.fontWeight = "700";

            unitWrapper.appendChild(singleUnit);
        }

        // =====================================
        // PRICE
        // SAME AS HOME FEATURED PRODUCTS
        // =====================================

        const bottom = createElement(
            "div",
            "product-bottom"
        );

        const priceWrapper = createElement(
            "div",
            "product-price"
        );

        const currentPriceElement = createElement(
            "span",
            "current-price"
        );

        priceWrapper.appendChild(currentPriceElement);

        // =====================================
        // ADD TO CART
        // SAME BUTTON AS HOME FEATURED PRODUCTS
        // =====================================

        const addButton = createElement(
            "button",
            "add-cart-btn"
        );

        addButton.type = "button";
        addButton.dataset.productId = product.id;

        addButton.setAttribute(
            "aria-label",
            `إضافة ${product.name} إلى السلة`
        );

        addButton.title = "إضافة للسلة";

        const buttonIcon = createElement(
            "i",
            "fa-solid fa-cart-plus"
        );

        addButton.appendChild(buttonIcon);

        // =====================================
        // APPEND
        // =====================================

        bottom.append(
            priceWrapper,
            addButton
        );

        info.append(
            category,
            name,
            description,
            unitWrapper,
            bottom
        );

        card.append(
            imageWrapper,
            info
        );

        // تحديث السعر وشارة الخصم حسب الوحدة الافتراضية

        updateProductCard(card, defaultUnit);

        // =====================================
        // UNIT CHANGE
        // =====================================

        unitSelect.addEventListener("change", () => {

            const selectedUnit = availableUnits.find(unit =>
                String(unit.id) === String(unitSelect.value)
            );

            if (selectedUnit) {
                updateProductCard(card, selectedUnit);
            }
        });

        return card;
    }

    // =====================================
    // RENDER OFFERS
    // =====================================

    function renderOffers(list) {

        offersGrid.replaceChildren();

        if (!list.length) {

            showMessage("لا توجد عروض متاحة حاليًا.");

            return;
        }

        const fragment = document.createDocumentFragment();

        list.forEach(product => {

            const card = createOfferCard(product);

            if (card) {
                fragment.appendChild(card);
            }
        });

        if (!fragment.childNodes.length) {

            showMessage("لا توجد عروض متاحة حاليًا.");

            return;
        }

        offersGrid.appendChild(fragment);
    }

    // =====================================
    // SEARCH OFFERS
    // =====================================

    function filterOffers() {

        const searchValue = searchInput
            ? searchInput.value.trim().toLowerCase()
            : "";

        const filteredOffers = offers.filter(product => {

            const searchableText = [
                product.name,
                product.description,
                product.category_name
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            return searchableText.includes(searchValue);
        });

        renderOffers(filteredOffers);
    }

    // =====================================
    // LOAD OFFERS AND UNITS
    // =====================================

    async function loadOffers() {

        if (!client) {
            throw new Error("Supabase is not initialized.");
        }

        showMessage("جاري تحميل العروض...");

        // تحميل المنتجات النشطة

        const { data: productData, error: productError } = await client
            .from("products")
            .select(`
                id,
                name,
                description,
                image_url,
                is_available,
                is_active,
                created_at,
                categories (
                    name,
                    is_active
                )
            `)
            .eq("is_active", true)
            .order("created_at", { ascending: false });

        if (productError) {
            throw productError;
        }

        const loadedProducts = productData || [];

        if (!loadedProducts.length) {

            offers = [];

            renderOffers(offers);

            return;
        }

        const productIds = loadedProducts.map(product => product.id);

        // تحميل وحدات البيع

        const { data: unitData, error: unitError } = await client
            .from("product_units")
            .select(`
                id,
                product_id,
                unit_name,
                price,
                old_price,
                is_available,
                sort_order
            `)
            .in("product_id", productIds)
            .order("sort_order", { ascending: true });

        if (unitError) {
            throw unitError;
        }

        const allUnits = unitData || [];

        // ربط الوحدات بالمنتجات

        offers = loadedProducts
            .map(product => {

                const category = Array.isArray(product.categories)
                    ? product.categories[0]
                    : product.categories;

                const units = allUnits.filter(unit =>
                    String(unit.product_id) === String(product.id)
                );

                return {
                    ...product,
                    category_name: category?.name || "منتجات",
                    category_is_active: category?.is_active,
                    units
                };
            })

            // استبعاد التصنيفات غير النشطة

            .filter(product => product.category_is_active !== false)

            // إظهار المنتجات التي لديها وحدات عليها خصم فقط

            .filter(product =>
                getAvailableUnits(product).length > 0
            );

        renderOffers(offers);
    }

    // =====================================
    // SEARCH EVENT
    // =====================================

    if (searchInput) {

        searchInput.addEventListener("input", filterOffers);
    }

    // =====================================
    // ADD TO CART
    // SAME CART SYSTEM
    // =====================================

    offersGrid.addEventListener("click", async event => {

        const button = event.target.closest(".add-cart-btn");

        if (!button || button.disabled) return;

        const productId = button.dataset.productId;

        const product = offers.find(item =>
            String(item.id) === String(productId)
        );

        if (!product) return;

        const card = button.closest(".product-card");

        const unitSelect = card?.querySelector(
            ".product-unit-select"
        );

        const selectedUnitId =
            unitSelect?.value || card?.dataset.unitId;

        const selectedUnit = product.units.find(unit =>
            String(unit.id) === String(selectedUnitId)
        );

        if (
            !selectedUnit ||
            selectedUnit.is_available === false ||
            product.is_available === false ||
            getDiscount(selectedUnit) <= 0
        ) {

            alert("وحدة البيع المختارة غير متاحة أو لم يعد عليها خصم.");

            return;
        }

        if (typeof window.addToCart !== "function") {

            alert("تعذر تشغيل السلة. تأكد من تحميل cart.js.");

            return;
        }

        const originalContent = button.innerHTML;

        button.disabled = true;

        try {

            await window.addToCart({

                id: product.id,

                unit_id: selectedUnit.id,

                unit_name: selectedUnit.unit_name,

                name: product.name,

                price: Number(selectedUnit.price),

                old_price: selectedUnit.old_price,

                category: product.category_name,

                icon: "fa-solid fa-box-open"
            });

        } catch (error) {

            console.error("Offer add to cart error:", error);

            alert("حدث خطأ أثناء إضافة المنتج للسلة.");

        } finally {

            button.disabled = false;

            button.innerHTML = originalContent;
        }
    });

    // =====================================
    // INITIALIZE
    // =====================================

    try {

        await loadOffers();

    } catch (error) {

        console.error(
            "Offers initialization error:",
            error
        );

        showMessage(
            "حدث خطأ أثناء تحميل العروض. حاول مرة أخرى."
        );
    }

});
