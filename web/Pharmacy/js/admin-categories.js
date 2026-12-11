
document.addEventListener("DOMContentLoaded", async () => {

    // =====================================
    // 1. ELEMENTS
    // =====================================

    const client = window.supabaseClient;

    const categoriesList = document.getElementById("categoriesList");
    const totalCategories = document.getElementById("totalCategories");
    const parentCategories = document.getElementById("parentCategories");
    const childCategories = document.getElementById("childCategories");

    const searchInput = document.getElementById("categorySearch");
    const filterSelect = document.getElementById("categoryFilter");

    const pageMessage = document.getElementById("pageMessage");

    const addCategoryBtn = document.getElementById("addCategoryBtn");

    const modal = document.getElementById("categoryModal");
    const modalTitle = document.getElementById("modalTitle");

    const categoryForm = document.getElementById("categoryForm");
    const categoryIdInput = document.getElementById("categoryId");
    const categoryNameInput = document.getElementById("categoryName");
    const categoryParentInput = document.getElementById("categoryParent");
    const categorySortInput = document.getElementById("categorySort");

    const saveCategoryBtn = document.getElementById("saveCategoryBtn");
    const closeCategoryModalBtn = document.getElementById("closeCategoryModal");

    let categories = [];
    let products = [];

    if (!client) {
        categoriesList.textContent = "تعذر الاتصال بقاعدة البيانات.";
        return;
    }

    // =====================================
    // 2. MESSAGES
    // =====================================

    function showMessage(message, type = "error") {

        pageMessage.textContent = message;
        pageMessage.className = `message ${type}`;

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    }

    function hideMessage() {
        pageMessage.textContent = "";
        pageMessage.className = "message";
    }

    function showError(error, title = "Categories error") {

        console.error(title, error);

        console.table({
            message: error?.message,
            code: error?.code,
            details: error?.details,
            hint: error?.hint
        });

        showMessage(
            error?.message ||
            error?.details ||
            "حدث خطأ غير متوقع."
        );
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
    // 4. HELPERS
    // =====================================

    function createElement(tag, className, text = "") {

        const element = document.createElement(tag);

        if (className) {
            element.className = className;
        }

        if (text !== "") {
            element.textContent = text;
        }

        return element;
    }

    function createButton(text, callback, className = "action-btn") {

        const button = createElement("button", className, text);

        button.type = "button";

        button.addEventListener("click", callback);

        return button;
    }

    function makeSlug(name) {

        const base = name
            .trim()
            .toLowerCase()
            .normalize("NFKC")
            .replace(/[^\p{L}\p{N}]+/gu, "-")
            .replace(/^-+|-+$/g, "");

        return `${base || "category"}-${crypto.randomUUID().slice(0, 8)}`;
    }

    function getChildren(categoryId) {

        return categories.filter(category =>
            category.parent_id === categoryId
        );
    }

    function getProductsCount(categoryId) {

        return products.filter(product =>
            product.category_id === categoryId
        ).length;
    }

    function getStatusLabel(isActive) {
        return isActive ? "نشط" : "معطل";
    }

    // =====================================
    // 5. LOAD DATA
    // =====================================

    async function loadCategories() {

        const { data, error } = await client
            .from("categories")
            .select("id, name, slug, parent_id, sort_order, is_active")
            .order("sort_order", { ascending: true });

        if (error) throw error;

        categories = data || [];
    }

    async function loadProducts() {

        const { data, error } = await client
            .from("products")
            .select("id, category_id");

        if (error) throw error;

        products = data || [];
    }

    // =====================================
    // 6. STATISTICS
    // =====================================

    function updateStatistics() {

        const parents = categories.filter(category =>
            category.parent_id === null
        );

        const children = categories.filter(category =>
            category.parent_id !== null
        );

        totalCategories.textContent = categories.length;
        parentCategories.textContent = parents.length;
        childCategories.textContent = children.length;
    }

    // =====================================
    // 7. PARENT SELECT
    // =====================================

    function fillParentSelect(selectedId = "") {

        categoryParentInput.replaceChildren();

        const mainOption = createElement(
            "option",
            "",
            "تصنيف رئيسي"
        );

        mainOption.value = "";

        categoryParentInput.appendChild(mainOption);

        categories
            .filter(category => category.parent_id === null)
            .forEach(category => {

                const option = createElement(
                    "option",
                    "",
                    category.name
                );

                option.value = category.id;

                categoryParentInput.appendChild(option);
            });

        categoryParentInput.value = selectedId || "";
    }

    // =====================================
    // 8. MODAL
    // =====================================

    function openModal(category = null, parentId = null) {

        hideMessage();

        categoryForm.reset();

        categoryIdInput.value = "";

        categoryParentInput.disabled = false;

        fillParentSelect(parentId);

        if (category) {

            modalTitle.textContent = "تعديل التصنيف";

            categoryIdInput.value = category.id;
            categoryNameInput.value = category.name;
            categorySortInput.value = category.sort_order ?? 0;

            // Keep existing hierarchy unchanged while editing.
            categoryParentInput.value = category.parent_id || "";
            categoryParentInput.disabled = true;

        } else {

            modalTitle.textContent = "إضافة تصنيف جديد";

            categorySortInput.value = 0;
        }

        modal.classList.add("show");
    }

    function closeModal() {
        modal.classList.remove("show");
    }

    addCategoryBtn.addEventListener("click", () => {
        openModal();
    });

    closeCategoryModalBtn.addEventListener("click", closeModal);

    modal.addEventListener("click", event => {

        if (event.target === modal) {
            closeModal();
        }
    });

    // =====================================
    // 9. ADD / EDIT CATEGORY
    // =====================================

    categoryForm.addEventListener("submit", async event => {

        event.preventDefault();

        hideMessage();

        const id = categoryIdInput.value;
        const name = categoryNameInput.value.trim();

        const parentId = categoryParentInput.value || null;

        const sortOrder = Number(categorySortInput.value);

        if (!name) {
            showMessage("اكتب اسم التصنيف.");
            return;
        }

        if (
            !Number.isInteger(sortOrder) ||
            sortOrder < 0
        ) {
            showMessage("ترتيب العرض غير صحيح.");
            return;
        }

        const duplicate = categories.some(category =>
            category.id !== id &&
            category.parent_id === parentId &&
            category.name.trim().toLowerCase() === name.toLowerCase()
        );

        if (duplicate) {
            showMessage("يوجد تصنيف بنفس الاسم داخل هذا القسم.");
            return;
        }

        saveCategoryBtn.disabled = true;
        saveCategoryBtn.textContent = "جاري الحفظ...";

        try {

            if (id) {

                const { error } = await client
                    .from("categories")
                    .update({
                        name: name,
                        sort_order: sortOrder
                    })
                    .eq("id", id);

                if (error) throw error;

            } else {

                const { error } = await client
                    .from("categories")
                    .insert([{
                        name,
                        slug: makeSlug(name),
                        parent_id: parentId,
                        sort_order: sortOrder,
                        is_active: true
                    }]);

                if (error) throw error;
            }

            closeModal();

            await refreshPage();

            showMessage(
                id
                    ? "تم تعديل التصنيف بنجاح."
                    : "تمت إضافة التصنيف بنجاح.",
                "success"
            );

        } catch (error) {

            showError(error, "Save category error");

        } finally {

            saveCategoryBtn.disabled = false;
            saveCategoryBtn.textContent = "حفظ التصنيف";
        }
    });

    // =====================================
    // 10. TOGGLE ACTIVE STATUS
    // =====================================

    async function toggleCategory(category) {

        const nextStatus = !category.is_active;

        if (!nextStatus) {

            const activeChildren = getChildren(category.id)
                .filter(child => child.is_active);

            if (activeChildren.length > 0) {

                showMessage(
                    "عطّل التصنيفات الفرعية أولاً قبل تعطيل التصنيف الرئيسي."
                );

                return;
            }
        }

        const confirmed = confirm(
            nextStatus
                ? `هل تريد تفعيل التصنيف "${category.name}"؟`
                : `هل تريد تعطيل التصنيف "${category.name}"؟`
        );

        if (!confirmed) return;

        try {

            const { error } = await client
                .from("categories")
                .update({
                    is_active: nextStatus
                })
                .eq("id", category.id);

            if (error) throw error;

            await refreshPage();

            showMessage(
                nextStatus
                    ? "تم تفعيل التصنيف."
                    : "تم تعطيل التصنيف.",
                "success"
            );

        } catch (error) {

            showError(error, "Toggle category error");
        }
    }

    // =====================================
    // 11. MOVE PRODUCTS
    // =====================================

    function openMoveProductsDialog(category) {

        const count = getProductsCount(category.id);

        if (count === 0) {
            showMessage("لا توجد منتجات مرتبطة بهذا التصنيف.");
            return;
        }

        const availableTargets = categories.filter(target =>
            target.id !== category.id &&
            target.is_active === true
        );

        if (availableTargets.length === 0) {
            showMessage("لا يوجد تصنيف نشط يمكن نقل المنتجات إليه.");
            return;
        }

        const overlay = createElement("div", "modal show");
        overlay.style.zIndex = "1100";

        const content = createElement("div", "modal-content");

        const title = createElement(
            "h2",
            "",
            "نقل المنتجات"
        );

        const description = createElement(
            "p",
            "",
            `سيتم نقل ${count} منتج من "${category.name}" إلى التصنيف الذي تختاره.`
        );

        const label = createElement(
            "label",
            "",
            "التصنيف الجديد"
        );

        label.style.display = "block";
        label.style.marginBottom = "8px";

        const select = createElement("select");

        availableTargets.forEach(target => {

            const option = createElement(
                "option",
                "",
                target.parent_id
                    ? `${target.name} (فرعي)`
                    : `${target.name} (رئيسي)`
            );

            option.value = target.id;

            select.appendChild(option);
        });

        const actions = createElement("div", "modal-actions");

        const confirmBtn = createButton(
            "نقل المنتجات",
            async () => {

                const targetId = select.value;

                if (!targetId) return;

                const confirmed = confirm(
                    `هل أنت متأكد من نقل ${count} منتج؟`
                );

                if (!confirmed) return;

                confirmBtn.disabled = true;
                confirmBtn.textContent = "جاري النقل...";

                try {

                    const { error } = await client
                        .from("products")
                        .update({
                            category_id: targetId
                        })
                        .eq("category_id", category.id);

                    if (error) throw error;

                    overlay.remove();

                    await refreshPage();

                    showMessage(
                        `تم نقل ${count} منتج بنجاح.`,
                        "success"
                    );

                } catch (error) {

                    confirmBtn.disabled = false;
                    confirmBtn.textContent = "نقل المنتجات";

                    showError(error, "Move products error");
                }
            },
            "primary-btn"
        );

        const cancelBtn = createButton(
            "إلغاء",
            () => overlay.remove(),
            "secondary-btn"
        );

        actions.append(confirmBtn, cancelBtn);

        content.append(
            title,
            description,
            label,
            select,
            actions
        );

        overlay.appendChild(content);

        overlay.addEventListener("click", event => {

            if (event.target === overlay) {
                overlay.remove();
            }
        });

        document.body.appendChild(overlay);
    }

    // =====================================
    // 12. DELETE CATEGORY
    // =====================================

    async function deleteCategory(category) {

        const children = getChildren(category.id);

        if (children.length > 0) {

            showMessage(
                "لا يمكن حذف التصنيف الرئيسي قبل حذف أو معالجة التصنيفات الفرعية التابعة له."
            );

            return;
        }

        const productCount = getProductsCount(category.id);

        if (productCount > 0) {

            const shouldMove = confirm(
                `هذا التصنيف مرتبط بـ ${productCount} منتج.\n\nهل تريد نقل المنتجات إلى تصنيف آخر؟`
            );

            if (shouldMove) {
                openMoveProductsDialog(category);
            }

            return;
        }

        const confirmed = confirm(
            `هل أنت متأكد من حذف التصنيف "${category.name}"؟`
        );

        if (!confirmed) return;

        try {

            // Check again before deletion.
            const { count, error: checkError } = await client
                .from("products")
                .select("id", {
                    count: "exact",
                    head: true
                })
                .eq("category_id", category.id);

            if (checkError) throw checkError;

            if (count > 0) {
                showMessage(
                    "لا يمكن الحذف لأن هناك منتجات مرتبطة بالتصنيف."
                );
                await refreshPage();
                return;
            }

            const { error } = await client
                .from("categories")
                .delete()
                .eq("id", category.id);

            if (error) throw error;

            await refreshPage();

            showMessage(
                "تم حذف التصنيف بنجاح.",
                "success"
            );

        } catch (error) {

            showError(error, "Delete category error");
        }
    }

    // =====================================
    // 13. CATEGORY ITEM
    // =====================================

    function createCategoryItem(category, isChild = false) {

        const item = createElement(
            "div",
            isChild ? "subcategory-item" : "category-item"
        );

        const main = createElement("div", "category-main");

        const info = createElement("div", "category-info");

        const icon = createElement(
            "div",
            "category-icon",
            isChild ? "📁" : "📂"
        );

        const details = createElement("div");

        const name = createElement(
            "div",
            "category-name",
            category.name
        );

        const meta = createElement(
            "div",
            "category-meta",
            `${getProductsCount(category.id)} منتج`
        );

        const status = createElement(
            "span",
            `status ${category.is_active ? "active" : "inactive"}`,
            getStatusLabel(category.is_active)
        );

        details.append(name, meta, status);

        info.append(icon, details);

        const actions = createElement(
            "div",
            "category-actions"
        );

        actions.append(
            createButton("تعديل", () => {
                openModal(category);
            }),

            createButton(
                category.is_active ? "تعطيل" : "تفعيل",
                () => toggleCategory(category)
            ),

            createButton("نقل المنتجات", () => {
                openMoveProductsDialog(category);
            }),

            createButton(
                "حذف",
                () => deleteCategory(category)
            )
        );

        if (!isChild) {

            actions.append(
                createButton(
                    "+ قسم فرعي",
                    () => openModal(null, category.id)
                )
            );
        }

        main.append(info, actions);

        item.appendChild(main);

        return item;
    }

    // =====================================
    // 14. RENDER CATEGORIES
    // =====================================

    function renderCategories() {

        categoriesList.replaceChildren();

        const search = searchInput.value
            .trim()
            .toLowerCase();

        const filter = filterSelect.value;

        const parents = categories.filter(category =>
            category.parent_id === null
        );

        let visibleCount = 0;

        parents.forEach(parent => {

            const children = getChildren(parent.id);

            const parentMatches =
                parent.name.toLowerCase().includes(search);

            const parentStatusMatches =
                filter === "all" ||
                (filter === "active" && parent.is_active) ||
                (filter === "inactive" && !parent.is_active);

            const matchingChildren = children.filter(child => {

                const matchesSearch =
                    child.name.toLowerCase().includes(search);

                const matchesStatus =
                    filter === "all" ||
                    (filter === "active" && child.is_active) ||
                    (filter === "inactive" && !child.is_active);

                return matchesSearch && matchesStatus;
            });

            const showParent =
                (parentMatches && parentStatusMatches) ||
                matchingChildren.length > 0;

            if (!showParent) return;

            const wrapper = createCategoryItem(parent);

            const childWrapper = createElement("div", "subcategories");

            if (parentMatches && parentStatusMatches) {
                visibleCount++;
            }

            matchingChildren.forEach(child => {

                childWrapper.appendChild(
                    createCategoryItem(child, true)
                );

                visibleCount++;
            });

            if (matchingChildren.length > 0) {
                wrapper.appendChild(childWrapper);
            }

            categoriesList.appendChild(wrapper);
        });

        if (visibleCount === 0) {

            const empty = createElement(
                "div",
                "empty-state",
                categories.length === 0
                    ? "لا توجد تصنيفات حتى الآن. ابدأ بإضافة تصنيف جديد."
                    : "لا توجد تصنيفات مطابقة للبحث."
            );

            categoriesList.appendChild(empty);
        }

        updateStatistics();
    }

    // =====================================
    // 15. REFRESH
    // =====================================

    async function refreshPage() {

        categoriesList.textContent = "جاري تحميل التصنيفات...";

        await loadCategories();
        await loadProducts();

        renderCategories();
    }

    searchInput.addEventListener("input", renderCategories);
    filterSelect.addEventListener("change", renderCategories);

    // =====================================
    // 16. INITIALIZE
    // =====================================

    try {

        categoriesList.textContent = "جاري التحقق من صلاحيات الإدارة...";

        const isAdmin = await checkAdmin();

        if (!isAdmin) return;

        await refreshPage();

    } catch (error) {

        console.error("Categories initialization error:", error);

        categoriesList.textContent =
            "تعذر تحميل التصنيفات. راجع Console لمعرفة السبب.";

        showError(error, "Categories initialization error");
    }

});
