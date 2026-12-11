
// =====================================
// DR RANA PHARMACY - CHECKOUT SYSTEM
// SUPABASE + PAYMENT SUBMISSIONS
// ORDER TRACKING + DYNAMIC PAYMENT SETTINGS
// =====================================

const PHARMACY_WHATSAPP = "201015201430";
const PENDING_ORDER_KEY = "dr_rana_pending_payment_order";
const TRACKED_ORDERS_KEY = "dr_rana_tracked_orders";

let storeSettings = null;
let settingsLoaded = false;
let isSubmitting = false;
let pendingOrder = null;


// =====================================
// 1. HELPERS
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

function formatPrice(price) {
    return Number(price || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }) + " جنيه";
}

function isValidEgyptianPhone(phone) {
    return /^01[0125][0-9]{8}$/.test(phone);
}

function isValidPharmacyWhatsApp(phone) {
    return /^201[0125][0-9]{8}$/.test(phone);
}

function getTrackingURL(orderId, phone) {
    const url = new URL("orders.html", window.location.href);

    url.searchParams.set("id", orderId);
    url.searchParams.set("phone", phone);

    return url.href;
}
// =====================================
// CUSTOMER TRACKED ORDERS
// =====================================

function saveTrackedOrder(orderId, phone) {
    if (!orderId || !phone) return;

    try {
        let orders = JSON.parse(
            localStorage.getItem(TRACKED_ORDERS_KEY) || "[]"
        );

        if (!Array.isArray(orders)) {
            orders = [];
        }

        // منع تكرار نفس الطلب
        orders = orders.filter(order =>
            order.orderId !== String(orderId)
        );

        // إضافة الطلب الأحدث
        orders.unshift({
            orderId: String(orderId),
            phone: String(phone),
            savedAt: new Date().toISOString()
        });

        // الاحتفاظ بآخر 20 طلبًا فقط
        orders = orders.slice(0, 20);

        localStorage.setItem(
            TRACKED_ORDERS_KEY,
            JSON.stringify(orders)
        );

    } catch (error) {
        console.error("Could not save tracked order:", error);
    }
}

function getPaymentMethods() {
    return {
        "الدفع عند الاستلام": {
            enabled: storeSettings?.cash_enabled === true
        },
        "Vodafone Cash": {
            enabled: storeSettings?.vodafone_cash_enabled === true
        },
        "InstaPay": {
            enabled: storeSettings?.instapay_enabled === true
        }
    };
}


// =====================================
// 2. PAYMENT SETTINGS
// =====================================

async function loadStoreSettings() {
    const client = window.supabaseClient;

    if (!client) {
        throw new Error("تعذر الاتصال بقاعدة البيانات.");
    }

    const { data, error } = await client
        .from("public_store_settings")
        .select("*")
        .eq("id", 1)
        .maybeSingle();

    if (error) {
        console.error("Store Settings Error:", error);
        throw new Error("تعذر تحميل إعدادات الدفع.");
    }

    if (!data) {
        throw new Error("إعدادات المتجر غير موجودة.");
    }

    storeSettings = data;
    settingsLoaded = true;

    updatePaymentMethods();

    return data;
}

function updatePaymentMethods() {
    if (!settingsLoaded || !storeSettings) return;

    const methods = getPaymentMethods();

    document.querySelectorAll('input[name="payment"]').forEach(input => {
        const method = methods[input.value];

        if (!method) return;

        const label = input.closest(".payment-option");
        const originalSpan = label?.querySelector("span");

        input.disabled = !method.enabled;

        if (label) {
            label.style.opacity = method.enabled ? "1" : ".65";
            label.style.cursor = method.enabled ? "pointer" : "not-allowed";
            label.style.background = method.enabled ? "" : "#f7f8f7";
        }

        if (originalSpan) {
            let status = originalSpan.querySelector(".payment-status");

            if (!status) {
                status = document.createElement("small");
                status.className = "payment-status";
                status.style.cssText =
                    "display:block;margin-top:4px;font-size:11px;font-weight:700;";
                originalSpan.appendChild(status);
            }

            status.textContent = method.enabled
                ? "متاح حاليًا"
                : "غير متاح حاليًا";

            status.style.color = method.enabled ? "#087f5b" : "#c0392b";
        }
    });

    const selected = document.querySelector(
        'input[name="payment"]:checked'
    );

    if (selected && selected.disabled) {
        selected.checked = false;
    }

    if (!document.querySelector(
        'input[name="payment"]:checked:not(:disabled)'
    )) {
        const firstAvailable = document.querySelector(
            'input[name="payment"]:not(:disabled)'
        );

        if (firstAvailable) firstAvailable.checked = true;
    }

    updatePaymentNote();
}

function updatePaymentNote() {
    const note = document.querySelector(".payment-note");

    if (!note || !storeSettings) return;

    const vodafonePhone = String(
        storeSettings.vodafone_cash_phone || ""
    ).trim();

    const instapayIdentifier = String(
        storeSettings.instapay_identifier || ""
    ).trim();

    let content = `
        <i class="fa-solid fa-circle-info"></i>
        <strong>معلومات الدفع</strong>
        <p style="margin-top:6px;">
            في حالة الدفع الإلكتروني، أرسل التحويل ثم أدخل رقم العملية.
            لن يتم تأكيد الدفع إلا بعد مراجعة الصيدلية.
        </p>
    `;

    if (storeSettings.vodafone_cash_enabled && vodafonePhone) {
        content += `
            <p style="margin-top:8px;">
                <strong>رقم Vodafone Cash:</strong>
                ${escapeHTML(vodafonePhone)}
            </p>
        `;
    }

    if (storeSettings.instapay_enabled && instapayIdentifier) {
        content += `
            <p style="margin-top:8px;">
                <strong>بيانات InstaPay:</strong>
                ${escapeHTML(instapayIdentifier)}
            </p>
        `;
    }

    note.innerHTML = content;
}


// =====================================
// 3. PREPARE ORDER ITEMS
// =====================================

function prepareOrderItems(cart) {
    if (!Array.isArray(cart) || cart.length === 0) {
        throw new Error("السلة فارغة.");
    }

    return cart.map(item => {
        const id = String(item.id || "").trim();
        const unitId = String(item.unit_id || "").trim();
        const quantity = Number(item.quantity);

        if (
            !id ||
            !unitId ||
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            quantity > 99
        ) {
            throw new Error(
                "بيانات أحد المنتجات أو وحدة البيع غير صحيحة. أعد إضافة المنتج."
            );
        }

        return {
            id,
            unit_id: unitId,
            quantity
        };
    });
}


// =====================================
// 4. RENDER CHECKOUT
// =====================================

function renderCheckout() {
    const itemsContainer = document.getElementById("checkoutItems");
    const totalElement = document.getElementById("checkoutTotal");

    if (!itemsContainer || !totalElement) return;

    if (typeof window.getCart !== "function") {
        console.error("getCart function is missing.");
        return;
    }

    const cart = window.getCart();

    if (!Array.isArray(cart) || cart.length === 0) {
        itemsContainer.innerHTML = `
            <p style="text-align:center;padding:20px;color:#777;">
                السلة فارغة حاليًا.
            </p>
        `;

        totalElement.textContent = formatPrice(0);
        return;
    }

    itemsContainer.innerHTML = cart.map(item => {
        const price = Number(item.price) || 0;
        const quantity = Number(item.quantity) || 0;

        return `
            <div class="order-item">
                <div>
                    <strong>${escapeHTML(item.name)}</strong>
                    <div>وحدة البيع: ${escapeHTML(item.unit_name || "الوحدة")}</div>
                    <div>الكمية: ${quantity}</div>
                    <div>سعر الوحدة: ${formatPrice(price)}</div>
                </div>

                <strong>${formatPrice(price * quantity)}</strong>
            </div>
        `;
    }).join("");

    const total = cart.reduce((sum, item) => {
        return sum +
            (Number(item.price) || 0) *
            (Number(item.quantity) || 0);
    }, 0);

    totalElement.textContent = formatPrice(total);
}


// =====================================
// 5. MESSAGES AND RESULT UI
// =====================================

function showCheckoutMessage(message, isError = false) {
    let element = document.getElementById("checkoutMessage");

    if (!element) {
        element = document.createElement("div");
        element.id = "checkoutMessage";

        element.style.cssText = `
            margin-top:15px;
            padding:13px;
            border-radius:9px;
            font-size:13px;
            line-height:1.9;
        `;

        const form = document.getElementById("checkoutForm");

        if (form) form.appendChild(element);
    }

    if (!element) return;

    element.style.background = isError ? "#fff1f0" : "#eff8f3";
    element.style.color = isError ? "#b42318" : "#087f5b";
    element.textContent = message;
}

function clearCheckoutMessage() {
    const element = document.getElementById("checkoutMessage");

    if (element) element.remove();
}

function getPaymentPanel() {
    let panel = document.getElementById("paymentReferencePanel");

    if (!panel) {
        panel = document.createElement("section");
        panel.id = "paymentReferencePanel";

        panel.style.cssText = `
            margin-top:20px;
            padding:20px;
            background:#f5faf7;
            border:1px solid #dcece3;
            border-radius:14px;
            line-height:1.9;
        `;

        const form = document.getElementById("checkoutForm");

        if (form) {
            form.appendChild(panel);
        }
    }

    return panel;
}

function showOrderSuccess(orderId, phone, paymentStatus, whatsappURL) {
    const panel = getPaymentPanel();

    panel.innerHTML = "";

    const title = document.createElement("h3");

    title.textContent = "تم تسجيل طلبك بنجاح";

    title.style.cssText =
        "color:#087f5b;font-size:19px;font-weight:900;margin-bottom:12px;";

    const status = document.createElement("p");

    status.textContent = paymentStatus === "not_required"
        ? "طريقة الدفع: الدفع عند الاستلام."
        : "تم تسجيل رقم التحويل، والطلب الآن قيد مراجعة الدفع.";

    const orderLabel = document.createElement("p");
    orderLabel.textContent = "رقم الطلب:";

    const orderNumber = document.createElement("strong");

    orderNumber.textContent = orderId;
    orderNumber.dir = "ltr";

    orderNumber.style.cssText =
        "display:block;overflow-wrap:anywhere;color:#245342;margin:8px 0;";

    const actions = document.createElement("div");

    actions.style.cssText =
        "display:flex;gap:10px;flex-wrap:wrap;margin-top:15px;";

    const copyButton = document.createElement("button");

    copyButton.type = "button";
    copyButton.textContent = "نسخ رقم الطلب";

    copyButton.style.cssText = `
        border:0;padding:11px 16px;border-radius:9px;
        background:#e2f1e9;color:#087f5b;font-weight:800;
        font-family:inherit;cursor:pointer;
    `;

    copyButton.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(orderId);
            copyButton.textContent = "تم النسخ";
        } catch {
            copyButton.textContent = "تعذر النسخ";
        }
    });

    const trackingLink = document.createElement("a");

    trackingLink.href = getTrackingURL(orderId, phone);
    trackingLink.textContent = "متابعة الطلب";

    trackingLink.style.cssText = `
        display:inline-block;text-decoration:none;padding:11px 16px;
        border-radius:9px;background:#087f5b;color:white;font-weight:800;
    `;

    actions.append(copyButton, trackingLink);

    if (whatsappURL) {
        const whatsappLink = document.createElement("a");

        whatsappLink.href = whatsappURL;
        whatsappLink.target = "_blank";
        whatsappLink.rel = "noopener noreferrer";
        whatsappLink.textContent = "إرسال الطلب عبر WhatsApp";

        whatsappLink.style.cssText = `
            display:inline-block;text-decoration:none;padding:11px 16px;
            border-radius:9px;background:#e8f6ee;color:#087f5b;font-weight:800;
        `;

        actions.appendChild(whatsappLink);
    }

    panel.append(title, status, orderLabel, orderNumber, actions);

    panel.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}


// =====================================
// 6. ORDER DETAILS FROM DATABASE
// =====================================

async function getTrustedOrderDetails(orderId, phone) {
    const client = window.supabaseClient;

    const { data, error } = await client.rpc(
        "get_customer_order",
        {
            p_order_id: orderId,
            p_customer_phone: phone
        }
    );

    if (error) {
        console.error("Get order details error:", error);
        return null;
    }

    if (!data?.success || !data?.order) {
        return null;
    }

    return data.order;
}

function createOrderMessage(order, fallback) {
    const items = Array.isArray(order?.items)
        ? order.items
        : fallback.items;

    const total = order?.total ?? fallback.total;

    const productsMessage = items.map((item, index) => {
        const name = item.product_name || item.name || "منتج";
        const unit = item.unit_name || item.unitName || "الوحدة";
        const price = Number(item.unit_price ?? item.price) || 0;
        const quantity = Number(item.quantity) || 0;
        const lineTotal = item.line_total ?? price * quantity;

        return (
            `${index + 1}- ${name}\n` +
            `وحدة البيع: ${unit}\n` +
            `الكمية: ${quantity}\n` +
            `سعر الوحدة: ${formatPrice(price)}\n` +
            `الإجمالي: ${formatPrice(lineTotal)}`
        );
    }).join("\n\n");

    return `
طلب جديد من صيدلية دكتورة رنا

رقم الطلب: ${fallback.orderId}

اسم العميل: ${fallback.name}
رقم الموبايل: ${fallback.phone}
العنوان: ${fallback.address}

المنتجات:

${productsMessage}

الإجمالي: ${formatPrice(total)}

طريقة الدفع: ${fallback.payment}

ملاحظات: ${fallback.notes || "لا يوجد"}

تم تسجيل الطلب في النظام.
يرجى مراجعة الطلب وتأكيده.
    `.trim();
}

async function buildWhatsAppURL(orderId, customerData) {
    const order = await getTrustedOrderDetails(
        orderId,
        customerData.phone
    );

    const fallbackTotal = customerData.items.reduce((sum, item) => {
        return sum + item.price * item.quantity;
    }, 0);

    const message = createOrderMessage(order, {
        ...customerData,
        orderId,
        total: fallbackTotal
    });

    return `https://wa.me/${PHARMACY_WHATSAPP}?text=${encodeURIComponent(message)}`;
}


// =====================================
// 7. PENDING ORDER STORAGE
// =====================================

function savePendingOrder(order) {
    pendingOrder = order;

    try {
        sessionStorage.setItem(
            PENDING_ORDER_KEY,
            JSON.stringify(order)
        );
    } catch (error) {
        console.error("Could not save pending order:", error);
    }
}

function loadPendingOrder() {
    try {
        const saved = sessionStorage.getItem(PENDING_ORDER_KEY);

        if (!saved) return null;

        const parsed = JSON.parse(saved);

        if (
            !parsed ||
            !parsed.orderId ||
            !parsed.phone ||
            !parsed.payment
        ) {
            return null;
        }

        return parsed;

    } catch (error) {
        console.error("Could not restore pending order:", error);
        return null;
    }
}

function removePendingOrder() {
    pendingOrder = null;

    try {
        sessionStorage.removeItem(PENDING_ORDER_KEY);
    } catch (error) {
        console.error(error);
    }
}


// =====================================
// 8. PAYMENT REFERENCE FORM
// =====================================


function renderPaymentReferenceForm(order, orderDetails = null) {
    const panel = getPaymentPanel();

    const isVodafone = order.payment === "Vodafone Cash";

    const destination = isVodafone
        ? String(storeSettings?.vodafone_cash_phone || "").trim()
        : String(storeSettings?.instapay_identifier || "").trim();

    const amount = orderDetails?.total;

    const amountAvailable =
        amount !== null &&
        amount !== undefined &&
        Number.isFinite(Number(amount));

    panel.innerHTML = `
        <h3 style="color:#087f5b;font-size:20px;font-weight:900;margin-bottom:12px;">
            ${isVodafone ? "الدفع عبر Vodafone Cash" : "الدفع عبر InstaPay"}
        </h3>

        <p style="font-size:14px;color:#53685d;">
            تم إنشاء طلبك بنجاح. اتبع تعليمات التحويل التالية:
        </p>

        <div style="
            margin:15px 0;padding:15px;background:white;
            border:1px solid #dcece3;border-radius:12px;
        ">
            <p style="font-size:13px;color:#687b70;">
                ${isVodafone ? "رقم محفظة Vodafone Cash" : "رقم InstaPay المسجل للصيدلية"}
            </p>

            <strong dir="ltr" style="
                display:block;font-size:22px;color:#087f5b;
                margin:8px 0;overflow-wrap:anywhere;
            ">
                ${destination ? escapeHTML(destination) : "بيانات التحويل غير متاحة"}
            </strong>

            <p style="font-size:12px;color:#777;">
                ${isVodafone
            ? "حوّل إلى رقم المحفظة الموضح أعلاه."
            : "حوّل إلى رقم الموبايل المسجل على InstaPay الموضح أعلاه."}
            </p>
        </div>

        <div style="
            margin:15px 0;padding:15px;background:#fff;
            border:1px solid #dcece3;border-radius:12px;
        ">
            <p style="font-size:13px;color:#687b70;">المبلغ المطلوب تحويله</p>

            <strong style="display:block;font-size:25px;color:#087f5b;margin-top:5px;">
                ${amountAvailable ? formatPrice(amount) : "تعذر تحميل المبلغ"}
            </strong>
        </div>

        <p style="font-size:13px;color:#53685d;margin-bottom:12px;">
            1. افتح تطبيق ${isVodafone ? "Vodafone Cash" : "InstaPay"}.
            <br>
            2. حوّل المبلغ الموضح إلى بيانات الصيدلية.
            <br>
            3. بعد نجاح التحويل، افتح تفاصيل العملية.
            <br>
            4. انسخ الرقم المرجعي للعملية وضعه في الحقل التالي.
        </p>

        <div style="
            margin:15px 0;padding:12px;
            background:#fff8e8;border-radius:9px;
            color:#94651d;font-size:12px;
        ">
            لا تدخل رقم العملية إلا بعد إتمام التحويل بنجاح.
            تسجيل الرقم لا يعني اعتماد الدفع؛ ستراجعه إدارة الصيدلية.
        </div>

        <p style="font-size:13px;font-weight:800;margin-bottom:7px;">
            رقم الطلب
        </p>

        <strong dir="ltr" style="
            display:block;overflow-wrap:anywhere;margin-bottom:15px;
        ">
            ${escapeHTML(order.orderId)}
        </strong>

        <label for="transactionReference"
            style="display:block;font-size:13px;font-weight:800;margin-bottom:7px;">
            رقم العملية / Transaction ID
        </label>

        <input
            type="text"
            id="transactionReference"
            maxlength="150"
            minlength="3"
            autocomplete="off"
            placeholder="أدخل رقم العملية بعد التحويل"
            ${!amountAvailable || !destination ? "disabled" : ""}
            style="
                width:100%;height:48px;padding:0 12px;
                border:1px solid #dce9e2;border-radius:9px;
                font-family:inherit;font-size:14px;
                direction:ltr;text-align:left;
            "
        >

        <button type="button" id="submitPaymentReference"
            ${!amountAvailable || !destination ? "disabled" : ""}
            style="
                width:100%;height:49px;margin-top:14px;
                border:0;border-radius:9px;
                background:${amountAvailable && destination ? "#087f5b" : "#999"};
                color:white;font-family:inherit;font-size:14px;
                font-weight:800;cursor:${amountAvailable && destination ? "pointer" : "not-allowed"};
            ">
            تسجيل رقم العملية
        </button>

        <div id="paymentReferenceMessage"
            role="status"
            style="margin-top:12px;font-size:13px;line-height:1.8;">
            ${!destination
            ? "بيانات استقبال التحويل غير مسجلة. تواصل مع الصيدلية."
            : !amountAvailable
                ? "تعذر تحميل إجمالي الطلب. أعد تحميل بيانات الطلب قبل التحويل."
                : ""}
        </div>

        ${!amountAvailable ? `
            <button type="button" id="reloadPaymentOrder"
                style="
                    width:100%;height:43px;margin-top:10px;
                    border:1px solid #087f5b;border-radius:9px;
                    background:white;color:#087f5b;
                    font-family:inherit;font-weight:800;cursor:pointer;
                ">
                إعادة تحميل بيانات الطلب
            </button>
        ` : ""}
    `;

    const submitButton = document.getElementById("submitPaymentReference");

    if (submitButton && amountAvailable && destination) {
        submitButton.addEventListener("click", submitPaymentReference);
    }

    const reloadButton = document.getElementById("reloadPaymentOrder");

    if (reloadButton) {
        reloadButton.addEventListener("click", async () => {
            reloadButton.disabled = true;
            reloadButton.textContent = "جاري تحميل البيانات...";

            const details = await getTrustedOrderDetails(
                order.orderId,
                order.phone
            );

            renderPaymentReferenceForm(order, details);
        });
    }

    panel.scrollIntoView({
        behavior: "smooth",
        block: "center"
    });
}


async function submitPaymentReference() {
    if (!pendingOrder || isSubmitting) return;

    const input = document.getElementById("transactionReference");
    const button = document.getElementById("submitPaymentReference");
    const message = document.getElementById("paymentReferenceMessage");

    const reference = input.value.trim();

    if (reference.length < 3 || reference.length > 150) {
        message.style.color = "#b42318";
        message.textContent = "رقم العملية يجب أن يكون بين 3 و150 حرفًا.";
        return;
    }

    const client = window.supabaseClient;

    if (!client) {
        message.style.color = "#b42318";
        message.textContent = "تعذر الاتصال بقاعدة البيانات.";
        return;
    }

    isSubmitting = true;
    button.disabled = true;
    button.textContent = "جاري تسجيل التحويل...";

    try {
        await loadStoreSettings();

        const methods = getPaymentMethods();

        if (!methods[pendingOrder.payment]?.enabled) {
            throw new Error("طريقة الدفع غير متاحة حاليًا.");
        }

        const { data, error } = await client.rpc(
            "submit_payment_reference",
            {
                p_order_id: pendingOrder.orderId,
                p_customer_phone: pendingOrder.phone,
                p_payment_method: pendingOrder.payment,
                p_transaction_reference: reference
            }
        );

        if (error) throw error;

        if (data !== true) {
            throw new Error("لم يتم تأكيد تسجيل رقم العملية.");
        }

        const completedOrder = { ...pendingOrder };

        removePendingOrder();

        window.clearCart();
        renderCheckout();

        const whatsappURL = await buildWhatsAppURL(
            completedOrder.orderId,
            completedOrder
        );

        showOrderSuccess(
            completedOrder.orderId,
            completedOrder.phone,
            "pending_review",
            whatsappURL
        );

        message.style.color = "#087f5b";
        message.textContent =
            "تم تسجيل رقم العملية. التحويل الآن قيد مراجعة الصيدلية.";

        button.remove();

    } catch (error) {
        console.error("Payment submission error:", error);

        message.style.color = "#b42318";
        message.textContent =
            error.message || "تعذر تسجيل رقم العملية. حاول مرة أخرى.";

        button.disabled = false;
        button.textContent = "إعادة محاولة تسجيل رقم العملية";

    } finally {
        isSubmitting = false;
    }
}


// =====================================
// 9. COMPLETE CASH ORDER
// =====================================

async function completeCashOrder(order) {
    removePendingOrder();

    window.clearCart();
    renderCheckout();

    const whatsappURL = await buildWhatsAppURL(
        order.orderId,
        order
    );

    showOrderSuccess(
        order.orderId,
        order.phone,
        "not_required",
        whatsappURL
    );
}


// =====================================
// 10. CREATE ORDER
// =====================================

async function createOrder(form) {
    if (isSubmitting) return;

    const client = window.supabaseClient;
    const submitButton = form.querySelector('button[type="submit"]');

    if (!client) {
        showCheckoutMessage("تعذر الاتصال بقاعدة البيانات.", true);
        return;
    }

    if (
        typeof window.getCart !== "function" ||
        typeof window.clearCart !== "function"
    ) {
        showCheckoutMessage("نظام السلة غير متاح حاليًا.", true);
        return;
    }

    const cart = window.getCart();

    if (!Array.isArray(cart) || cart.length === 0) {
        showCheckoutMessage("السلة فارغة.", true);
        return;
    }

    const name =
        document.getElementById("customerName")?.value.trim() || "";

    const phone =
        document.getElementById("customerPhone")?.value.trim() || "";

    const address =
        document.getElementById("customerAddress")?.value.trim() || "";

    const notes =
        document.getElementById("orderNotes")?.value.trim() || "";

    const paymentInput = document.querySelector(
        'input[name="payment"]:checked'
    );

    const payment = paymentInput?.value;

    if (name.length < 2 || name.length > 100) {
        showCheckoutMessage("من فضلك أدخل اسمًا صحيحًا.", true);
        return;
    }

    if (!isValidEgyptianPhone(phone)) {
        showCheckoutMessage("رقم الموبايل غير صحيح.", true);
        return;
    }

    if (address.length < 5 || address.length > 500) {
        showCheckoutMessage("من فضلك أدخل عنوانًا صحيحًا.", true);
        return;
    }

    if (notes.length > 500) {
        showCheckoutMessage("الملاحظات طويلة جدًا.", true);
        return;
    }

    if (!payment) {
        showCheckoutMessage("اختر طريقة دفع متاحة.", true);
        return;
    }

    if (!isValidPharmacyWhatsApp(PHARMACY_WHATSAPP)) {
        showCheckoutMessage("رقم WhatsApp الخاص بالصيدلية غير مضبوط.", true);
        return;
    }

    let orderItems;

    try {
        orderItems = prepareOrderItems(cart);

    } catch (error) {
        showCheckoutMessage(error.message, true);
        return;
    }

    isSubmitting = true;

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "جاري تسجيل الطلب...";
    }

    clearCheckoutMessage();

    try {
        await loadStoreSettings();

        const methods = getPaymentMethods();

        if (!methods[payment]?.enabled) {
            throw new Error("طريقة الدفع المختارة غير متاحة حاليًا.");
        }

        const { data: orderId, error } = await client.rpc(
            "create_customer_order",
            {
                p_customer_name: name,
                p_customer_phone: phone,
                p_customer_address: address,
                p_notes: notes,
                p_payment_method: payment,
                p_items: orderItems
            }
        );

        if (error) throw error;

        if (!orderId) {
            throw new Error("لم يتم استلام رقم الطلب من قاعدة البيانات.");
        }
        // حفظ بيانات تتبع الطلب على نفس المتصفح
        saveTrackedOrder(orderId, phone);
        const orderData = {
            orderId: String(orderId),
            name,
            phone,
            address,
            notes,
            payment,

            items: cart.map(item => ({
                name: String(item.name || "منتج"),
                unitName: String(item.unit_name || "الوحدة"),
                price: Number(item.price) || 0,
                quantity: Number(item.quantity) || 0
            }))
        };

        if (payment === "الدفع عند الاستلام") {
            await completeCashOrder(orderData);
            return;
        }

        savePendingOrder(orderData);

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "أكمل تسجيل التحويل بالأسفل";
        }

        form.querySelectorAll("input, textarea, select").forEach(input => {
            if (input.name !== "payment") {
                input.disabled = true;
            }
        });

        document.querySelectorAll('input[name="payment"]').forEach(input => {
            input.disabled = true;
        });

        const orderDetails = await getTrustedOrderDetails(
            orderData.orderId,
            orderData.phone
        );

        renderPaymentReferenceForm(orderData, orderDetails);

        showCheckoutMessage(
            "تم إنشاء الطلب. أكمل تسجيل رقم العملية من القسم الظاهر بالأسفل."
        );

    } catch (error) {
        console.error("Checkout Error:", error);

        showCheckoutMessage(
            error.message || "حدث خطأ أثناء تسجيل الطلب.",
            true
        );

    } finally {
        isSubmitting = false;

        if (submitButton && !pendingOrder) {
            submitButton.disabled = false;

            submitButton.innerHTML = `
                <i class="fa-brands fa-whatsapp"></i>
                تأكيد الطلب عبر WhatsApp
            `;
        }
    }
}


// =====================================
// 11. INITIALIZE CHECKOUT
// =====================================

document.addEventListener("DOMContentLoaded", async () => {
    renderCheckout();

    const form = document.getElementById("checkoutForm");

    if (!form) {
        console.error("checkoutForm not found.");
        return;
    }

    const submitButton = form.querySelector('button[type="submit"]');

    try {
        await loadStoreSettings();

    } catch (error) {
        console.error(error);

        showCheckoutMessage(
            error.message || "تعذر تحميل إعدادات المتجر.",
            true
        );

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "تعذر تحميل إعدادات الدفع";
        }

        return;
    }

    const savedOrder = loadPendingOrder();

    if (savedOrder) {
        pendingOrder = savedOrder;

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "لديك طلب ينتظر تسجيل التحويل";
        }

        form.querySelectorAll("input, textarea, select").forEach(input => {
            if (input.name !== "payment") {
                input.disabled = true;
            }
        });

        document.querySelectorAll('input[name="payment"]').forEach(input => {
            input.disabled = true;
        });

        const savedOrderDetails = await getTrustedOrderDetails(
            savedOrder.orderId,
            savedOrder.phone
        );

        renderPaymentReferenceForm(savedOrder, savedOrderDetails);

        showCheckoutMessage(
            "لديك طلب سابق لم يكتمل تسجيل تحويله. أكمل تسجيل رقم العملية بدل إنشاء طلب جديد."
        );
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();

        if (pendingOrder) {
            showCheckoutMessage(
                "أكمل تسجيل رقم العملية للطلب الحالي أولًا.",
                true
            );
            return;
        }

        await createOrder(form);
    });
});
