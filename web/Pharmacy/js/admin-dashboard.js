
// =====================================
// DR RANA PHARMACY - ADMIN DASHBOARD
// PRODUCTS + STORE STATISTICS + SALES ANALYSIS
// =====================================

document.addEventListener("DOMContentLoaded", async () => {

    const client = window.supabaseClient;

    const pageLoader = document.getElementById("pageLoader");
    const dashboardContent = document.getElementById("dashboardContent");
    const adminEmail = document.getElementById("adminEmail");
    const logoutButton = document.getElementById("logoutButton");

    const productsCount = document.getElementById("productsCount");
    const deliveredOrdersCount = document.getElementById("deliveredOrdersCount");
    const cancelledOrdersCount = document.getElementById("cancelledOrdersCount");
    const salesTotal = document.getElementById("salesTotal");
    const visitsCount = document.getElementById("visitsCount");

    // =====================================
    // GENERAL HELPERS
    // =====================================

    function showError(message) {
        const errorElement = document.getElementById("dashboardError");

        if (errorElement) {
            errorElement.textContent = message;
            errorElement.hidden = false;
        }
    }

    function finishLoading() {
        if (pageLoader) pageLoader.hidden = true;
        if (dashboardContent) dashboardContent.hidden = false;
    }

    // تنسيق المبالغ بالجنيه المصري
    function formatMoney(amount) {
        return new Intl.NumberFormat("ar-EG", {
            style: "currency",
            currency: "EGP",
            minimumFractionDigits: 2
        }).format(Number(amount) || 0);
    }

    // تنسيق الأرقام
    function formatNumber(number) {
        return Number(number || 0).toLocaleString("ar-EG");
    }

    // =====================================
    // SALES ANALYSIS
    // =====================================

    function showSalesError(message) {
        const errorElement = document.getElementById("salesAnalysisError");

        if (errorElement) {
            errorElement.textContent =
                "تعذر تحميل تحليل المبيعات: " + message;

            errorElement.hidden = false;
        }
    }

    function displaySalesPeriod(period) {

        const periodKey = period.period_key;

        const elements = {
            daily: {
                current: "dailyCurrentSales",
                previous: "dailyPreviousSales",
                change: "dailyChange",
                orders: "dailyOrders"
            },

            weekly: {
                current: "weeklyCurrentSales",
                previous: "weeklyPreviousSales",
                change: "weeklyChange",
                orders: "weeklyOrders"
            },

            monthly: {
                current: "monthlyCurrentSales",
                previous: "monthlyPreviousSales",
                change: "monthlyChange",
                orders: "monthlyOrders"
            },

            yearly: {
                current: "yearlyCurrentSales",
                previous: "yearlyPreviousSales",
                change: "yearlyChange",
                orders: "yearlyOrders"
            }
        };

        const ids = elements[periodKey];

        if (!ids) return;

        const currentElement = document.getElementById(ids.current);
        const previousElement = document.getElementById(ids.previous);
        const changeElement = document.getElementById(ids.change);
        const ordersElement = document.getElementById(ids.orders);

        const currentSales = Number(period.current_sales || 0);
        const previousSales = Number(period.previous_sales || 0);

        const currentOrders = Number(period.current_orders || 0);
        const previousOrders = Number(period.previous_orders || 0);

        // المبيعات الحالية
        if (currentElement) {
            currentElement.textContent = formatMoney(currentSales);
        }

        // مبيعات الفترة السابقة
        if (previousElement) {
            previousElement.textContent = formatMoney(previousSales);
        }

        // =====================================
        // DISPLAY CHANGE STATUS
        // =====================================

        if (changeElement) {

            changeElement.className = "sales-change";

            switch (period.comparison_status) {

                case "increase": {
                    const percentage = Number(period.change_percent || 0);

                    changeElement.classList.add("increase");

                    changeElement.innerHTML =
                        '<i class="fa-solid fa-arrow-trend-up"></i>' +
                        " زيادة " +
                        formatNumber(percentage) +
                        "%";

                    break;
                }

                case "decrease": {
                    const percentage = Math.abs(
                        Number(period.change_percent || 0)
                    );

                    changeElement.classList.add("decrease");

                    changeElement.innerHTML =
                        '<i class="fa-solid fa-arrow-trend-down"></i>' +
                        " انخفاض " +
                        formatNumber(percentage) +
                        "%";

                    break;
                }

                case "unchanged":

                    changeElement.classList.add("unchanged");

                    changeElement.innerHTML =
                        '<i class="fa-solid fa-equals"></i>' +
                        " دون تغيير";

                    break;

                case "new_sales":

                    changeElement.classList.add("increase");

                    changeElement.innerHTML =
                        '<i class="fa-solid fa-circle-plus"></i>' +
                        " مبيعات جديدة";

                    break;

                case "no_sales":

                    changeElement.classList.add("unchanged");

                    changeElement.innerHTML =
                        '<i class="fa-solid fa-minus"></i>' +
                        " لا توجد مبيعات في الفترتين";

                    break;

                default:

                    changeElement.classList.add("unchanged");

                    changeElement.textContent =
                        "لا تتوفر بيانات المقارنة";
            }
        }

        // =====================================
        // DISPLAY ORDERS COUNT
        // =====================================

        if (ordersElement) {

            ordersElement.textContent =
                formatNumber(currentOrders) +
                " طلب حاليًا · " +
                formatNumber(previousOrders) +
                " في الفترة السابقة";
        }
    }

    async function loadSalesAnalysis() {

        const { data, error } = await client.rpc(
            "get_sales_period_comparison"
        );

        if (error) {
            throw error;
        }

        if (!Array.isArray(data)) {
            throw new Error("بيانات تحليل المبيعات غير صالحة.");
        }

        const expectedPeriods = [
            "daily",
            "weekly",
            "monthly",
            "yearly"
        ];

        expectedPeriods.forEach(periodKey => {

            const period = data.find(
                item => item.period_key === periodKey
            );

            if (period) {
                displaySalesPeriod(period);
            }

        });
    }

    // =====================================
    // MAIN DASHBOARD
    // =====================================

    try {

        // =====================================
        // 1. CHECK SUPABASE CONNECTION
        // =====================================

        if (!client) {
            throw new Error("تعذر الاتصال بقاعدة البيانات.");
        }

        // =====================================
        // 2. CHECK CURRENT SESSION
        // =====================================

        const { data: sessionData, error: sessionError } =
            await client.auth.getSession();

        if (sessionError) throw sessionError;

        const session = sessionData.session;

        if (!session) {
            window.location.replace("login.html");
            return;
        }

        // =====================================
        // 3. VERIFY ADMIN ROLE
        // =====================================

        const { data: role, error: roleError } = await client
            .from("user_roles")
            .select("role")
            .eq("user_id", session.user.id)
            .maybeSingle();

        if (roleError) throw roleError;

        if (!role || role.role !== "admin") {
            await client.auth.signOut();
            window.location.replace("login.html");
            return;
        }

        // =====================================
        // 4. SHOW ADMIN EMAIL
        // =====================================

        if (adminEmail) {
            adminEmail.textContent =
                session.user.email || "مدير الصيدلية";
        }

        // =====================================
        // 5. GET ACTIVE PRODUCTS COUNT
        // =====================================

        const { count, error: productsError } = await client
            .from("products")
            .select("*", {
                count: "exact",
                head: true
            })
            .eq("is_active", true);

        if (productsError) throw productsError;

        if (productsCount) {
            productsCount.textContent = formatNumber(count);
        }

        // =====================================
        // 6. GET STORE STATISTICS
        // =====================================

        const { data: stats, error: statsError } = await client
            .from("store_statistics")
            .select(`
                delivered_orders,
                cancelled_orders,
                completed_sales_total,
                total_visits
            `)
            .eq("id", 1)
            .single();

        if (statsError) throw statsError;

        // =====================================
        // 7. DISPLAY GENERAL STATISTICS
        // =====================================

        if (deliveredOrdersCount) {
            deliveredOrdersCount.textContent =
                formatNumber(stats.delivered_orders);
        }

        if (cancelledOrdersCount) {
            cancelledOrdersCount.textContent =
                formatNumber(stats.cancelled_orders);
        }

        if (salesTotal) {
            salesTotal.textContent =
                formatMoney(stats.completed_sales_total);
        }

        if (visitsCount) {
            visitsCount.textContent =
                formatNumber(stats.total_visits);
        }

        // =====================================
        // 8. FINISH MAIN DASHBOARD LOADING
        // =====================================

        finishLoading();

        // =====================================
        // 9. LOAD SALES ANALYSIS
        // =====================================

        try {

            await loadSalesAnalysis();

        } catch (salesError) {

            console.error("Sales analysis error:", salesError);

            showSalesError(
                salesError.message || "حدث خطأ غير معروف."
            );

        }

    } catch (error) {

        console.error("Dashboard error:", error);

        if (pageLoader) pageLoader.hidden = true;

        if (dashboardContent) {
            dashboardContent.hidden = false;
        }

        showError(
            "حصلت مشكلة أثناء تحميل البيانات: " +
            (error.message || "خطأ غير معروف")
        );

    }

    // =====================================
    // 10. LOGOUT
    // =====================================

    if (logoutButton && client) {

        logoutButton.addEventListener("click", async () => {

            const confirmed = confirm(
                "هل أنت متأكد أنك تريد تسجيل الخروج؟"
            );

            if (!confirmed) return;

            logoutButton.disabled = true;

            const { error } = await client.auth.signOut();

            if (error) {

                console.error("Logout error:", error);

                alert("تعذر تسجيل الخروج. حاول مرة أخرى.");

                logoutButton.disabled = false;

                return;
            }

            window.location.replace("login.html");

        });

    }

});
