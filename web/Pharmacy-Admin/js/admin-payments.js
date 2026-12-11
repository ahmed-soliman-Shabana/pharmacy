
// =====================================
// DR RANA PHARMACY
// ADMIN PAYMENT REVIEW
// =====================================

document.addEventListener("DOMContentLoaded", async () => {

    const client = window.supabaseClient;

    const list = document.getElementById("paymentReviewList");
    const refreshButton = document.getElementById("refreshPayments");
    const messageBox = document.getElementById("paymentsMessage");

    if (!list || !client) return;

    let isAdmin = false;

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

        if (Number.isNaN(date.getTime())) return "غير محدد";

        return date.toLocaleString("ar-EG", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    }

    function paymentLabel(method) {
        const labels = {
            vodafone_cash: "Vodafone Cash",
            instapay: "InstaPay"
        };

        return labels[method] || method || "غير محدد";
    }

    function showMessage(message, type = "success") {
        messageBox.textContent = message;
        messageBox.className = `page-message ${type}`;
    }

    function hideMessage() {
        messageBox.textContent = "";
        messageBox.className = "page-message";
    }

    // =====================================
    // ADMIN AUTH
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
            window.location.href = "login.html";
            return false;
        }

        return true;
    }

    // =====================================
    // LOAD PAYMENT SUBMISSIONS
    // =====================================

    async function loadPayments() {

        if (!isAdmin) return;

        hideMessage();

        list.innerHTML = `
            <div class="loading-state">
                <i class="fa-solid fa-spinner fa-spin"></i>
                <p>جاري تحميل التحويلات...</p>
            </div>
        `;

        refreshButton.disabled = true;

        try {

            const { data: submissions, error } = await client
                .from("payment_submissions")
                .select("*")
                .eq("review_status", "pending")
                .order("created_at", { ascending: false });

            if (error) throw error;

            if (!submissions || submissions.length === 0) {

                list.innerHTML = `
                    <div class="empty-state">
                        <i class="fa-solid fa-circle-check"></i>
                        <p>لا توجد تحويلات تحتاج إلى مراجعة حاليًا.</p>
                    </div>
                `;

                return;
            }

            const orderIds = [
                ...new Set(submissions.map(item => item.order_id))
            ];

            const { data: orders, error: ordersError } = await client
                .from("orders")
                .select("id,customer_name,customer_phone,total,payment_method,created_at")
                .in("id", orderIds);

            if (ordersError) throw ordersError;

            const ordersMap = new Map(
                (orders || []).map(order => [order.id, order])
            );

            renderPayments(submissions, ordersMap);

        } catch (error) {

            console.error("Load Payments Error:", error);

            list.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-triangle-exclamation"></i>
                    <p>تعذر تحميل التحويلات.</p>
                    <p>${escapeHTML(error.message)}</p>
                </div>
            `;

        } finally {

            refreshButton.disabled = false;

        }
    }

    // =====================================
    // RENDER PAYMENTS
    // =====================================

    function renderPayments(submissions, ordersMap) {

        list.innerHTML = submissions.map(submission => {

            const order = ordersMap.get(submission.order_id);

            return `
                <article
                    class="payment-review-card"
                    data-submission-id="${escapeHTML(submission.id)}"
                >

                    <h3>
                        طلب رقم:
                        ${escapeHTML(submission.order_id)}
                    </h3>

                    <div class="payment-review-details">

                        <div>
                            <span>اسم العميل</span>
                            <strong>
                                ${escapeHTML(order?.customer_name || "غير متاح")}
                            </strong>
                        </div>

                        <div>
                            <span>رقم الهاتف</span>
                            <strong dir="ltr">
                                ${escapeHTML(order?.customer_phone || "غير متاح")}
                            </strong>
                        </div>

                        <div>
                            <span>قيمة الطلب</span>
                            <strong>
                                ${order ? formatPrice(order.total) : "غير متاح"}
                            </strong>
                        </div>

                        <div>
                            <span>طريقة الدفع</span>
                            <strong>
                                ${escapeHTML(paymentLabel(submission.payment_method))}
                            </strong>
                        </div>

                        <div>
                            <span>رقم العملية المرسل</span>
                            <strong class="payment-reference">
                                ${escapeHTML(submission.transaction_reference)}
                            </strong>
                        </div>

                        <div>
                            <span>تاريخ إرسال البيانات</span>
                            <strong>
                                ${escapeHTML(formatDate(submission.created_at))}
                            </strong>
                        </div>

                    </div>

                    <div style="margin-top:12px">
                        <span class="payment-status-pending">
                            في انتظار مراجعة الإدارة
                        </span>
                    </div>

                    <div class="payment-review-actions">

                        <button
                            type="button"
                            class="payment-approve"
                            data-payment-decision="approved"
                        >
                            <i class="fa-solid fa-check"></i>
                            تأكيد استلام التحويل
                        </button>

                        <button
                            type="button"
                            class="payment-reject"
                            data-payment-decision="rejected"
                        >
                            <i class="fa-solid fa-xmark"></i>
                            رفض التحويل
                        </button>

                    </div>

                </article>
            `;

        }).join("");
    }

    // =====================================
    // REVIEW PAYMENT
    // =====================================

    async function reviewPayment(submissionId, decision, button) {

        const isApproved = decision === "approved";

        const confirmation = window.confirm(
            isApproved
                ? "هل تحققت من وصول المبلغ بالفعل وتريد تأكيد الدفع؟"
                : "هل تريد رفض بيانات التحويل؟"
        );

        if (!confirmation) return;

        const card = button.closest("[data-submission-id]");

        const buttons = card.querySelectorAll("button");

        buttons.forEach(item => item.disabled = true);

        const originalText = button.textContent;
        button.textContent = "جاري الحفظ...";

        try {

            const { error } = await client.rpc(
                "review_payment_submission",
                {
                    p_submission_id: submissionId,
                    p_decision: decision
                }
            );

            if (error) throw error;

            showMessage(
                isApproved
                    ? "تم اعتماد التحويل وتحديث حالة الدفع."
                    : "تم رفض التحويل وتحديث حالة الدفع.",
                "success"
            );

            await loadPayments();

        } catch (error) {

            console.error("Review Payment Error:", error);

            showMessage(
                "تعذر تحديث التحويل: " + error.message,
                "error"
            );

            buttons.forEach(item => item.disabled = false);
            button.textContent = originalText;
        }
    }

    // =====================================
    // EVENTS
    // =====================================

    refreshButton.addEventListener("click", loadPayments);

    list.addEventListener("click", event => {

        const button = event.target.closest("[data-payment-decision]");

        if (!button) return;

        const card = button.closest("[data-submission-id]");

        if (!card) return;

        reviewPayment(
            card.dataset.submissionId,
            button.dataset.paymentDecision,
            button
        );
    });

    // =====================================
    // INITIALIZATION
    // =====================================

    isAdmin = await checkAdmin();

    if (!isAdmin) return;

    await loadPayments();

});
