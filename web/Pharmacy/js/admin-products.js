
document.addEventListener("DOMContentLoaded", async () => {

    const client = window.supabaseClient;

    const tableBody = document.getElementById("productsTableBody");
    const searchInput = document.getElementById("productSearch");
    const productsCount = document.getElementById("productsCount");

    let allProducts = [];

    // التحقق من صلاحية المدير
    async function checkAdmin() {
        const { data: sessionData, error: sessionError } =
            await client.auth.getSession();

        if (sessionError || !sessionData.session) {
            window.location.href = "login.html";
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
            window.location.href = "login.html";
            return false;
        }

        return true;
    }

    // عرض رسالة داخل الجدول
    function showMessage(message, className = "empty-state") {
        tableBody.replaceChildren();

        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 6;

        const wrapper = document.createElement("div");
        wrapper.className = className;
        wrapper.textContent = message;

        cell.appendChild(wrapper);
        row.appendChild(cell);
        tableBody.appendChild(row);
    }

    // إنشاء خلية نصية آمنة
    function createCell(value) {
        const cell = document.createElement("td");
        cell.textContent = value ?? "—";
        return cell;
    }

    // عرض المنتجات
    function renderProducts(products) {

        tableBody.replaceChildren();

        productsCount.textContent =
            `عدد المنتجات: ${products.length}`;

        if (products.length === 0) {
            showMessage("لا توجد منتجات لعرضها.");
            return;
        }

        products.forEach(product => {

            const row = document.createElement("tr");

            // بيانات المنتج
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
            name.textContent = product.name;

            productInfo.append(image, name);
            productCell.appendChild(productInfo);

            // القسم
            const categoryName =
                product.categories?.name || "بدون قسم";

            const categoryCell = createCell(categoryName);

            // السعر
            const priceCell = createCell(
                `${Number(product.price).toFixed(2)} جنيه`
            );

            // المخزون
            const stockCell = createCell(
                product.stock_quantity ?? 0
            );

            // الحالة
            const statusCell = document.createElement("td");
            const status = document.createElement("span");

            status.className = product.is_active
                ? "status active"
                : "status inactive";

            status.textContent = product.is_active
                ? "منشور"
                : "غير منشور";

            statusCell.appendChild(status);

            // الإجراءات
            const actionsCell = document.createElement("td");
            const actions = document.createElement("div");
            actions.className = "actions";

            const editButton = document.createElement("a");
            editButton.className = "action-btn edit-btn";
            editButton.href =
                `add-product.html?id=${encodeURIComponent(product.id)}`;
            editButton.textContent = "تعديل";

            const deleteButton = document.createElement("button");
            deleteButton.className = "action-btn delete-btn";
            deleteButton.textContent = "حذف";
            deleteButton.addEventListener("click", () => {
                deleteProduct(product.id, product.name);
            });

            actions.append(editButton, deleteButton);
            actionsCell.appendChild(actions);

            row.append(
                productCell,
                categoryCell,
                priceCell,
                stockCell,
                statusCell,
                actionsCell
            );

            tableBody.appendChild(row);
        });
    }

    // تحميل المنتجات من قاعدة البيانات
    async function loadProducts() {

        tableBody.innerHTML = `
            <tr>
                <td colspan="6">
                    <div class="loading-state">
                        جاري تحميل المنتجات...
                    </div>
                </td>
            </tr>
        `;

        const { data, error } = await client
            .from("products")
            .select(`
                id,
                name,
                price,
                image_url,
                stock_quantity,
                is_active,
                categories (
                    name
                )
            `)
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Products loading error:", error);
            productsCount.textContent = "تعذر تحميل المنتجات";
            showMessage(
                "حدث خطأ أثناء تحميل المنتجات. راجع إعدادات قاعدة البيانات.",
                "error-state"
            );
            return;
        }

        allProducts = data || [];
        renderProducts(allProducts);
    }

    // حذف منتج
    async function deleteProduct(productId, productName) {

        const confirmed = confirm(
            `هل أنت متأكد من حذف المنتج "${productName}"؟`
        );

        if (!confirmed) return;

        const { error } = await client
            .from("products")
            .delete()
            .eq("id", productId);

        if (error) {
            console.error("Product deletion error:", error);
            alert("لم نتمكن من حذف المنتج. حاول مرة أخرى.");
            return;
        }

        alert("تم حذف المنتج بنجاح.");
        await loadProducts();
    }

    // البحث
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

    // تشغيل الصفحة
    const isAdmin = await checkAdmin();

    if (!isAdmin) return;

    await loadProducts();

});
