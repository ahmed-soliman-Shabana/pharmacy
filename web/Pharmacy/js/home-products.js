
// =====================================
// DR RANA PHARMACY - HOME FEATURED PRODUCTS
// PREMIUM PRODUCT CARDS
// SUPABASE + PRODUCT UNITS
// =====================================

document.addEventListener("DOMContentLoaded", async () => {

    const client = window.supabaseClient;

    const productsGrid = document.getElementById("homeProductsGrid");
    const searchInput = document.getElementById("homeProductSearch");

    if (!productsGrid) return;

    let products = [];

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

    function getAvailableUnits(product) {

        if (product.is_available === false) {
            return [];
        }

        return (product.units || []).filter(unit => {

            return (
                unit.is_available !== false &&
                Number.isFinite(Number(unit.price)) &&
                Number(unit.price) >= 0
            );
        });
    }

    // =====================================
    // SHOW MESSAGE
    // =====================================

    function showMessage(message) {

        productsGrid.replaceChildren();

        const wrapper = createElement(
            "div",
            "products-loading",
            message
        );

        productsGrid.appendChild(wrapper);
    }

    // =====================================
    // UPDATE PRODUCT PRICE AND DISCOUNT
    // =====================================

    function updateProductCard(card, unit) {

        if (!unit) return;

        const currentPrice = card.querySelector(".current-price");
        const priceWrapper = card.querySelector(".product-price");
        const imageWrapper = card.querySelector(".product-image");

        if (!currentPrice || !priceWrapper) return;

        currentPrice.textContent = formatPrice(unit.price);

        const discount = getDiscount(unit);

        // إزالة السعر القديم السابق
        priceWrapper.querySelector(".old-price")?.remove();

        // تحديث السعر القديم والخصم
        let discountBadge = imageWrapper?.querySelector(".discount-badge");

        if (discount > 0) {

            const oldPriceElement = createElement(
                "del",
                "old-price",
                formatPrice(unit.old_price)
            );

            priceWrapper.appendChild(oldPriceElement);

            if (!discountBadge && imageWrapper) {

                discountBadge = createElement(
                    "span",
                    "discount-badge"
                );

                imageWrapper.appendChild(discountBadge);
            }

            if (discountBadge) {
                discountBadge.textContent = `خصم ${discount}%`;
            }

        } else {

            discountBadge?.remove();
        }

        card.dataset.unitId = unit.id;
    }

    // =====================================
    // CREATE PRODUCT CARD
    // =====================================

    function createProductCard(product) {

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

        // =====================================
        // FEATURED BADGE
        // =====================================

        const featuredBadge = createElement(
            "span",
            "home-featured-badge"
        );

        const featuredIcon = createElement(
            "i",
            "fa-solid fa-star"
        );

        featuredBadge.append(
            featuredIcon,
            document.createTextNode(" مميز")
        );

        imageWrapper.appendChild(featuredBadge);

        // =====================================
        // PRODUCT IMAGE
        // =====================================

        if (product.image_url) {

            const image = document.createElement("img");

            image.src = product.image_url;
            image.alt = product.name;
            image.loading = "lazy";
            image.decoding = "async";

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

        unitLabel.appendChild(unitSelect);
        unitWrapper.appendChild(unitLabel);

        // لو فيه وحدة واحدة فقط
        if (availableUnits.length === 1) {

            unitSelect.hidden = true;

            const singleUnit = createElement(
                "div",
                "product-single-unit",
                defaultUnit.unit_name
            );

            unitWrapper.appendChild(singleUnit);
        }

        // =====================================
        // PRICE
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

        // تحديث السعر الافتراضي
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
    // RENDER PRODUCTS
    // =====================================

    function renderProducts(list) {

        productsGrid.replaceChildren();

        if (!list.length) {

            showMessage("لا توجد منتجات مميزة متاحة حاليًا.");

            return;
        }

        const fragment = document.createDocumentFragment();

        list.forEach(product => {

            const card = createProductCard(product);

            if (card) {
                fragment.appendChild(card);
            }
        });

        if (!fragment.childNodes.length) {

            showMessage("لا توجد منتجات مميزة متاحة حاليًا.");

            return;
        }

        productsGrid.appendChild(fragment);
    }

    // =====================================
    // LOAD FEATURED PRODUCTS AND UNITS
    // =====================================

    async function loadProducts() {

        if (!client) {
            throw new Error("Supabase is not initialized.");
        }

        showMessage("جاري تحميل المنتجات المميزة...");

        const { data: productData, error: productError } = await client
            .from("products")
            .select(`
                id,
                name,
                description,
                image_url,
                is_available,
                is_active,
                is_featured,
                created_at,
                categories (
                    name
                )
            `)
            .eq("is_active", true)
            .eq("is_featured", true)
            .order("created_at", { ascending: false })
            .limit(12);

        if (productError) {
            throw productError;
        }

        const loadedProducts = productData || [];

        if (!loadedProducts.length) {

            products = [];

            renderProducts(products);

            return;
        }

        const productIds = loadedProducts.map(product => product.id);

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

        products = loadedProducts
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
                    units
                };
            })
            .filter(product =>
                getAvailableUnits(product).length > 0
            )
            .slice(0, 4);

        renderProducts(products);
    }

    // =====================================
    // HOME SEARCH
    // =====================================

    if (searchInput) {

        searchInput.addEventListener("keydown", event => {

            if (event.key !== "Enter") return;

            const searchValue = searchInput.value.trim();

            if (!searchValue) return;

            window.location.href =
                `pages/products.html?search=${encodeURIComponent(searchValue)}`;
        });
    }

    // =====================================
    // ADD TO CART
    // =====================================

    productsGrid.addEventListener("click", async event => {

        const button = event.target.closest(".add-cart-btn");

        if (!button || button.disabled) return;

        const productId = button.dataset.productId;

        const product = products.find(item =>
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

        if (!selectedUnit || selectedUnit.is_available === false) {

            alert("وحدة البيع المختارة غير متاحة حاليًا.");

            return;
        }

        if (typeof window.addToCart !== "function") {

            alert("تعذر تشغيل السلة. تأكد من تحميل cart.js.");

            return;
        }

        const originalContent = button.innerHTML;

        button.disabled = true;

        button.classList.add("is-loading");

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

            button.classList.add("is-added");

            button.innerHTML =
                '<i class="fa-solid fa-check"></i>';

            setTimeout(() => {

                button.classList.remove("is-added");

                button.innerHTML = originalContent;

            }, 1200);

        } catch (error) {

            console.error("Add to cart error:", error);

            alert("حدث خطأ أثناء إضافة المنتج للسلة.");

            button.innerHTML = originalContent;

        } finally {

            button.disabled = false;

            button.classList.remove("is-loading");
        }
    });

    // =====================================
    // INITIALIZE
    // =====================================

    try {

        await loadProducts();

    } catch (error) {

        console.error(
            "Home featured products initialization error:",
            error
        );

        showMessage(
            "حدث خطأ أثناء تحميل المنتجات المميزة. حاول مرة أخرى."
        );
    }

}
);
