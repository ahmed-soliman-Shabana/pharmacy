// =====================================
// DR RANA PHARMACY - PRODUCTS SYSTEM
// SUPABASE + PRODUCT UNITS + CATEGORIES
// =====================================

document.addEventListener("DOMContentLoaded", async () => {
    const client = window.supabaseClient;
    const productsGrid = document.getElementById("productsGrid");
    const searchInput = document.getElementById("productSearch");
    const subcategorySection = document.getElementById("subcategorySection");
    const subcategoryFilters = document.getElementById("subcategoryFilters");

    if (!productsGrid) return;

    let products = [];
    let categories = [];
    let selectedCategory = "all";
    let selectedSubcategory = "all";
    let filterContainer = null;

    const urlParams = new URLSearchParams(window.location.search);

    if (searchInput) {
        searchInput.value = urlParams.get("search") || "";
    }

    function createElement(tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined && text !== null) {
            element.textContent = text;
        }
        return element;
    }

    function getCategoryObject(product) {
        const category = product.categories;

        if (Array.isArray(category)) {
            return category[0] || null;
        }

        return category || null;
    }

    function formatPrice(price) {
        return `${Number(price).toFixed(2)} جنيه`;
    }

    function showMessage(message, icon = "fa-circle-info") {
        productsGrid.replaceChildren();

        const wrapper = createElement("div", "no-products");
        const iconElement = createElement("i", `fa-solid ${icon}`);

        iconElement.setAttribute("aria-hidden", "true");

        const heading = createElement("h3", "", message);

        wrapper.append(iconElement, heading);
        productsGrid.appendChild(wrapper);

        productsGrid.setAttribute("aria-busy", "false");
    }

    function getDiscount(unit) {
        const currentPrice = Number(unit.price);
        const oldPrice = Number(unit.old_price);

        if (
            unit.old_price === null ||
            unit.old_price === undefined ||
            !Number.isFinite(currentPrice) ||
            !Number.isFinite(oldPrice) ||
            oldPrice <= currentPrice ||
            oldPrice <= 0 ||
            currentPrice < 0
        ) {
            return {
                hasDiscount: false,
                percentage: 0
            };
        }

        const percentage = Math.round(
            ((oldPrice - currentPrice) / oldPrice) * 100
        );

        return {
            hasDiscount: percentage > 0,
            percentage
        };
    }

    function isUnitAvailable(unit) {
        return (
            unit.is_available !== false &&
            Number.isFinite(Number(unit.price)) &&
            Number(unit.price) >= 0
        );
    }

    function getAvailableUnits(product) {
        if (product.is_available === false) {
            return [];
        }

        return (product.units || []).filter(isUnitAvailable);
    }

    function setCartButtonState(button, state, label) {
        button.replaceChildren();

        const icon = createElement(
            "i",
            `fa-solid ${state === "loading"
                ? "fa-spinner fa-spin"
                : state === "unavailable"
                    ? "fa-ban"
                    : "fa-cart-plus"
            }`
        );

        icon.setAttribute("aria-hidden", "true");

        const text = createElement("span", "", label);

        button.append(icon, text);
    }

    // =====================================
    // LOAD CATEGORIES
    // =====================================

    async function loadCategories() {
        const { data, error } = await client
            .from("categories")
            .select("id, name, parent_id, sort_order, is_active")
            .eq("is_active", true)
            .order("sort_order", { ascending: true });

        if (error) throw error;

        categories = data || [];

        createCategoryFilters();
    }

    // =====================================
    // MAIN CATEGORY FILTERS
    // =====================================

    function createCategoryFilters() {
        const existingButton = document.querySelector(
            ".main-category-filters .filter-btn"
        );

        if (!existingButton) {
            console.error("Category filter buttons not found.");
            return;
        }

        filterContainer = existingButton.parentElement;
        filterContainer.replaceChildren();

        const allButton = createElement(
            "button",
            "filter-btn active",
            "كل المنتجات"
        );

        allButton.type = "button";
        allButton.dataset.category = "all";
        allButton.setAttribute("aria-pressed", "true");

        filterContainer.appendChild(allButton);

        const mainCategories = categories.filter(
            category => !category.parent_id
        );

        mainCategories.forEach(category => {
            const button = createElement(
                "button",
                "filter-btn",
                category.name
            );

            button.type = "button";
            button.dataset.category = category.id;
            button.setAttribute("aria-pressed", "false");

            filterContainer.appendChild(button);
        });

        filterContainer.addEventListener("click", event => {
            const button = event.target.closest(".filter-btn");

            if (!button || !filterContainer.contains(button)) {
                return;
            }

            selectedCategory = button.dataset.category || "all";
            selectedSubcategory = "all";

            filterContainer
                .querySelectorAll(".filter-btn")
                .forEach(item => {
                    const isActive = item === button;

                    item.classList.toggle("active", isActive);

                    item.setAttribute(
                        "aria-pressed",
                        String(isActive)
                    );
                });

            renderSubcategories();
            renderProducts();
        });

        if (subcategorySection) {
            subcategorySection.hidden = true;
        }
    }


    // =====================================
    // APPLY CATEGORY FROM HOMEPAGE URL
    // =====================================

    function applyCategoryFromUrl() {
        const requestedCategory = urlParams.get("category");

        if (!requestedCategory) return;

        const normalize = value =>
            String(value || "").trim().replace(/\s+/g, " ");

        const category = categories.find(item =>
            String(item.id) === requestedCategory ||
            normalize(item.name) === normalize(requestedCategory)
        );

        // لو القسم الموجود في الرابط غير موجود في قاعدة البيانات
        if (!category) {
            selectedCategory = "__category_not_found__";
            selectedSubcategory = "all";

            const title = document.getElementById("productsTitle");

            if (title) {
                title.textContent = requestedCategory;
            }

            return;
        }

        // لو القسم فرعي، نحدد القسم الرئيسي والأبناء
        if (category.parent_id) {
            selectedCategory = String(category.parent_id);
            selectedSubcategory = String(category.id);
        } else {
            selectedCategory = String(category.id);
            selectedSubcategory = "all";
        }

        // تحديث زر القسم الرئيسي النشط
        if (filterContainer) {
            filterContainer
                .querySelectorAll(".filter-btn")
                .forEach(button => {
                    const isActive =
                        String(button.dataset.category) === selectedCategory;

                    button.classList.toggle("active", isActive);
                    button.setAttribute("aria-pressed", String(isActive));
                });
        }

        // إظهار الأقسام الفرعية وتحديد القسم المختار
        renderSubcategories();

        if (selectedSubcategory !== "all" && subcategoryFilters) {
            subcategoryFilters
                .querySelectorAll("[data-subcategory]")
                .forEach(button => {
                    const isActive =
                        String(button.dataset.subcategory) === selectedSubcategory;

                    button.classList.toggle("active", isActive);
                    button.setAttribute("aria-pressed", String(isActive));
                });
        }

        // تحديث عنوان المنتجات
        const title = document.getElementById("productsTitle");

        if (title) {
            title.textContent = category.name;
        }

        const description = document.querySelector(".products-toolbar p");

        if (description) {
            description.textContent = `المنتجات التابعة لقسم ${category.name}`;
        }
    }


    // =====================================
    // SUBCATEGORIES
    // =====================================

    function renderSubcategories() {
        if (!subcategorySection || !subcategoryFilters) {
            return;
        }

        subcategoryFilters.replaceChildren();

        if (selectedCategory === "all") {
            subcategorySection.hidden = true;
            return;
        }

        const children = categories.filter(category =>
            String(category.parent_id) === String(selectedCategory)
        );

        if (!children.length) {
            subcategorySection.hidden = true;
            return;
        }

        subcategorySection.hidden = false;

        const allButton = createElement(
            "button",
            "filter-btn active",
            "كل التصنيفات الفرعية"
        );

        allButton.type = "button";
        allButton.dataset.subcategory = "all";
        allButton.setAttribute("aria-pressed", "true");

        subcategoryFilters.appendChild(allButton);

        children.forEach(category => {
            const button = createElement(
                "button",
                "filter-btn",
                category.name
            );

            button.type = "button";
            button.dataset.subcategory = category.id;
            button.setAttribute("aria-pressed", "false");

            subcategoryFilters.appendChild(button);
        });
    }

    if (subcategoryFilters) {
        subcategoryFilters.addEventListener("click", event => {
            const button = event.target.closest("[data-subcategory]");

            if (!button) return;

            selectedSubcategory =
                button.dataset.subcategory || "all";

            subcategoryFilters
                .querySelectorAll("[data-subcategory]")
                .forEach(item => {
                    const isActive = item === button;

                    item.classList.toggle("active", isActive);

                    item.setAttribute(
                        "aria-pressed",
                        String(isActive)
                    );
                });

            renderProducts();
        });
    }

    // =====================================
    // LOAD PRODUCTS + UNITS
    // =====================================


    // =====================================
    // LOAD PRODUCTS + UNITS + MULTIPLE CATEGORIES
    // =====================================

    async function loadProducts() {
        showMessage(
            "جاري تحميل المنتجات...",
            "fa-spinner fa-spin"
        );

        const { data, error } = await client
            .from("products")
            .select(`
            id,
            name,
            description,
            image_url,
            category_id,
            stock_quantity,
            is_available,
            is_active,
            created_at,
            categories (
                id,
                name,
                parent_id
            )
        `)
            .eq("is_active", true)
            .order("created_at", { ascending: false });

        if (error) throw error;

        const loadedProducts = data || [];

        if (!loadedProducts.length) {
            products = [];
            renderProducts();
            return;
        }

        const productIds = loadedProducts.map(product => product.id);

        // تحميل وحدات البيع
        const { data: unitsData, error: unitsError } = await client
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

        if (unitsError) throw unitsError;

        // تحميل جميع تصنيفات المنتجات من جدول الربط
        const { data: relationsData, error: relationsError } = await client
            .from("product_categories")
            .select("product_id, category_id")
            .in("product_id", productIds);

        if (relationsError) throw relationsError;

        const units = unitsData || [];
        const relations = relationsData || [];

        // تجميع التصنيفات حسب المنتج
        const categoriesMap = new Map();

        relations.forEach(relation => {
            const productId = String(relation.product_id);

            if (!categoriesMap.has(productId)) {
                categoriesMap.set(productId, new Set());
            }

            categoriesMap.get(productId).add(
                String(relation.category_id)
            );
        });

        products = loadedProducts.map(product => {
            const legacyCategory = getCategoryObject(product);

            // التصنيفات المرتبطة بالمنتج
            const assignedCategoryIds =
                categoriesMap.get(String(product.id)) || new Set();

            // دعم المنتجات القديمة التي لم تُسجل في جدول الربط
            if (assignedCategoryIds.size === 0 && product.category_id) {
                assignedCategoryIds.add(String(product.category_id));
            }

            // معلومات كل التصنيفات المرتبطة
            const assignedCategories = [...assignedCategoryIds]
                .map(categoryId =>
                    categories.find(item =>
                        String(item.id) === categoryId
                    )
                )
                .filter(Boolean);

            // استخراج الأقسام الرئيسية المرتبطة
            const parentCategoryIds = new Set();

            assignedCategories.forEach(category => {
                if (category.parent_id) {
                    parentCategoryIds.add(String(category.parent_id));
                } else {
                    parentCategoryIds.add(String(category.id));
                }
            });

            // دعم التصنيف القديم إذا لم يظهر في القائمة
            if (legacyCategory) {
                if (legacyCategory.parent_id) {
                    parentCategoryIds.add(
                        String(legacyCategory.parent_id)
                    );
                } else {
                    parentCategoryIds.add(
                        String(legacyCategory.id)
                    );
                }
            }

            const productUnits = units.filter(unit =>
                String(unit.product_id) === String(product.id)
            );

            return {
                ...product,

                units: productUnits,

                // جميع التصنيفات المرتبطة
                assigned_category_ids: [...assignedCategoryIds],

                // جميع الأقسام الرئيسية المرتبطة
                parent_category_ids: [...parentCategoryIds],

                // أسماء التصنيفات للبحث والعرض
                // أسماء جميع التصنيفات
                assigned_category_names: assignedCategories.map(
                    category => category.name
                ),

                // أسماء التصنيفات الفرعية فقط
                assigned_subcategory_names: [
                    ...new Set(
                        assignedCategories
                            .filter(category => category.parent_id)
                            .map(category => category.name)
                    )
                ],

                category_name:
                    assignedCategories[0]?.name ||
                    legacyCategory?.name ||
                    "منتجات",

                parent_category_name:
                    categories.find(item =>
                        String(item.id) === [...parentCategoryIds][0]
                    )?.name || "منتجات",

                // الاحتفاظ بالتصنيف القديم للتوافق
                category_id:
                    product.category_id ||
                    legacyCategory?.id ||
                    null,

                parent_category_id:
                    [...parentCategoryIds][0] || null
            };
        });

        renderProducts();
    }

    // =====================================
    // PRICE / DISCOUNT DISPLAY
    // =====================================

    function updateUnitDisplay(card, unit) {
        const priceWrapper =
            card.querySelector(".product-price");

        const addButton =
            card.querySelector(".add-cart-btn");

        const discountBadge =
            card.querySelector(".unit-discount-badge");

        if (!priceWrapper || !addButton) return;

        priceWrapper.replaceChildren();

        if (!unit || !isUnitAvailable(unit)) {
            priceWrapper.appendChild(
                createElement(
                    "span",
                    "current-price",
                    "لا توجد وحدة متاحة"
                )
            );

            addButton.disabled = true;
            addButton.classList.add("out-of-stock");

            setCartButtonState(
                addButton,
                "unavailable",
                "غير متوفر"
            );

            if (discountBadge) {
                discountBadge.style.display = "none";
            }

            return;
        }

        const discount = getDiscount(unit);

        priceWrapper.classList.toggle(
            "has-discount",
            discount.hasDiscount
        );

        priceWrapper.appendChild(
            createElement(
                "span",
                "current-price",
                formatPrice(unit.price)
            )
        );

        if (discount.hasDiscount) {
            priceWrapper.appendChild(
                createElement(
                    "del",
                    "old-price",
                    formatPrice(unit.old_price)
                )
            );
        }

        if (discountBadge) {
            if (discount.hasDiscount) {
                discountBadge.textContent =
                    `خصم ${discount.percentage}%`;

                discountBadge.style.display = "inline-flex";
            } else {
                discountBadge.style.display = "none";
            }
        }

        const productUnavailable =
            card.dataset.productAvailable === "false";

        addButton.disabled = productUnavailable;

        addButton.classList.toggle(
            "out-of-stock",
            productUnavailable
        );

        if (productUnavailable) {
            setCartButtonState(
                addButton,
                "unavailable",
                "غير متوفر"
            );
        } else {
            setCartButtonState(
                addButton,
                "ready",
                "أضف للسلة"
            );
        }
    }

    // =====================================
    // PRODUCT CARD
    // =====================================

    function createProductCard(product) {
        const card = createElement(
            "article",
            "product-card"
        );

        card.dataset.productId = product.id;

        // IMAGE

        const imageWrapper = createElement(
            "div",
            "product-image"
        );

        if (product.image_url) {
            const image = document.createElement("img");

            image.src = product.image_url;
            image.alt = product.name || "صورة المنتج";
            image.loading = "lazy";

            image.onerror = () => {
                image.remove();

                const fallback = createElement(
                    "i",
                    "fa-solid fa-box-open"
                );

                fallback.setAttribute("aria-hidden", "true");
                imageWrapper.appendChild(fallback);
            };

            imageWrapper.appendChild(image);
        } else {
            const fallback = createElement(
                "i",
                "fa-solid fa-box-open"
            );

            fallback.setAttribute("aria-hidden", "true");
            imageWrapper.appendChild(fallback);
        }

        // AVAILABILITY

        const productAvailable =
            product.is_available !== false;

        card.dataset.productAvailable =
            String(productAvailable);

        if (!productAvailable) {
            const badge = createElement(
                "span",
                "availability-badge",
                "غير متوفر"
            );

            imageWrapper.appendChild(badge);
        }

        // DISCOUNT BADGE

        const discountBadge = createElement(
            "span",
            "unit-discount-badge"
        );

        discountBadge.style.display = "none";

        imageWrapper.appendChild(discountBadge);

        // PRODUCT INFORMATION

        const info = createElement(
            "div",
            "product-info"
        );

        // PRODUCT CATEGORIES BADGES

        const categoryWrapper = createElement(
            "div",
            "product-categories"
        );

        const subcategoryNames =
            product.assigned_subcategory_names || [];

        if (subcategoryNames.length > 0) {

            subcategoryNames.forEach(categoryName => {

                const badge = createElement(
                    "span",
                    "product-category",
                    categoryName
                );

                categoryWrapper.appendChild(badge);
            });

        } else {

            const badge = createElement(
                "span",
                "product-category",
                product.category_name || "منتجات"
            );

            categoryWrapper.appendChild(badge);
        }

        const name = createElement(
            "h3",
            "product-name",
            product.name
        );

        const description = createElement(
            "p",
            "product-description",
            product.description || "اكتشف تفاصيل المنتج."
        );

        // UNIT SELECT

        const unitLabel = createElement(
            "label",
            "unit-select-label",
            "اختر وحدة الشراء:"
        );

        const unitSelect = document.createElement("select");

        unitSelect.className = "product-unit-select";

        unitSelect.setAttribute(
            "aria-label",
            `اختر وحدة شراء ${product.name}`
        );

        const availableUnits = getAvailableUnits(product);

        let selectedUnit = availableUnits[0] || null;

        (product.units || []).forEach(unit => {
            const option = document.createElement("option");

            option.value = unit.id;

            option.textContent =
                `${unit.unit_name} - ${formatPrice(unit.price)}` +
                (isUnitAvailable(unit) ? "" : " (غير متاح)");

            option.disabled =
                !isUnitAvailable(unit) || !productAvailable;

            unitSelect.appendChild(option);
        });

        if (selectedUnit) {
            unitSelect.value = selectedUnit.id;
        } else {
            const option = document.createElement("option");

            option.value = "";
            option.textContent = "لا توجد وحدات متاحة";
            option.selected = true;

            unitSelect.appendChild(option);
        }

        unitSelect.disabled =
            !productAvailable || availableUnits.length === 0;

        unitLabel.appendChild(unitSelect);

        // PRICE + CART BUTTON

        const bottom = createElement(
            "div",
            "product-bottom"
        );

        const priceWrapper = createElement(
            "div",
            "product-price"
        );

        const addButton = createElement(
            "button",
            "add-cart-btn"
        );

        addButton.type = "button";
        addButton.dataset.productId = product.id;

        addButton.disabled =
            !productAvailable || !selectedUnit;

        bottom.append(priceWrapper, addButton);

        info.append(
            categoryWrapper,
            name,
            description,
            unitLabel,
            bottom
        );

        card.append(imageWrapper, info);

        updateUnitDisplay(card, selectedUnit);

        // CHANGE UNIT

        unitSelect.addEventListener("change", () => {
            selectedUnit = product.units.find(unit =>
                String(unit.id) === String(unitSelect.value)
            );

            updateUnitDisplay(card, selectedUnit);
        });

        return card;
    }

    // =====================================
    // FILTER + RENDER PRODUCTS
    // =====================================


    // =====================================
    // FILTER + RENDER PRODUCTS
    // SUPPORT MULTIPLE CATEGORIES
    // =====================================

    function renderProducts() {
        const searchValue = searchInput
            ? searchInput.value.trim().toLowerCase()
            : "";

        const filteredProducts = products.filter(product => {

            let matchesCategory = true;

            if (selectedCategory !== "all") {

                if (selectedSubcategory !== "all") {

                    // البحث داخل جميع التصنيفات الفرعية المرتبطة
                    matchesCategory =
                        (product.assigned_category_ids || []).some(id =>
                            String(id) === String(selectedSubcategory)
                        ) ||
                        String(product.category_id) ===
                        String(selectedSubcategory);

                } else {

                    // البحث داخل جميع الأقسام الرئيسية المرتبطة
                    matchesCategory =
                        (product.parent_category_ids || []).some(id =>
                            String(id) === String(selectedCategory)
                        ) ||
                        String(product.parent_category_id) ===
                        String(selectedCategory) ||
                        String(product.category_id) ===
                        String(selectedCategory);
                }
            }

            // البحث في اسم المنتج والوصف وجميع أسماء تصنيفاته
            const searchableText = [
                product.name,
                product.description,
                product.category_name,
                product.parent_category_name,
                ...(product.assigned_category_names || [])
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            return (
                matchesCategory &&
                searchableText.includes(searchValue)
            );
        });

        productsGrid.replaceChildren();

        productsGrid.setAttribute("aria-busy", "false");

        if (!filteredProducts.length) {
            showMessage(
                "لا توجد منتجات مطابقة لبحثك.",
                "fa-box-open"
            );

            return;
        }

        const fragment = document.createDocumentFragment();

        filteredProducts.forEach(product => {
            fragment.appendChild(
                createProductCard(product)
            );
        });

        productsGrid.appendChild(fragment);
    }


    // =====================================
    // SEARCH
    // =====================================

    if (searchInput) {
        searchInput.addEventListener(
            "input",
            renderProducts
        );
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

        const unitSelect =
            card.querySelector(".product-unit-select");

        const unitId = unitSelect?.value;

        const unit = product.units.find(item =>
            String(item.id) === String(unitId)
        );

        if (
            !unit ||
            !isUnitAvailable(unit) ||
            product.is_available === false
        ) {
            alert("وحدة البيع المختارة غير متاحة حاليًا.");
            return;
        }

        if (typeof window.addToCart !== "function") {
            alert(
                "تعذر تشغيل السلة. تأكد من تحميل cart.js."
            );

            return;
        }

        button.disabled = true;

        setCartButtonState(
            button,
            "loading",
            "جاري الإضافة"
        );

        try {
            await window.addToCart({
                id: product.id,
                unit_id: unit.id,
                unit_name: unit.unit_name,
                name: product.name,
                price: Number(unit.price),
                old_price: unit.old_price,
                category: product.category_name,
                icon: "fa-solid fa-box-open"
            });
        } catch (error) {
            console.error("Add to cart error:", error);

            alert("حدث خطأ أثناء إضافة المنتج للسلة.");
        } finally {
            updateUnitDisplay(card, unit);
        }
    });

    // =====================================
    // INITIALIZE
    // =====================================

    try {
        if (!client) {
            throw new Error(
                "Supabase client is not initialized."
            );
        }
        await loadCategories();
        applyCategoryFromUrl();
        await loadProducts();

    } catch (error) {
        console.error("Products page error:", error);

        showMessage(
            "حدث خطأ أثناء الاتصال بقاعدة البيانات.",
            "fa-triangle-exclamation"
        );
    }
});