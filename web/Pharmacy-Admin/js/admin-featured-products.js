
document.addEventListener("DOMContentLoaded", async () => {

    // =====================================
    // 1. ELEMENTS & SUPABASE
    // =====================================

    const client = window.supabaseClient;

    const tableBody = document.getElementById("featuredProductsBody");
    const searchInput = document.getElementById("featuredSearch");
    const productsCount = document.getElementById("productsCount");
    const featuredCount = document.getElementById("featuredCount");
    const notice = document.getElementById("notice");

    let allProducts = [];

    if (!client) {
        showMessage("تعذر الاتصال بقاعدة البيانات.", "error-state");
        return;
    }

    // =====================================
    // 2. ADMIN AUTHENTICATION
    // =====================================

    async function checkAdmin() {

        const { data: sessionData, error: sessionError } =
            await client.auth.getSession();

        if (sessionError || !sessionData.session) {
            window.location.replace("login.html");
            return false;
        }

        const user = sessionData.session.user;

        const { data: role, error: roleError } = await client
            .from("user_roles")
            .select("role")
            .eq("user_id", user.id)
            .maybeSingle();

        if (roleError || !role || role.role !== "admin") {

            await client.auth.signOut();

            window.location.replace("login.html");

            return false;
        }

        return true;
    }

    // =====================================
    // 3. NOTIFICATIONS
    // =====================================

    function showNotice(message, type = "success") {

        notice.textContent = message;
        notice.className = `notice ${type}`;

        if (type === "success") {
            setTimeout(() => {
                notice.className = "notice";
                notice.textContent = "";
            }, 3500);
        }
    }

    // =====================================
    // 4. TABLE MESSAGES
    // =====================================

    function showMessage(message, className = "empty-state") {

        tableBody.replaceChildren();

        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 4;

        const wrapper = document.createElement("div");
        wrapper.className = className;
        wrapper.textContent = message;

        cell.appendChild(wrapper);
        row.appendChild(cell);
        tableBody.appendChild(row);
    }

    // =====================================
    // 5. UPDATE COUNTS
    // =====================================

    function updateCounts(products) {

        const count = products.filter(
            product => product.is_featured === true
        ).length;

        featuredCount.textContent = `المميزة: ${count}`;

        productsCount.textContent =
            `عدد المنتجات النشطة: ${products.length}`;
    }

    // =====================================
    // 6. RENDER PRODUCTS
    // =====================================

    function renderProducts(products) {

        tableBody.replaceChildren();

        updateCounts(allProducts);

        if (products.length === 0) {

            showMessage("لا توجد منتجات تطابق البحث.");

            return;
        }

        products.forEach(product => {

            const row = document.createElement("tr");

            // Product information
            const productCell = document.createElement("td");

            const productInfo = document.createElement("div");
            productInfo.className = "product-info";

            const image = document.createElement("img");

            image.alt = product.name || "صورة المنتج";
            image.src = product.image_url || "";

            image.onerror = () => {
                image.style.display = "none";
            };

            const name = document.createElement("span");

            name.className = "product-name";
            name.textContent = product.name || "بدون اسم";

            productInfo.append(image, name);
            productCell.appendChild(productInfo);

            // Price
            const priceCell = document.createElement("td");

            priceCell.textContent =
                `${Number(product.price || 0).toFixed(2)} جنيه`;

            // Featured status
            const statusCell = document.createElement("td");

            const status = document.createElement("span");

            status.className = product.is_featured
                ? "status featured"
                : "status normal";

            if (product.is_featured) {

                status.innerHTML =
                    '<i class="fa-solid fa-star"></i> مميز';

            } else {

                status.textContent = "منتج عادي";

            }

            statusCell.appendChild(status);

            // Toggle button
            const actionCell = document.createElement("td");

            const button = document.createElement("button");

            button.type = "button";

            button.className = product.is_featured
                ? "toggle-btn disable-btn"
                : "toggle-btn enable-btn";

            button.innerHTML = product.is_featured
                ? '<i class="fa-solid fa-star-half-stroke"></i> إلغاء التمييز'
                : '<i class="fa-solid fa-star"></i> إضافة للمميزة';

            button.addEventListener("click", () => {
                toggleFeatured(product, button);
            });

            actionCell.appendChild(button);

            row.append(
                productCell,
                priceCell,
                statusCell,
                actionCell
            );

            tableBody.appendChild(row);

        });
    }

    // =====================================
    // 7. LOAD ACTIVE PRODUCTS
    // =====================================

    async function loadProducts() {

        showMessage("جاري تحميل المنتجات...", "loading-state");

        productsCount.textContent = "جاري التحميل...";

        const { data, error } = await client
            .from("products")
            .select(`
                id,
                name,
                price,
                image_url,
                is_featured,
                is_active
            `)
            .eq("is_active", true)
            .order("created_at", { ascending: false });

        if (error) {

            console.error("Featured products loading error:", error);

            productsCount.textContent = "تعذر تحميل المنتجات";

            showMessage(
                "حدث خطأ أثناء تحميل المنتجات. تأكد من صلاحيات قاعدة البيانات.",
                "error-state"
            );

            return;
        }

        allProducts = data || [];

        renderProducts(allProducts);
    }

    // =====================================
    // 8. TOGGLE FEATURED STATUS
    // =====================================

    async function toggleFeatured(product, button) {

        const newStatus = !product.is_featured;

        const actionText = newStatus
            ? "إضافة المنتج إلى المنتجات المميزة؟"
            : "إلغاء تمييز هذا المنتج؟";

        const confirmed = confirm(actionText);

        if (!confirmed) return;

        button.disabled = true;

        const oldText = button.textContent;

        button.textContent = "جاري الحفظ...";

        const { data, error } = await client
            .from("products")
            .update({
                is_featured: newStatus
            })
            .eq("id", product.id)
            .select("id, is_featured")
            .maybeSingle();

        if (error) {

            console.error("Featured status update error:", error);

            button.disabled = false;
            button.textContent = oldText;

            showNotice(
                "تعذر تحديث حالة المنتج. تحقق من صلاحيات RLS.",
                "error"
            );

            return;
        }

        if (!data) {

            button.disabled = false;
            button.textContent = oldText;

            showNotice(
                "لم يتم تحديث المنتج. قد لا تملك صلاحية التعديل عليه.",
                "error"
            );

            return;
        }

        // Update local product state
        product.is_featured = data.is_featured;

        showNotice(
            data.is_featured
                ? "تمت إضافة المنتج إلى المنتجات المميزة بنجاح."
                : "تم إلغاء تمييز المنتج بنجاح."
        );

        // Re-render current search results
        const searchValue = searchInput.value.trim().toLowerCase();

        const filteredProducts = allProducts.filter(item =>
            (item.name || "").toLowerCase().includes(searchValue)
        );

        renderProducts(filteredProducts);
    }

    // =====================================
    // 9. SEARCH
    // =====================================

    searchInput.addEventListener("input", () => {

        const searchValue = searchInput.value
            .trim()
            .toLowerCase();

        const filteredProducts = allProducts.filter(product =>
            (product.name || "")
                .toLowerCase()
                .includes(searchValue)
        );

        renderProducts(filteredProducts);
    });

    // =====================================
    // 10. START PAGE
    // =====================================

    const isAdmin = await checkAdmin();

    if (!isAdmin) return;

    await loadProducts();

});
