
document.addEventListener("DOMContentLoaded", async () => {

    // =====================================
    // 1. ELEMENTS
    // =====================================

    const client = window.supabaseClient;

    if (!client) {
        alert("تعذر الاتصال بقاعدة البيانات. تأكد من تحميل supabase.js");
        return;
    }

    const form = document.getElementById("productForm");
    const pageTitle = document.getElementById("formTitle");
    const submitButton = document.getElementById("submitProductButton");
    const message = document.getElementById("formMessage");

    const nameInput = document.getElementById("productName");
    const descriptionInput = document.getElementById("productDescription");

    const priceInput = document.getElementById("productPrice");
    const oldPriceInput = document.getElementById("productOldPrice");

    // Multiple categories
    const parentCategoriesList = document.getElementById("parentCategoriesList");
    const childCategoriesList = document.getElementById("childCategoriesList");

    const parentCategoriesCount = document.getElementById("parentCategoriesCount");
    const childCategoriesCount = document.getElementById("childCategoriesCount");

    const stockInput = document.getElementById("productStock");

    const imageInput = document.getElementById("productImage");
    const imagePreview = document.getElementById("imagePreview");

    const activeInput = document.getElementById("productActive");
    const availabilityInput = document.getElementById("productAvailability");

    const featuredInput = document.getElementById("productFeatured");

    // Sale type elements
    const saleTypeInput = document.getElementById("saleType");

    const singlePanel = document.getElementById("singleUnitPanel");
    const boxStripPanel = document.getElementById("boxStripPanel");

    // Single unit
    const singleUnitName = document.getElementById("singleUnitName");
    const singleUnitPrice = document.getElementById("singleUnitPrice");
    const singleUnitOldPrice = document.getElementById("singleUnitOldPrice");
    const singleUnitCostPrice = document.getElementById("singleUnitCostPrice");
    const singleUnitAvailable = document.getElementById("singleUnitAvailable");

    // Box
    const stripsPerBox = document.getElementById("stripsPerBox");
    const boxPrice = document.getElementById("boxPrice");
    const boxOldPrice = document.getElementById("boxOldPrice");
    const boxCostPrice = document.getElementById("boxCostPrice");
    const boxAvailable = document.getElementById("boxAvailable");

    // Strip
    const stripPrice = document.getElementById("stripPrice");
    const stripOldPrice = document.getElementById("stripOldPrice");
    const stripCostPrice = document.getElementById("stripCostPrice");
    const stripAvailable = document.getElementById("stripAvailable");

    const params = new URLSearchParams(window.location.search);
    const productId = params.get("id");

    let categories = [];
    let existingProduct = null;
    let existingUnits = [];
    let existingUnitCosts = {};

    // Selected category IDs
    const selectedParentIds = new Set();
    const selectedChildIds = new Set();

    // =====================================
    // 2. HELPERS
    // =====================================

    function showMessage(text, type = "error") {
        message.textContent = text;
        message.className = `form-message ${type}`;
        message.style.display = "block";
    }

    function hideMessage() {
        message.textContent = "";
        message.style.display = "none";
    }

    function getNumber(input, label) {
        const value = Number(input.value);

        if (
            input.value.trim() === "" ||
            !Number.isFinite(value) ||
            value < 0
        ) {
            throw new Error(`أدخل ${label} بشكل صحيح.`);
        }

        return value;
    }

    function getOptionalOldPrice(input, currentPrice, label) {
        if (input.value.trim() === "") {
            return null;
        }

        const oldPrice = Number(input.value);

        if (
            !Number.isFinite(oldPrice) ||
            oldPrice <= currentPrice
        ) {
            throw new Error(
                `السعر القديم لـ ${label} يجب أن يكون أكبر من السعر الحالي.`
            );
        }

        return oldPrice;
    }

    function getUnitId(unitName) {
        const oldUnit = existingUnits.find(unit =>
            unit.unit_name === unitName
        );

        return oldUnit?.id || crypto.randomUUID();
    }

    function getOptionalCostPrice(input, unitId) {
        if (!input || input.value.trim() === "") {
            return existingUnitCosts[unitId] ?? null;
        }

        const costPrice = Number(input.value);

        if (!Number.isFinite(costPrice) || costPrice < 0) {
            throw new Error("أدخل تكلفة الشراء بشكل صحيح أو اترك الحقل فارغًا.");
        }

        return costPrice;
    }

    // =====================================
    // 3. ADMIN AUTHENTICATION
    // =====================================

    async function checkAdmin() {

        const { data, error } = await client.auth.getSession();

        if (error || !data.session) {
            window.location.href = "login.html";
            return false;
        }

        const user = data.session.user;

        const { data: role, error: roleError } = await client
            .from("user_roles")
            .select("role")
            .eq("user_id", user.id)
            .maybeSingle();

        if (roleError || !role || role.role !== "admin") {
            await client.auth.signOut();
            window.location.href = "login.html";
            return false;
        }

        return true;
    }

    // =====================================
    // 4. SALE TYPE DISPLAY
    // =====================================

    function updateSaleTypeDisplay() {

        const isSingle = saleTypeInput.value === "single";

        singlePanel.hidden = !isSingle;
        boxStripPanel.hidden = isSingle;
    }

    saleTypeInput.addEventListener(
        "change",
        updateSaleTypeDisplay
    );

    // =====================================
    // 5. CATEGORY SELECTION
    // =====================================

    function getParentCategories() {
        return categories.filter(category =>
            category.parent_id === null
        );
    }

    function getChildCategories(parentId) {
        return categories.filter(category =>
            category.parent_id === parentId
        );
    }

    function createCategoryCheckbox(category, type) {

        const wrapper = document.createElement("div");
        wrapper.className = "category-option";

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.value = category.id;

        checkbox.id = `${type}-category-${category.id}`;

        checkbox.checked = type === "parent"
            ? selectedParentIds.has(category.id)
            : selectedChildIds.has(category.id);

        const label = document.createElement("label");

        label.htmlFor = checkbox.id;
        label.textContent = category.name;

        checkbox.addEventListener("change", () => {

            if (type === "parent") {

                if (checkbox.checked) {
                    selectedParentIds.add(category.id);
                } else {
                    selectedParentIds.delete(category.id);

                    // Remove selected children belonging to this parent
                    getChildCategories(category.id).forEach(child => {
                        selectedChildIds.delete(child.id);
                    });
                }

                renderParentCategories();
                renderChildCategories();

            } else {

                if (checkbox.checked) {

                    selectedChildIds.add(category.id);

                    // A child category automatically includes its parent
                    selectedParentIds.add(category.parent_id);

                } else {
                    selectedChildIds.delete(category.id);
                }

                renderParentCategories();
                renderChildCategories();
            }

            updateCategoryCounts();
        });

        wrapper.appendChild(checkbox);
        wrapper.appendChild(label);

        return wrapper;
    }

    function renderParentCategories() {

        parentCategoriesList.replaceChildren();

        const parents = getParentCategories();

        if (!parents.length) {
            parentCategoriesList.innerHTML =
                '<div class="category-empty">لا توجد أقسام رئيسية متاحة.</div>';
            updateCategoryCounts();
            return;
        }

        parents.forEach(category => {
            parentCategoriesList.appendChild(
                createCategoryCheckbox(category, "parent")
            );
        });

        updateCategoryCounts();
    }

    function renderChildCategories() {

        childCategoriesList.replaceChildren();

        const selectedParents = getParentCategories().filter(category =>
            selectedParentIds.has(category.id)
        );

        if (!selectedParents.length) {

            childCategoriesList.innerHTML =
                '<div class="category-empty">اختر قسمًا رئيسيًا أولًا.</div>';

            updateCategoryCounts();
            return;
        }

        let totalChildren = 0;

        selectedParents.forEach(parent => {

            const children = getChildCategories(parent.id);

            if (!children.length) return;

            totalChildren += children.length;

            const title = document.createElement("div");

            title.className = "category-group-title";
            title.textContent = parent.name;

            childCategoriesList.appendChild(title);

            children.forEach(child => {
                childCategoriesList.appendChild(
                    createCategoryCheckbox(child, "child")
                );
            });
        });

        if (!totalChildren) {

            childCategoriesList.innerHTML =
                '<div class="category-empty">لا توجد أقسام فرعية للأقسام المختارة.</div>';
        }

        updateCategoryCounts();
    }

    function updateCategoryCounts() {

        if (parentCategoriesCount) {
            parentCategoriesCount.textContent =
                `تم اختيار ${selectedParentIds.size} قسم رئيسي`;
        }

        if (childCategoriesCount) {
            childCategoriesCount.textContent =
                `تم اختيار ${selectedChildIds.size} قسم فرعي`;
        }
    }

    function getSelectedCategoryIds() {

        const ids = new Set();

        // Add selected main categories
        selectedParentIds.forEach(id => ids.add(id));

        // Add selected child categories and their parents
        selectedChildIds.forEach(childId => {

            const child = categories.find(category =>
                category.id === childId
            );

            if (!child) return;

            ids.add(child.id);

            if (child.parent_id) {
                ids.add(child.parent_id);
            }
        });

        return [...ids];
    }

    async function loadCategories() {

        const { data, error } = await client
            .from("categories")
            .select("id, name, parent_id, sort_order, is_active")
            .eq("is_active", true)
            .order("sort_order", { ascending: true });

        if (error) throw error;

        categories = data || [];

        renderParentCategories();
        renderChildCategories();
        updateCategoryCounts();
    }

    // =====================================
    // 6. ADD CATEGORY BUTTONS
    // =====================================

    function createCategoryButton(text) {

        const button = document.createElement("button");

        button.type = "button";
        button.textContent = text;

        button.style.cssText = `
            margin-top: 8px;
            padding: 9px 14px;
            background: #168568;
            color: white;
            border: none;
            border-radius: 7px;
            cursor: pointer;
            font-family: inherit;
            font-size: 13px;
        `;

        return button;
    }

    const addParentCategoryBtn = createCategoryButton(
        "+ إضافة تصنيف رئيسي"
    );

    const addChildCategoryBtn = createCategoryButton(
        "+ إضافة تصنيف فرعي"
    );

    parentCategoriesList.insertAdjacentElement(
        "afterend",
        addParentCategoryBtn
    );

    childCategoriesList.insertAdjacentElement(
        "afterend",
        addChildCategoryBtn
    );

    // =====================================
    // 7. CREATE CATEGORY IN SUPABASE
    // =====================================

    async function createNewCategory(parentId = null) {

        const categoryName = prompt(
            parentId
                ? "اكتب اسم التصنيف الفرعي الجديد:"
                : "اكتب اسم التصنيف الرئيسي الجديد:"
        );

        if (categoryName === null) return;

        const name = categoryName.trim();

        if (!name) {
            showMessage("اكتب اسم التصنيف أولاً.");
            return;
        }

        if (name.length > 100) {
            showMessage("اسم التصنيف طويل جدًا.");
            return;
        }

        const duplicate = categories.some(category =>
            category.parent_id === parentId &&
            category.name.trim().toLowerCase() === name.toLowerCase()
        );

        if (duplicate) {
            showMessage("هذا التصنيف موجود بالفعل.");
            return;
        }

        const siblings = categories.filter(category =>
            category.parent_id === parentId
        );

        const nextSortOrder = siblings.length
            ? Math.max(...siblings.map(category =>
                Number(category.sort_order) || 0
            )) + 1
            : 0;

        addParentCategoryBtn.disabled = true;
        addChildCategoryBtn.disabled = true;

        try {

            const slugBase = name
                .trim()
                .toLowerCase()
                .normalize("NFKC")
                .replace(/[^\p{L}\p{N}]+/gu, "-")
                .replace(/^-+|-+$/g, "");

            const slug = `${slugBase || "category"}-${crypto.randomUUID().slice(0, 8)}`;

            const { data, error } = await client
                .from("categories")
                .insert([{
                    name: name,
                    slug: slug,
                    parent_id: parentId,
                    sort_order: nextSortOrder,
                    is_active: true
                }])
                .select("id, name, parent_id, sort_order, is_active")
                .single();

            if (error) throw error;

            await loadCategories();

            if (parentId) {

                selectedParentIds.add(parentId);
                selectedChildIds.add(data.id);

            } else {

                selectedParentIds.add(data.id);
            }

            renderParentCategories();
            renderChildCategories();

            showMessage(
                "تمت إضافة التصنيف بنجاح.",
                "success"
            );

        } catch (error) {

            console.error("Create category error:", error);

            showMessage(
                error.message || "تعذر إضافة التصنيف."
            );

        } finally {

            addParentCategoryBtn.disabled = false;
            addChildCategoryBtn.disabled = false;
        }
    }

    addParentCategoryBtn.addEventListener("click", () => {
        createNewCategory(null);
    });

    addChildCategoryBtn.addEventListener("click", () => {

        const selectedParents = getParentCategories().filter(category =>
            selectedParentIds.has(category.id)
        );

        if (!selectedParents.length) {
            showMessage("اختر قسمًا رئيسيًا أولاً.");
            return;
        }

        let parentId;

        if (selectedParents.length === 1) {

            parentId = selectedParents[0].id;

        } else {

            const names = selectedParents.map((category, index) =>
                `${index + 1}- ${category.name}`
            ).join("\n");

            const answer = prompt(
                `اختر رقم القسم الرئيسي الذي تريد إضافة قسم فرعي إليه:\n${names}`
            );

            if (answer === null) return;

            const index = Number(answer) - 1;

            if (
                !Number.isInteger(index) ||
                index < 0 ||
                index >= selectedParents.length
            ) {
                showMessage("اختيار القسم الرئيسي غير صحيح.");
                return;
            }

            parentId = selectedParents[index].id;
        }

        createNewCategory(parentId);
    });

    // =====================================
    // 8. IMAGE PREVIEW
    // =====================================

    imageInput.addEventListener("change", () => {

        const file = imageInput.files[0];

        if (!file) {
            imagePreview.style.display = "none";
            imagePreview.removeAttribute("src");
            return;
        }

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {

            imageInput.value = "";
            imagePreview.style.display = "none";

            showMessage("اختر صورة بصيغة JPG أو PNG أو WEBP.");

            return;
        }

        if (file.size > 5 * 1024 * 1024) {

            imageInput.value = "";
            imagePreview.style.display = "none";

            showMessage("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.");

            return;
        }

        hideMessage();

        imagePreview.src = URL.createObjectURL(file);
        imagePreview.style.display = "block";
    });

    // =====================================
    // 9. UPLOAD IMAGE
    // =====================================

    async function uploadProductImage(file) {

        const extensions = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp"
        };

        const extension = extensions[file.type];

        if (!extension) {
            throw new Error("صيغة الصورة غير مدعومة.");
        }

        const filePath = `${crypto.randomUUID()}.${extension}`;

        const { error } = await client.storage
            .from("products")
            .upload(filePath, file, {
                upsert: false,
                contentType: file.type
            });

        if (error) throw error;

        const { data } = client.storage
            .from("products")
            .getPublicUrl(filePath);

        return data.publicUrl;
    }

    // =====================================
    // 10. LOAD EXISTING PRODUCT UNITS
    // =====================================

    async function loadProductUnits() {

        const { data, error } = await client
            .from("product_units")
            .select(`
                id,
                product_id,
                unit_name,
                price,
                old_price,
                is_available,
                sort_order,
                created_at
            `)
            .eq("product_id", productId)
            .order("sort_order", { ascending: true });

        if (error) throw error;

        existingUnits = data || [];
        existingUnitCosts = {};

        const { data: costsData, error: costsError } = await client.rpc(
            "get_product_unit_costs",
            { p_product_id: productId }
        );

        if (costsError) throw costsError;

        (costsData || []).forEach(item => {
            existingUnitCosts[item.unit_id] =
                item.cost_price === null || item.cost_price === undefined
                    ? null
                    : Number(item.cost_price);
        });
    }

    // =====================================
    // 11. FILL UNIT FORM
    // =====================================

    function fillUnitForm() {

        const boxUnit = existingUnits.find(unit =>
            /^علبة\s*\(\d+\s+شرائط\)$/.test(unit.unit_name)
        );

        const stripUnit = existingUnits.find(unit =>
            unit.unit_name === "شريط فرط"
        );

        if (boxUnit && stripUnit) {

            saleTypeInput.value = "box_strip";

            const countMatch = boxUnit.unit_name.match(
                /\((\d+)\s+شرائط\)/
            );

            stripsPerBox.value = countMatch
                ? countMatch[1]
                : 1;

            boxPrice.value = boxUnit.price;
            boxOldPrice.value = boxUnit.old_price ?? "";
            boxCostPrice.value = existingUnitCosts[boxUnit.id] ?? "";
            boxAvailable.checked = boxUnit.is_available;

            stripPrice.value = stripUnit.price;
            stripOldPrice.value = stripUnit.old_price ?? "";
            stripCostPrice.value = existingUnitCosts[stripUnit.id] ?? "";
            stripAvailable.checked = stripUnit.is_available;

        } else {

            saleTypeInput.value = "single";

            const unit = existingUnits[0];

            if (unit) {

                singleUnitName.value = unit.unit_name;
                singleUnitPrice.value = unit.price;
                singleUnitOldPrice.value = unit.old_price ?? "";
                singleUnitCostPrice.value = existingUnitCosts[unit.id] ?? "";
                singleUnitAvailable.checked = unit.is_available;

            } else if (existingProduct) {

                singleUnitName.value = "قطعة";
                singleUnitPrice.value = existingProduct.price ?? "";
                singleUnitOldPrice.value = existingProduct.old_price ?? "";
                singleUnitAvailable.checked =
                    existingProduct.is_available !== false;
            }
        }

        updateSaleTypeDisplay();
    }

    // =====================================
    // 12. LOAD PRODUCT CATEGORIES
    // =====================================

    async function loadProductCategories() {

        const { data, error } = await client
            .from("product_categories")
            .select("category_id")
            .eq("product_id", productId);

        if (error) throw error;

        const linkedIds = (data || []).map(item =>
            item.category_id
        );

        // Backward compatibility:
        // If the product has no junction-table links,
        // use the old products.category_id field.

        if (!linkedIds.length && existingProduct.category_id) {
            linkedIds.push(existingProduct.category_id);
        }

        linkedIds.forEach(categoryId => {

            const category = categories.find(item =>
                item.id === categoryId
            );

            if (!category) return;

            if (category.parent_id) {

                selectedChildIds.add(category.id);
                selectedParentIds.add(category.parent_id);

            } else {

                selectedParentIds.add(category.id);
            }
        });

        renderParentCategories();
        renderChildCategories();
        updateCategoryCounts();
    }

    // =====================================
    // 13. LOAD PRODUCT FOR EDITING
    // =====================================

    async function loadProductForEdit() {

        const { data, error } = await client
            .from("products")
            .select("*")
            .eq("id", productId)
            .single();

        if (error) throw error;

        existingProduct = data;

        nameInput.value = data.name || "";
        descriptionInput.value = data.description || "";

        priceInput.value = data.price ?? "";
        oldPriceInput.value = data.old_price ?? "";

        stockInput.value = data.stock_quantity ?? 0;
        activeInput.checked = data.is_active;

        featuredInput.checked = data.is_featured === true;

        availabilityInput.value =
            data.is_available === false ? "false" : "true";

        if (data.image_url) {
            imagePreview.src = data.image_url;
            imagePreview.style.display = "block";
        }

        await loadProductCategories();

        await loadProductUnits();

        fillUnitForm();

        pageTitle.textContent = "تعديل المنتج";
        submitButton.textContent = "حفظ التعديلات";
    }

    // =====================================
    // 14. PREPARE UNITS
    // =====================================

    function prepareUnits() {

        const units = [];

        if (saleTypeInput.value === "single") {

            const name = singleUnitName.value.trim();

            if (!name) {
                throw new Error("أدخل اسم وحدة البيع.");
            }

            const price = getNumber(
                singleUnitPrice,
                "سعر وحدة البيع"
            );

            const oldPrice = getOptionalOldPrice(
                singleUnitOldPrice,
                price,
                "وحدة البيع"
            );

            const unitId = getUnitId(name);

            units.push({
                id: unitId,
                unit_name: name,
                price: price,
                old_price: oldPrice,
                cost_price: getOptionalCostPrice(
                    singleUnitCostPrice,
                    unitId
                ),
                is_available: singleUnitAvailable.checked,
                sort_order: 0
            });

        } else {

            const count = Number(stripsPerBox.value);

            if (
                !Number.isInteger(count) ||
                count < 1 ||
                count > 100
            ) {
                throw new Error("أدخل عدد شرائط صحيحًا داخل العلبة.");
            }

            const currentBoxPrice = getNumber(
                boxPrice,
                "سعر العلبة"
            );

            const currentBoxOldPrice = getOptionalOldPrice(
                boxOldPrice,
                currentBoxPrice,
                "العلبة"
            );

            const boxName = `علبة (${count} شرائط)`;

            const boxUnitId = getUnitId(boxName);

            units.push({
                id: boxUnitId,
                unit_name: boxName,
                price: currentBoxPrice,
                old_price: currentBoxOldPrice,
                cost_price: getOptionalCostPrice(
                    boxCostPrice,
                    boxUnitId
                ),
                is_available: boxAvailable.checked,
                sort_order: 0
            });

            const currentStripPrice = getNumber(
                stripPrice,
                "سعر الشريط الفرط"
            );

            const currentStripOldPrice = getOptionalOldPrice(
                stripOldPrice,
                currentStripPrice,
                "الشريط الفرط"
            );

            const stripUnitId = getUnitId("شريط فرط");

            units.push({
                id: stripUnitId,
                unit_name: "شريط فرط",
                price: currentStripPrice,
                old_price: currentStripOldPrice,
                cost_price: getOptionalCostPrice(
                    stripCostPrice,
                    stripUnitId
                ),
                is_available: stripAvailable.checked,
                sort_order: 1
            });
        }

        if (!units.some(unit => unit.is_available)) {
            throw new Error("يجب إتاحة وحدة بيع واحدة على الأقل.");
        }

        return units;
    }

    // =====================================
    // 15. SAVE UNITS
    // =====================================

    async function saveProductUnits(savedProductId, units) {

        const unitsToSave = units.map(unit => {
            const { cost_price, ...unitData } = unit;

            return {
                ...unitData,
                product_id: savedProductId
            };
        });

        const { error } = await client
            .from("product_units")
            .upsert(unitsToSave, {
                onConflict: "id"
            });

        if (error) throw error;

        for (const unit of units) {

            if (unit.cost_price === null || unit.cost_price === undefined) {
                continue;
            }

            const { error: costError } = await client.rpc(
                "update_product_unit_cost",
                {
                    p_unit_id: unit.id,
                    p_cost_price: unit.cost_price
                }
            );

            if (costError) throw costError;
        }

        const newIds = units.map(unit => unit.id);

        const oldUnitsToDelete = existingUnits.filter(unit =>
            !newIds.includes(unit.id)
        );

        for (const unit of oldUnitsToDelete) {

            const { error: deleteError } = await client
                .from("product_units")
                .delete()
                .eq("id", unit.id)
                .eq("product_id", savedProductId);

            if (deleteError) throw deleteError;
        }
    }

    // =====================================
    // 16. SAVE PRODUCT CATEGORIES
    // =====================================

    async function saveProductCategories(savedProductId, categoryIds) {

        if (!categoryIds.length) {
            throw new Error("اختر قسمًا رئيسيًا واحدًا على الأقل.");
        }

        const rows = categoryIds.map(categoryId => ({
            product_id: savedProductId,
            category_id: categoryId
        }));

        // Insert or preserve all selected category links first.
        const { error: upsertError } = await client
            .from("product_categories")
            .upsert(rows, {
                onConflict: "product_id,category_id",
                ignoreDuplicates: true
            });

        if (upsertError) throw upsertError;

        // Remove links that are no longer selected.
        const { data: currentLinks, error: readError } = await client
            .from("product_categories")
            .select("category_id")
            .eq("product_id", savedProductId);

        if (readError) throw readError;

        const selectedSet = new Set(categoryIds);

        const oldLinks = (currentLinks || []).filter(item =>
            !selectedSet.has(item.category_id)
        );

        for (const link of oldLinks) {

            const { error: deleteError } = await client
                .from("product_categories")
                .delete()
                .eq("product_id", savedProductId)
                .eq("category_id", link.category_id);

            if (deleteError) throw deleteError;
        }
    }

    // =====================================
    // 17. SAVE PRODUCT
    // =====================================

    form.addEventListener("submit", async event => {

        event.preventDefault();
        hideMessage();

        const name = nameInput.value.trim();
        const description = descriptionInput.value.trim();

        const stock = Number(stockInput.value);

        const categoryIds = getSelectedCategoryIds();

        // Keep a primary category in the old products.category_id column
        // for compatibility with older pages and scripts.
        const primaryCategoryId =
            [...selectedChildIds][0] ||
            [...selectedParentIds][0] ||
            categoryIds[0];

        const imageFile = imageInput.files[0];

        const isAvailable =
            availabilityInput.value === "true";

        if (!name || !categoryIds.length) {
            showMessage(
                "اكتب اسم المنتج واختر قسمًا رئيسيًا واحدًا على الأقل."
            );
            return;
        }

        if (
            !Number.isInteger(stock) ||
            stock < 0
        ) {
            showMessage("أدخل كمية مخزون صحيحة.");
            return;
        }

        if (imageFile) {

            const allowedTypes = [
                "image/jpeg",
                "image/png",
                "image/webp"
            ];

            if (!allowedTypes.includes(imageFile.type)) {
                showMessage("اختر صورة بصيغة JPG أو PNG أو WEBP.");
                return;
            }

            if (imageFile.size > 5 * 1024 * 1024) {
                showMessage("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.");
                return;
            }
        }

        let units;

        try {
            units = prepareUnits();
        } catch (error) {
            showMessage(error.message);
            return;
        }

        const primaryUnit = units[0];

        const productPrice = primaryUnit.price;
        const productOldPrice = primaryUnit.old_price;

        priceInput.value = productPrice;
        oldPriceInput.value = productOldPrice ?? "";

        submitButton.disabled = true;
        submitButton.textContent = "جاري الحفظ...";

        try {

            let imageUrl = existingProduct?.image_url || null;

            if (imageFile) {
                imageUrl = await uploadProductImage(imageFile);
            }

            const productData = {
                name: name,
                description: description,
                price: productPrice,
                old_price: productOldPrice,
                category_id: primaryCategoryId,
                stock_quantity: stock,
                image_url: imageUrl,
                is_active: activeInput.checked,
                is_available: isAvailable,
                is_featured: featuredInput.checked,
                updated_at: new Date().toISOString()
            };

            let savedProductId = productId;

            if (productId) {

                const { error } = await client
                    .from("products")
                    .update(productData)
                    .eq("id", productId);

                if (error) throw error;

            } else {

                const { data, error } = await client
                    .from("products")
                    .insert([productData])
                    .select("id")
                    .single();

                if (error) throw error;

                savedProductId = data.id;
            }

            // Save multiple categories
            await saveProductCategories(
                savedProductId,
                categoryIds
            );

            // Save sale units
            await saveProductUnits(
                savedProductId,
                units
            );

            showMessage(
                productId
                    ? "تم تحديث المنتج وتصنيفاته ووحدات البيع بنجاح."
                    : "تمت إضافة المنتج وتصنيفاته ووحدات البيع بنجاح.",
                "success"
            );

            submitButton.textContent = "تم الحفظ";

            setTimeout(() => {
                window.location.href = "products.html";
            }, 1500);

        } catch (error) {

            console.error("Product save error:", error);

            showMessage(
                error.message ||
                "حدث خطأ أثناء حفظ المنتج أو تصنيفاته أو وحدات البيع."
            );

            submitButton.disabled = false;

            submitButton.textContent = productId
                ? "حفظ التعديلات"
                : "إضافة المنتج";
        }
    });

    // =====================================
    // 18. INITIALIZE PAGE
    // =====================================

    try {

        updateSaleTypeDisplay();

        const isAdmin = await checkAdmin();

        if (!isAdmin) return;

        await loadCategories();

        if (productId) {
            await loadProductForEdit();
        }

    } catch (error) {

        console.error("Page initialization error:", error);

        showMessage(
            error.message ||
            "تعذر تحميل بيانات الصفحة. راجع إعدادات Supabase."
        );
    }

});
