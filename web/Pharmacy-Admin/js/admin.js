
// =====================================
// DR RANA PHARMACY - ADMIN ORDERS
// ORDERS + PAYMENT REVIEW + DELIVERED ARCHIVE
// =====================================

document.addEventListener("DOMContentLoaded", async () => {

    const client = window.supabaseClient;

    const ordersList = document.getElementById("ordersList");
    const deliveredOrdersList = document.getElementById("deliveredOrdersList");

    const refreshButton = document.getElementById("refreshOrders");
    const searchInput = document.getElementById("orderSearch");
    const statusFilter = document.getElementById("statusFilter");
    const pageMessage = document.getElementById("pageMessage");
    const logoutButton = document.getElementById("logoutButton");

    const archiveCount = document.getElementById("archiveCount");
    const selectAllDelivered = document.getElementById("selectAllDelivered");
    const hideSelectedButton = document.getElementById("hideSelectedDelivered");
    const hideAllButton = document.getElementById("hideAllDelivered");

    const STATUS_LABELS = {
        pending: "قيد المراجعة",
        confirmed: "تم التأكيد",
        processing: "جاري التجهيز",
        shipped: "تم الشحن",
        completed: "تم التسليم",
        cancelled: "ملغي"
    };

    const PAYMENT_STATUS_LABELS = {
        unpaid: "غير مدفوع",
        pending_review: "بانتظار مراجعة التحويل",
        paid: "تم تأكيد الدفع",
        not_required: "الدفع عند الاستلام",
        rejected: "تم رفض التحويل"
    };

    let allOrders = [];

    // =====================================
    // PAYMENT REVIEW STYLES
    // =====================================

    const paymentStyles = document.createElement("style");

    paymentStyles.textContent = `
        .payment-review-box {
            margin-top: 15px;
            padding: 15px;
            border: 1px solid #dcece4;
            border-radius: 11px;
            background: #f7fbf8;
        }

        .payment-review-box h3 {
            margin: 0 0 12px;
            color: #087f5b;
            font-size: 14px;
        }

        .payment-review-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 12px;
        }

        .payment-review-field {
            min-width: 0;
            font-size: 13px;
            line-height: 1.9;
            overflow-wrap: anywhere;
        }

        .payment-review-field span {
            display: block;
            color: #84918b;
            font-size: 12px;
        }

        .payment-reference {
            direction: ltr;
            text-align: right;
            font-weight: 800;
            color: #18352b;
            user-select: text;
        }

        .payment-review-status {
            display: inline-block;
            padding: 5px 11px;
            border-radius: 20px;
            font-size: 12px;
            font-weight: 800;
            background: #fff4df;
            color: #95630b;
        }

        .payment-review-status.approved {
            background: #e5f5eb;
            color: #087f5b;
        }

        .payment-review-status.rejected {
            background: #fff0ef;
            color: #b42318;
        }

        .payment-review-actions {
            display: flex;
            flex-wrap: wrap;
            gap: 9px;
            margin-top: 14px;
        }

        .payment-review-actions button {
            border: 0;
            border-radius: 8px;
            padding: 9px 14px;
            font-family: inherit;
            font-weight: 700;
            cursor: pointer;
        }

        .approve-payment-btn {
            background: #087f5b;
            color: white;
        }

        .reject-payment-btn {
            background: #fff0ef;
            color: #b42318;
        }

        .payment-review-actions button:disabled {
            opacity: .6;
            cursor: not-allowed;
        }

        .payment-status-line {
            margin-top: 9px;
            font-size: 12px;
            color: #65756c;
        }

        .archive-select-order {
            width: 18px;
            height: 18px;
            accent-color: #087f5b;
            cursor: pointer;
        }

        .archive-order-select {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-bottom: 12px;
            color: #315347;
            font-size: 12px;
            font-weight: 700;
        }

        @media(max-width:550px) {
            .payment-review-grid {
                grid-template-columns: 1fr;
            }

            .payment-review-actions button {
                flex: 1;
            }
        }
    `;

    document.head.appendChild(paymentStyles);


    // =====================================
    // HELPERS
    // =====================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function formatPrice(value) {
        return Number(value || 0).toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }) + " جنيه";
    }

    function formatDate(value) {
        if (!value) return "غير محدد";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "غير محدد";
        }

        return date.toLocaleString("ar-EG", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    }

    function showMessage(message, type = "success") {
        if (!pageMessage) return;

        pageMessage.textContent = message;
        pageMessage.className = `page-message ${type}`;
    }

    function hideMessage() {
        if (!pageMessage) return;

        pageMessage.textContent = "";
        pageMessage.className = "page-message";
    }

    function getPaymentLabel(method) {
        const labels = {
            cod: "الدفع عند الاستلام",
            cash: "الدفع عند الاستلام",
            "الدفع عند الاستلام": "الدفع عند الاستلام",
            vodafone_cash: "فودافون كاش",
            "Vodafone Cash": "فودافون كاش",
            instapay: "إنستاباي",
            "InstaPay": "إنستاباي"
        };

        return labels[method] || method || "غير محدد";
    }

    function getPaymentStatusLabel(status) {
        return PAYMENT_STATUS_LABELS[status] || "غير محدد";
    }

    function isTransferPayment(method) {
        return [
            "Vodafone Cash",
            "InstaPay",
            "vodafone_cash",
            "instapay"
        ].includes(method);
    }


    // =====================================
    // ADMIN AUTHENTICATION
    // =====================================

    async function checkAdmin() {

        const { data: sessionData, error: sessionError } =
            await client.auth.getSession();

        if (sessionError || !sessionData.session) {
            window.location.href = "login.html";
            return false;
        }

        const user = sessionData.session.user;

        const { data: roleData, error: roleError } = await client
            .from("user_roles")
            .select("role")
            .eq("user_id", user.id)
            .maybeSingle();

        if (roleError || roleData?.role !== "admin") {

            alert("ليس لديك صلاحية الوصول إلى هذه الصفحة.");

            await client.auth.signOut();

            window.location.href = "login.html";

            return false;
        }

        return true;
    }


    // =====================================
    // STATISTICS
    // لا تتأثر بإخفاء الطلبات من الأرشيف
    // =====================================

    function updateStatistics() {

        const total = allOrders.length;

        const pending = allOrders.filter(order =>
            (order.status || "pending") === "pending"
        ).length;

        const completedOrders = allOrders.filter(order =>
            order.status === "completed"
        );

        const sales = completedOrders.reduce(
            (sum, order) => sum + Number(order.total || 0),
            0
        );

        document.getElementById("totalOrders").textContent = total;

        document.getElementById("pendingOrders").textContent = pending;

        document.getElementById("deliveredOrders").textContent =
            completedOrders.length;

        document.getElementById("totalSales").textContent =
            formatPrice(sales);
    }


    // =====================================
    // LOAD ORDERS + PAYMENT SUBMISSIONS
    // =====================================

    async function loadOrders() {

        hideMessage();

        ordersList.innerHTML = `
            <div class="loading-state">
                <i class="fa-solid fa-spinner fa-spin"></i>
                <p>جاري تحميل الطلبات والتحويلات...</p>
            </div>
        `;

        if (deliveredOrdersList) {
            deliveredOrdersList.innerHTML = `
                <div class="loading-state">
                    <i class="fa-solid fa-spinner fa-spin"></i>
                    <p>جاري تحميل الأرشيف...</p>
                </div>
            `;
        }

        refreshButton.disabled = true;

        try {

            const { data: orders, error: ordersError } = await client
                .from("orders")
                .select("*")
                .order("created_at", { ascending: false });

            if (ordersError) throw ordersError;

            const loadedOrders = orders || [];

            let itemsByOrder = {};
            let paymentsByOrder = {};

            if (loadedOrders.length > 0) {

                const orderIds = loadedOrders.map(order => order.id);

                const { data: items, error: itemsError } = await client
                    .from("order_items")
                    .select("*")
                    .in("order_id", orderIds);

                if (itemsError) throw itemsError;

                (items || []).forEach(item => {

                    if (!itemsByOrder[item.order_id]) {
                        itemsByOrder[item.order_id] = [];
                    }

                    itemsByOrder[item.order_id].push(item);

                });

                const { data: payments, error: paymentsError } =
                    await client
                        .from("payment_submissions")
                        .select(`
                            id,
                            order_id,
                            payment_method,
                            transaction_reference,
                            review_status,
                            created_at
                        `)
                        .in("order_id", orderIds);

                if (paymentsError) throw paymentsError;

                (payments || []).forEach(payment => {
                    paymentsByOrder[payment.order_id] = payment;
                });
            }

            allOrders = loadedOrders.map(order => ({
                ...order,
                items: itemsByOrder[order.id] || [],
                paymentSubmission: paymentsByOrder[order.id] || null
            }));

            updateStatistics();

            renderOrders();
            renderDeliveredArchive();

        } catch (error) {

            console.error("Load Orders Error:", error);

            ordersList.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    <p>تعذر تحميل الطلبات أو بيانات التحويلات.</p>
                    <p>${escapeHTML(error.message)}</p>
                </div>
            `;

            if (deliveredOrdersList) {
                deliveredOrdersList.innerHTML = `
                    <div class="empty-state">
                        <i class="fa-solid fa-triangle-exclamation"></i>
                        <p>تعذر تحميل الأرشيف.</p>
                    </div>
                `;
            }

        } finally {

            refreshButton.disabled = false;

        }
    }


    // =====================================
    // RENDER ORDER ITEMS
    // =====================================

    function renderOrderItems(items) {

        if (!items?.length) {
            return "<p>لا توجد تفاصيل للمنتجات في هذا الطلب.</p>";
        }

        return items.map(item => {

            const unitPrice = Number(item.unit_price) || 0;
            const quantity = Number(item.quantity) || 0;
            const lineTotal = Number(item.line_total) || 0;

            return `
                <div class="product-line">

                    <div class="product-line-info">

                        <strong>
                            ${escapeHTML(item.product_name || "منتج")}
                        </strong>

                        <span>
                            الوحدة:
                            ${escapeHTML(item.unit_name || "الوحدة")}
                        </span>

                        <br>

                        <span>
                            سعر الوحدة: ${formatPrice(unitPrice)}
                            × الكمية: ${quantity}
                        </span>

                    </div>

                    <div class="product-line-total">
                        ${formatPrice(lineTotal)}
                    </div>

                </div>
            `;

        }).join("");
    }


    // =====================================
    // RENDER PAYMENT REVIEW
    // =====================================

    function renderPaymentReview(order) {

        if (!isTransferPayment(order.payment_method)) {
            return `
                <div class="payment-status-line">
                    <strong>حالة الدفع:</strong>
                    الدفع عند الاستلام
                </div>
            `;
        }

        const payment = order.paymentSubmission;

        if (!payment) {
            return `
                <div class="payment-review-box">
                    <h3>
                        <i class="fa-solid fa-money-bill-transfer"></i>
                        مراجعة التحويل
                    </h3>

                    <span class="payment-review-status">
                        لم يرسل العميل بيانات التحويل بعد
                    </span>

                    <div class="payment-status-line">
                        حالة الدفع:
                        ${escapeHTML(
                getPaymentStatusLabel(
                    order.payment_status || "unpaid"
                )
            )}
                    </div>
                </div>
            `;
        }

        const reviewStatus = payment.review_status || "pending";

        const statusClass =
            reviewStatus === "approved"
                ? "approved"
                : reviewStatus === "rejected"
                    ? "rejected"
                    : "";

        const statusText = {
            pending: "بانتظار المراجعة",
            approved: "تم قبول التحويل",
            rejected: "تم رفض التحويل"
        }[reviewStatus] || "غير محدد";

        const actions = reviewStatus === "pending"
            ? `
                <div class="payment-review-actions">

                    <button
                        type="button"
                        class="approve-payment-btn"
                        data-review-payment="approved"
                        data-submission-id="${escapeHTML(payment.id)}"
                    >
                        <i class="fa-solid fa-check"></i>
                        تأكيد وصول المبلغ
                    </button>

                    <button
                        type="button"
                        class="reject-payment-btn"
                        data-review-payment="rejected"
                        data-submission-id="${escapeHTML(payment.id)}"
                    >
                        <i class="fa-solid fa-xmark"></i>
                        رفض التحويل
                    </button>

                </div>
            `
            : "";

        return `
            <div class="payment-review-box">

                <h3>
                    <i class="fa-solid fa-money-bill-transfer"></i>
                    مراجعة التحويل
                </h3>

                <div class="payment-review-grid">

                    <div class="payment-review-field">
                        <span>طريقة التحويل</span>
                        <strong>
                            ${escapeHTML(
            getPaymentLabel(payment.payment_method)
        )}
                        </strong>
                    </div>

                    <div class="payment-review-field">
                        <span>رقم العملية المدخل من العميل</span>
                        <strong class="payment-reference">
                            ${escapeHTML(payment.transaction_reference)}
                        </strong>
                    </div>

                    <div class="payment-review-field">
                        <span>تاريخ إرسال البيانات</span>
                        <strong>
                            ${escapeHTML(formatDate(payment.created_at))}
                        </strong>
                    </div>

                    <div class="payment-review-field">
                        <span>حالة المراجعة</span>
                        <strong>
                            <span class="payment-review-status ${statusClass}">
                                ${escapeHTML(statusText)}
                            </span>
                        </strong>
                    </div>

                </div>

                ${actions}

                <div class="payment-status-line">
                    حالة الدفع في الطلب:
                    ${escapeHTML(
            getPaymentStatusLabel(order.payment_status)
        )}
                </div>

            </div>
        `;
    }


    // =====================================
    // CREATE ORDER CARD
    // =====================================

    function createOrderCard(order, isArchive = false) {

        const status = order.status || "pending";

        const statusClass = Object.hasOwn(STATUS_LABELS, status)
            ? status
            : "pending";

        const statusOptions = Object.entries(STATUS_LABELS)
            .map(([value, label]) => `
                <option value="${value}"
                    ${status === value ? "selected" : ""}>
                    ${label}
                </option>
            `).join("");

        const phone = String(order.customer_phone || "")
            .replace(/[^\d+]/g, "");

        return `
            <article
                class="order-card"
                data-order-id="${escapeHTML(order.id)}"
            >

                ${isArchive ? `
                    <label class="archive-order-select">
                        <input
                            type="checkbox"
                            class="archive-select-order"
                            data-select-delivered
                            data-order-id="${escapeHTML(order.id)}"
                        >
                        تحديد هذا الطلب
                    </label>
                ` : ""}

                <div class="order-top">

                    <div>

                        <div class="order-number">
                            رقم الطلب: ${escapeHTML(order.id)}
                        </div>

                        <div class="order-date">
                            ${formatDate(order.created_at)}
                        </div>

                    </div>

                    <span class="order-status ${statusClass}">
                        ${escapeHTML(
            STATUS_LABELS[status] || status
        )}
                    </span>

                </div>

                <div class="customer-grid">

                    <div class="customer-field">
                        <span>اسم العميل</span>
                        <strong>
                            ${escapeHTML(
            order.customer_name || "غير محدد"
        )}
                        </strong>
                    </div>

                    <div class="customer-field">
                        <span>رقم الموبايل</span>
                        <strong>
                            ${phone
                ? `<a class="phone-link"
                                    href="tel:${escapeHTML(phone)}"
                                    dir="ltr">
                                    ${escapeHTML(order.customer_phone)}
                                </a>`
                : escapeHTML(
                    order.customer_phone || "غير محدد"
                )
            }
                        </strong>
                    </div>

                    <div class="customer-field">
                        <span>العنوان</span>
                        <strong>
                            ${escapeHTML(
                order.customer_address || "غير محدد"
            )}
                        </strong>
                    </div>

                    <div class="customer-field">
                        <span>طريقة الدفع</span>
                        <strong>
                            ${escapeHTML(
                getPaymentLabel(order.payment_method)
            )}
                        </strong>
                    </div>

                </div>

                ${renderPaymentReview(order)}

                <div class="order-products">

                    <h3>
                        <i class="fa-solid fa-bag-shopping"></i>
                        المنتجات المطلوبة
                    </h3>

                    ${renderOrderItems(order.items)}

                </div>

                ${order.notes ? `
                    <div class="order-notes">
                        <strong>ملاحظات العميل:</strong>
                        ${escapeHTML(order.notes)}
                    </div>
                ` : ""}

                <div class="order-bottom">

                    <div class="order-total">
                        الإجمالي: ${formatPrice(order.total)}
                    </div>

                    <div class="order-actions">

                        ${isArchive ? "" : `
                            <div class="status-control">

                                <label>حالة الطلب</label>

                                <select data-status-select>
                                    ${statusOptions}
                                </select>

                                <button
                                    type="button"
                                    data-update-status
                                >
                                    حفظ الحالة
                                </button>

                            </div>
                        `}

                        <button
                            type="button"
                            class="print-order-btn"
                            data-print-order
                        >
                            <i class="fa-solid fa-print"></i>
                            طباعة الفاتورة
                        </button>

                    </div>

                </div>

            </article>
        `;
    }


    // =====================================
    // RENDER ACTIVE ORDERS
    // الطلبات المكتملة لا تظهر هنا
    // =====================================

    function renderOrders() {

        const search = searchInput.value
            .trim()
            .toLocaleLowerCase("ar");

        const selectedStatus = statusFilter.value;

        const activeOrders = allOrders.filter(order =>
            order.status !== "completed"
        );

        const filteredOrders = activeOrders.filter(order => {

            const status = order.status || "pending";

            const matchesStatus =
                selectedStatus === "all" ||
                status === selectedStatus;

            const searchText = [
                order.id,
                order.customer_name,
                order.customer_phone,
                order.customer_address,
                order.paymentSubmission?.transaction_reference
            ].join(" ").toLocaleLowerCase("ar");

            return matchesStatus &&
                (!search || searchText.includes(search));
        });

        if (!filteredOrders.length) {

            ordersList.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-box-open"></i>
                    <p>
                        ${activeOrders.length
                    ? "لا توجد طلبات مطابقة لبحثك أو للتصفية المحددة."
                    : "لا توجد طلبات نشطة حاليًا."
                }
                    </p>
                </div>
            `;

            return;
        }

        ordersList.innerHTML = filteredOrders.map(order =>
            createOrderCard(order, false)
        ).join("");
    }


    // =====================================
    // RENDER DELIVERED ARCHIVE
    // =====================================

    function renderDeliveredArchive() {

        if (!deliveredOrdersList) return;

        const deliveredOrders = allOrders.filter(order =>
            order.status === "completed" &&
            order.archive_hidden !== true
        );

        if (archiveCount) {
            archiveCount.textContent =
                `${deliveredOrders.length} طلب`;
        }

        if (selectAllDelivered) {
            selectAllDelivered.checked = false;
            selectAllDelivered.indeterminate = false;
            selectAllDelivered.disabled = deliveredOrders.length === 0;
        }

        if (hideSelectedButton) {
            hideSelectedButton.disabled = true;
        }

        if (hideAllButton) {
            hideAllButton.disabled = deliveredOrders.length === 0;
        }

        if (!deliveredOrders.length) {

            deliveredOrdersList.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-box-open"></i>
                    <p>لا توجد طلبات مسلّمة ظاهرة في الأرشيف حاليًا.</p>
                </div>
            `;

            return;
        }

        deliveredOrdersList.innerHTML = deliveredOrders.map(order =>
            createOrderCard(order, true)
        ).join("");
    }


    // =====================================
    // UPDATE ARCHIVE SELECTION BUTTONS
    // =====================================

    function updateArchiveSelection() {

        if (!deliveredOrdersList) return;

        const checkboxes = [
            ...deliveredOrdersList.querySelectorAll(
                "[data-select-delivered]"
            )
        ];

        const checked = checkboxes.filter(input =>
            input.checked
        );

        if (hideSelectedButton) {
            hideSelectedButton.disabled = checked.length === 0;
        }

        if (selectAllDelivered) {

            selectAllDelivered.checked =
                checkboxes.length > 0 &&
                checked.length === checkboxes.length;

            selectAllDelivered.indeterminate =
                checked.length > 0 &&
                checked.length < checkboxes.length;
        }
    }


    // =====================================
    // HIDE SELECTED DELIVERED ORDERS
    // إخفاء فقط وليس حذف
    // =====================================

    async function hideSelectedDeliveredOrders() {

        const selectedCheckboxes = [
            ...deliveredOrdersList.querySelectorAll(
                "[data-select-delivered]:checked"
            )
        ];

        const ids = selectedCheckboxes.map(input =>
            input.dataset.orderId
        ).filter(Boolean);

        if (!ids.length) {
            showMessage("حدد طلبًا واحدًا على الأقل أولًا.", "error");
            return;
        }

        const confirmed = window.confirm(
            `هل تريد إخفاء ${ids.length} طلب من الأرشيف؟\n\nلن يتم حذف الطلبات أو التأثير على المبيعات والأرباح.`
        );

        if (!confirmed) return;

        hideSelectedButton.disabled = true;
        hideSelectedButton.textContent = "جاري الإخفاء...";

        try {

            const { data, error } = await client
                .from("orders")
                .update({ archive_hidden: true })
                .in("id", ids)
                .eq("status", "completed")
                .select("id");

            if (error) throw error;

            const updatedIds = new Set(
                (data || []).map(order => order.id)
            );

            allOrders = allOrders.map(order =>
                updatedIds.has(order.id)
                    ? { ...order, archive_hidden: true }
                    : order
            );

            updateStatistics();
            renderOrders();
            renderDeliveredArchive();

            showMessage(
                `تم إخفاء ${updatedIds.size} طلب من الأرشيف. بيانات الطلبات والمبيعات لم يتم حذفها.`,
                "success"
            );

        } catch (error) {

            console.error("Hide Selected Orders Error:", error);

            showMessage(
                "تعذر إخفاء الطلبات: " + error.message,
                "error"
            );

            updateArchiveSelection();

        } finally {

            hideSelectedButton.disabled = false;
            hideSelectedButton.innerHTML = `
                <i class="fa-solid fa-eye-slash"></i>
                إخفاء المحدد
            `;
        }
    }


    // =====================================
    // HIDE ALL DELIVERED ORDERS
    // =====================================

    async function hideAllDeliveredOrders() {

        const deliveredOrders = allOrders.filter(order =>
            order.status === "completed" &&
            order.archive_hidden !== true
        );

        if (!deliveredOrders.length) {
            showMessage("لا توجد طلبات في الأرشيف لإخفائها.", "error");
            return;
        }

        const confirmed = window.confirm(
            `هل تريد إخفاء جميع الطلبات المسلّمة وعددها ${deliveredOrders.length}؟\n\nلن يتم حذف الطلبات من قاعدة البيانات ولن تتأثر المبيعات أو الأرباح.`
        );

        if (!confirmed) return;

        hideAllButton.disabled = true;
        hideAllButton.textContent = "جاري الإخفاء...";

        try {

            const { data, error } = await client
                .from("orders")
                .update({ archive_hidden: true })
                .eq("status", "completed")
                .eq("archive_hidden", false)
                .select("id");

            if (error) throw error;

            const updatedIds = new Set(
                (data || []).map(order => order.id)
            );

            allOrders = allOrders.map(order =>
                updatedIds.has(order.id)
                    ? { ...order, archive_hidden: true }
                    : order
            );

            updateStatistics();
            renderOrders();
            renderDeliveredArchive();

            showMessage(
                "تم إخفاء جميع الطلبات المسلّمة من الأرشيف فقط. لم يتم حذف أي بيانات مالية.",
                "success"
            );

        } catch (error) {

            console.error("Hide All Orders Error:", error);

            showMessage(
                "تعذر إخفاء الأرشيف: " + error.message,
                "error"
            );

        } finally {

            hideAllButton.disabled = false;
            hideAllButton.innerHTML = `
                <i class="fa-solid fa-box-archive"></i>
                إخفاء الكل
            `;
        }
    }


    // =====================================
    // UPDATE ORDER STATUS
    // =====================================

    async function updateOrderStatus(orderId, newStatus, button) {

        if (!Object.hasOwn(STATUS_LABELS, newStatus)) {
            showMessage("حالة الطلب غير صحيحة.", "error");
            return;
        }

        const originalText = button.textContent;

        button.disabled = true;
        button.textContent = "جاري الحفظ...";

        try {

            const { data, error } = await client
                .from("orders")
                .update({ status: newStatus })
                .eq("id", orderId)
                .select("id,status")
                .maybeSingle();

            if (error) throw error;

            if (!data) {
                throw new Error(
                    "لم يتم تحديث الطلب. تأكد من صلاحيات المدير وسياسات قاعدة البيانات."
                );
            }

            const order = allOrders.find(item =>
                item.id === orderId
            );

            if (order) {
                order.status = data.status;
            }

            updateStatistics();
            renderOrders();
            renderDeliveredArchive();

            showMessage(
                newStatus === "completed"
                    ? "تم تسجيل الطلب كتم التسليم ونقله إلى الأرشيف."
                    : "تم تحديث حالة الطلب بنجاح.",
                "success"
            );

        } catch (error) {

            console.error("Update Status Error:", error);

            showMessage(
                "تعذر تحديث الحالة: " + error.message,
                "error"
            );

            button.disabled = false;
            button.textContent = originalText;
        }
    }


    // =====================================
    // REVIEW PAYMENT
    // =====================================

    async function reviewPayment(submissionId, decision, button) {

        if (!["approved", "rejected"].includes(decision)) {
            showMessage("قرار المراجعة غير صحيح.", "error");
            return;
        }

        const confirmationMessage = decision === "approved"
            ? "هل تحققت بالفعل من وصول المبلغ إلى حساب الصيدلية وتريد تأكيد الدفع؟"
            : "هل تريد رفض بيانات التحويل؟";

        if (!window.confirm(confirmationMessage)) {
            return;
        }

        const originalText = button.innerHTML;

        button.disabled = true;
        button.innerHTML = `
            <i class="fa-solid fa-spinner fa-spin"></i>
            جاري تنفيذ المراجعة...
        `;

        try {

            const { data, error } = await client.rpc(
                "review_payment_submission",
                {
                    p_submission_id: submissionId,
                    p_decision: decision
                }
            );

            if (error) throw error;

            if (data !== true) {
                throw new Error("لم يتم تنفيذ مراجعة التحويل.");
            }

            showMessage(
                decision === "approved"
                    ? "تم تأكيد الدفع بنجاح."
                    : "تم رفض التحويل.",
                "success"
            );

            await loadOrders();

        } catch (error) {

            console.error("Review Payment Error:", error);

            showMessage(
                "تعذرت مراجعة التحويل: " + error.message,
                "error"
            );

            button.disabled = false;
            button.innerHTML = originalText;
        }
    }


    // =====================================
    // PRINT INVOICE
    // =====================================

    function printOrder(orderId) {

        const order = allOrders.find(item =>
            item.id === orderId
        );

        if (!order) {
            showMessage("تعذر العثور على بيانات الطلب.", "error");
            return;
        }

        const invoiceWindow = window.open(
            "",
            "_blank",
            "width=950,height=750"
        );

        if (!invoiceWindow) {
            showMessage(
                "اسمح بالنوافذ المنبثقة حتى تتمكن من طباعة الفاتورة.",
                "error"
            );
            return;
        }

        const rows = (order.items || []).map((item, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHTML(item.product_name || "منتج")}</td>
                <td>${escapeHTML(item.unit_name || "الوحدة")}</td>
                <td>${Number(item.quantity) || 0}</td>
                <td>${formatPrice(item.unit_price)}</td>
                <td>${formatPrice(item.line_total)}</td>
            </tr>
        `).join("");

        const paymentStatus = getPaymentStatusLabel(
            order.payment_status ||
            (isTransferPayment(order.payment_method)
                ? "unpaid"
                : "not_required")
        );

        const invoiceHTML = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>فاتورة صيدلية دكتورة رنا</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}
body{margin:0;padding:25px;background:#f3f7f5;font-family:'Cairo',Tahoma,Arial;color:#18352b}
.invoice{max-width:850px;margin:auto;padding:30px;background:white;border-radius:14px}
header{display:flex;justify-content:space-between;align-items:center;gap:15px;border-bottom:3px solid #087f5b;padding-bottom:20px}
.brand{display:flex;align-items:center;gap:12px}
.brand h1{color:#087f5b;margin:0;font-size:24px}
.brand p{margin:3px 0;color:#2879b8}
.logo{width:65px;height:65px;border-radius:50%;background:#e8f5ef;color:#087f5b;display:grid;place-items:center;font-size:40px;font-weight:bold}
h2{color:#087f5b;font-size:20px}
.meta{text-align:left;font-size:12px;overflow-wrap:anywhere}
.section-title{color:#087f5b;margin:24px 0 10px;border-right:4px solid #087f5b;padding-right:9px}
.details{display:grid;grid-template-columns:1fr 1fr;gap:10px;background:#f5faf7;padding:15px;border-radius:9px;font-size:13px}
table{width:100%;border-collapse:collapse;font-size:12px}
th{background:#087f5b;color:white;padding:10px}
td{text-align:center;padding:10px;border-bottom:1px solid #e8efeb}
.total{display:flex;justify-content:space-between;background:#e8f5ef;padding:15px;margin-top:20px;border-right:5px solid #087f5b;font-weight:bold}
.total strong{color:#087f5b;font-size:20px}
.payment{margin-top:12px;padding:12px;background:#f5faf7;border-radius:8px;font-size:13px}
footer{text-align:center;margin-top:25px;padding-top:15px;border-top:1px solid #e8efeb;color:#087f5b}
button{display:block;margin:20px auto;padding:11px 30px;background:#087f5b;color:white;border:0;border-radius:8px;font-family:inherit;cursor:pointer}
@media print{
 @page{size:A4;margin:12mm}
 body{padding:0;background:white}
 .invoice{max-width:none;padding:5px}
 button{display:none}
 th,.details,.total{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
@media(max-width:600px){
 body{padding:8px}
 .invoice{padding:14px}
 header{align-items:flex-start;flex-direction:column}
 .meta{text-align:right}
 .details{grid-template-columns:1fr}
 table{font-size:10px}
 th,td{padding:6px 3px}
}
</style>
</head>
<body>
<div class="invoice">
<header>
    <div class="brand">
        <div class="logo">+</div>
        <div>
            <h1>صيدلية دكتورة رنا</h1>
            <p>صحتك أولويتنا</p>
        </div>
    </div>
    <div class="meta">
        <h2>فاتورة طلب</h2>
        <div>رقم الطلب: ${escapeHTML(order.id)}</div>
        <div>${escapeHTML(formatDate(order.created_at))}</div>
    </div>
</header>

<h3 class="section-title">بيانات العميل</h3>
<div class="details">
    <div>اسم العميل: ${escapeHTML(order.customer_name)}</div>
    <div>رقم الهاتف: ${escapeHTML(order.customer_phone)}</div>
    <div>العنوان: ${escapeHTML(order.customer_address)}</div>
    <div>طريقة الدفع: ${escapeHTML(getPaymentLabel(order.payment_method))}</div>
    <div>حالة الطلب: ${escapeHTML(STATUS_LABELS[order.status] || order.status || "قيد المراجعة")}</div>
</div>

<h3 class="section-title">تفاصيل المنتجات</h3>
<table>
<thead>
<tr>
<th>#</th><th>المنتج</th><th>الوحدة</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th>
</tr>
</thead>
<tbody>
${rows || '<tr><td colspan="6">لا توجد منتجات</td></tr>'}
</tbody>
</table>

<div class="total">
    <span>الإجمالي النهائي</span>
    <strong>${formatPrice(order.total)}</strong>
</div>

<div class="payment">
    <strong>حالة الدفع:</strong>
    ${escapeHTML(paymentStatus)}
</div>

${order.notes ? `
<div class="payment">
    <strong>ملاحظات العميل:</strong>
    ${escapeHTML(order.notes)}
</div>` : ""}

<footer>
    <strong>شكراً لثقتكم في صيدلية دكتورة رنا</strong>
    <p>صحتك أولويتنا</p>
</footer>

<button onclick="window.print()">طباعة الفاتورة</button>
</div>
</body>
</html>`;

        invoiceWindow.document.open();
        invoiceWindow.document.write(invoiceHTML);
        invoiceWindow.document.close();
        invoiceWindow.focus();

        invoiceWindow.onload = () => {
            invoiceWindow.print();
        };
    }


    // =====================================
    // ACTIVE ORDERS EVENTS
    // =====================================

    refreshButton.addEventListener("click", loadOrders);

    searchInput.addEventListener("input", renderOrders);

    statusFilter.addEventListener("change", renderOrders);

    ordersList.addEventListener("click", event => {

        const card = event.target.closest("[data-order-id]");

        if (!card) return;

        const updateButton = event.target.closest(
            "[data-update-status]"
        );

        const printButton = event.target.closest(
            "[data-print-order]"
        );

        const reviewButton = event.target.closest(
            "[data-review-payment]"
        );

        if (updateButton) {

            const select = card.querySelector(
                "[data-status-select]"
            );

            if (select) {
                updateOrderStatus(
                    card.dataset.orderId,
                    select.value,
                    updateButton
                );
            }
        }

        if (printButton) {
            printOrder(card.dataset.orderId);
        }

        if (reviewButton) {

            reviewPayment(
                reviewButton.dataset.submissionId,
                reviewButton.dataset.reviewPayment,
                reviewButton
            );
        }
    });


    // =====================================
    // ARCHIVE EVENTS
    // =====================================

    deliveredOrdersList.addEventListener("change", event => {

        if (event.target.matches("[data-select-delivered]")) {
            updateArchiveSelection();
        }
    });

    deliveredOrdersList.addEventListener("click", event => {

        const printButton = event.target.closest(
            "[data-print-order]"
        );

        if (!printButton) return;

        const card = printButton.closest("[data-order-id]");

        if (card) {
            printOrder(card.dataset.orderId);
        }
    });

    selectAllDelivered.addEventListener("change", () => {

        const checkboxes = deliveredOrdersList.querySelectorAll(
            "[data-select-delivered]"
        );

        checkboxes.forEach(checkbox => {
            checkbox.checked = selectAllDelivered.checked;
        });

        updateArchiveSelection();
    });

    hideSelectedButton.addEventListener(
        "click",
        hideSelectedDeliveredOrders
    );

    hideAllButton.addEventListener(
        "click",
        hideAllDeliveredOrders
    );


    // =====================================
    // LOGOUT
    // =====================================

    logoutButton?.addEventListener("click", async () => {

        const confirmed = window.confirm(
            "هل تريد تسجيل الخروج من لوحة الإدارة؟"
        );

        if (!confirmed) return;

        logoutButton.disabled = true;

        const { error } = await client.auth.signOut();

        if (error) {

            showMessage(
                "تعذر تسجيل الخروج: " + error.message,
                "error"
            );

            logoutButton.disabled = false;

            return;
        }

        window.location.href = "login.html";
    });


    // =====================================
    // INITIALIZATION
    // =====================================

    if (!client) {

        ordersList.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-triangle-exclamation"></i>
                <p>تعذر الاتصال بقاعدة البيانات.</p>
                <p>راجع ملف supabase.js</p>
            </div>
        `;

        return;
    }

    if (
        !deliveredOrdersList ||
        !selectAllDelivered ||
        !hideSelectedButton ||
        !hideAllButton
    ) {
        console.error("Archive HTML elements are missing.");

        showMessage(
            "بعض عناصر الأرشيف غير موجودة في صفحة إدارة الطلبات. تأكد من تحديث ملف admin/orders.html.",
            "error"
        );

        return;
    }

    const isAdmin = await checkAdmin();

    if (!isAdmin) return;

    await loadOrders();

});