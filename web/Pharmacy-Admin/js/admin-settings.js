
document.addEventListener("DOMContentLoaded", async () => {
    const client = window.supabaseClient;

    // =====================================
    // عناصر الصفحة
    // =====================================

    const loader = document.getElementById("pageLoader");
    const sidebar = document.getElementById("sidebar");
    const content = document.getElementById("settingsContent");

    const saveButton = document.getElementById("saveSettings");
    const saveStatus = document.getElementById("saveStatus");

    const fields = {
        deliveryFee: document.getElementById("deliveryFee"),
        freeDelivery: document.getElementById("freeDelivery"),
        cashEnabled: document.getElementById("cashEnabled"),
        vodafoneEnabled: document.getElementById("vodafoneEnabled"),
        instapayEnabled: document.getElementById("instapayEnabled"),
        vodafonePhone: document.getElementById("vodafonePhone"),
        instapayIdentifier: document.getElementById("instapayIdentifier")
    };

    // عناصر حساب المدير
    const currentAdminEmail = document.getElementById("currentAdminEmail");
    const newAdminEmail = document.getElementById("newAdminEmail");
    const emailCurrentPassword = document.getElementById("emailCurrentPassword");
    const changeAdminEmailButton = document.getElementById("changeAdminEmailButton");
    const emailChangeStatus = document.getElementById("emailChangeStatus");

    const passwordCurrent = document.getElementById("passwordCurrent");
    const newAdminPassword = document.getElementById("newAdminPassword");
    const confirmAdminPassword = document.getElementById("confirmAdminPassword");
    const changeAdminPasswordButton = document.getElementById("changeAdminPasswordButton");
    const passwordChangeStatus = document.getElementById("passwordChangeStatus");

    let adminUser = null;

    // =====================================
    // أدوات مساعدة
    // =====================================

    function showError(message) {
        if (loader) loader.hidden = true;
        alert(message);
    }

    function showStatus(element, message, type = "") {
        if (!element) return;

        element.textContent = message;
        element.className = `status ${type}`;
    }

    function setButtonLoading(button, loading, normalText) {
        if (!button) return;

        button.disabled = loading;
        button.innerHTML = loading
            ? '<i class="fa-solid fa-spinner fa-spin"></i> جاري التنفيذ...'
            : normalText;
    }

    function showPage() {
        if (loader) loader.hidden = true;
        if (sidebar) sidebar.hidden = false;
        if (content) content.hidden = false;
    }

    // =====================================
    // التحقق من اتصال Supabase
    // =====================================

    if (!client) {
        showError("تعذر الاتصال بقاعدة البيانات. راجع ملف supabase.js.");
        return;
    }

    // التأكد من وجود عناصر إعدادات المتجر الأساسية
    const missingFields = Object.entries(fields)
        .filter(([, element]) => !element)
        .map(([name]) => name);

    if (!saveButton || missingFields.length > 0) {
        console.error("Missing settings elements:", missingFields);
        showError("بعض عناصر صفحة الإعدادات غير موجودة. راجع IDs في settings.html.");
        return;
    }

    // =====================================
    // التحقق من جلسة المدير
    // =====================================

    try {
        const { data: sessionData, error: sessionError } =
            await client.auth.getSession();

        if (sessionError || !sessionData.session) {
            window.location.href = "login.html";
            return;
        }

        adminUser = sessionData.session.user;

        // =====================================
        // التحقق من صلاحية المدير
        // =====================================

        const { data: roleData, error: roleError } = await client
            .from("user_roles")
            .select("role")
            .eq("user_id", adminUser.id)
            .maybeSingle();

        if (roleError || roleData?.role !== "admin") {
            showError("ليس لديك صلاحية الوصول إلى إعدادات المتجر.");
            await client.auth.signOut();
            window.location.href = "login.html";
            return;
        }

        // =====================================
        // تحميل بيانات حساب المدير
        // =====================================

        async function loadAdminAccount() {
            const { data, error } = await client.auth.getUser();

            if (error || !data.user) {
                showStatus(
                    emailChangeStatus,
                    "تعذر تحميل بيانات الحساب.",
                    "error"
                );
                return;
            }

            adminUser = data.user;

            if (currentAdminEmail) {
                currentAdminEmail.value = adminUser.email || "";
            }
        }

        // =====================================
        // تحميل إعدادات المتجر
        // =====================================

        async function loadSettings() {
            const { data, error } = await client
                .from("store_settings")
                .select("*")
                .eq("id", 1)
                .single();

            if (error) {
                console.error("Load Settings Error:", error);
                showError("تعذر تحميل إعدادات المتجر: " + error.message);
                return;
            }

            fields.deliveryFee.value = data.delivery_fee ?? 0;
            fields.freeDelivery.checked = data.free_delivery ?? false;

            fields.cashEnabled.checked = data.cash_enabled ?? false;
            fields.vodafoneEnabled.checked =
                data.vodafone_cash_enabled ?? false;
            fields.instapayEnabled.checked =
                data.instapay_enabled ?? false;

            fields.vodafonePhone.value =
                data.vodafone_cash_phone ?? "";

            fields.instapayIdentifier.value =
                data.instapay_identifier ?? "";

            await loadAdminAccount();

            showPage();
        }

        // =====================================
        // حفظ إعدادات المتجر
        // =====================================

        async function saveSettings() {
            const deliveryFee = Number(fields.deliveryFee.value);

            if (
                fields.deliveryFee.value.trim() === "" ||
                !Number.isFinite(deliveryFee) ||
                deliveryFee < 0
            ) {
                showStatus(saveStatus, "أدخل رسوم توصيل صحيحة.", "error");
                fields.deliveryFee.focus();
                return;
            }

            const vodafonePhone = fields.vodafonePhone.value.trim();
            const instapayIdentifier =
                fields.instapayIdentifier.value.trim();

            if (fields.vodafoneEnabled.checked && !vodafonePhone) {
                showStatus(
                    saveStatus,
                    "أدخل رقم محفظة Vodafone Cash أو أوقف الوسيلة.",
                    "error"
                );
                fields.vodafonePhone.focus();
                return;
            }

            if (fields.instapayEnabled.checked && !instapayIdentifier) {
                showStatus(
                    saveStatus,
                    "أدخل بيانات InstaPay أو أوقف الوسيلة.",
                    "error"
                );
                fields.instapayIdentifier.focus();
                return;
            }

            const settings = {
                delivery_fee: deliveryFee,
                free_delivery: fields.freeDelivery.checked,

                cash_enabled: fields.cashEnabled.checked,
                vodafone_cash_enabled: fields.vodafoneEnabled.checked,
                instapay_enabled: fields.instapayEnabled.checked,

                vodafone_cash_phone: vodafonePhone || null,
                instapay_identifier: instapayIdentifier || null,

                updated_at: new Date().toISOString()
            };

            saveButton.disabled = true;
            showStatus(saveStatus, "جاري حفظ الإعدادات...");

            try {
                const { error } = await client
                    .from("store_settings")
                    .update(settings)
                    .eq("id", 1);

                if (error) throw error;

                showStatus(
                    saveStatus,
                    "تم حفظ الإعدادات بنجاح.",
                    "success"
                );

            } catch (error) {
                console.error("Save Settings Error:", error);

                showStatus(
                    saveStatus,
                    "فشل حفظ الإعدادات: " + error.message,
                    "error"
                );

            } finally {
                saveButton.disabled = false;
            }
        }

        saveButton.addEventListener("click", saveSettings);

        // =====================================
        // إعادة التحقق من كلمة المرور الحالية
        // =====================================

        async function verifyCurrentPassword(password) {
            const { data: userData, error: userError } =
                await client.auth.getUser();

            if (userError || !userData.user?.email) {
                throw new Error("تعذر التحقق من بيانات حساب المدير.");
            }

            const { error } = await client.auth.signInWithPassword({
                email: userData.user.email,
                password
            });

            if (error) {
                throw new Error("كلمة المرور الحالية غير صحيحة.");
            }

            return userData.user;
        }

        // =====================================
        // تغيير البريد الإلكتروني
        // =====================================

        if (
            changeAdminEmailButton &&
            newAdminEmail &&
            emailCurrentPassword
        ) {
            changeAdminEmailButton.addEventListener(
                "click",
                async () => {
                    const email = newAdminEmail.value.trim();
                    const currentPassword =
                        emailCurrentPassword.value;

                    showStatus(emailChangeStatus, "");

                    if (!email || !email.includes("@")) {
                        showStatus(
                            emailChangeStatus,
                            "أدخل بريدًا إلكترونيًا صحيحًا.",
                            "error"
                        );
                        newAdminEmail.focus();
                        return;
                    }

                    if (
                        email.toLowerCase() ===
                        (adminUser.email || "").toLowerCase()
                    ) {
                        showStatus(
                            emailChangeStatus,
                            "هذا هو بريدك الحالي بالفعل.",
                            "error"
                        );
                        return;
                    }

                    if (!currentPassword) {
                        showStatus(
                            emailChangeStatus,
                            "أدخل كلمة المرور الحالية للتأكيد.",
                            "error"
                        );
                        emailCurrentPassword.focus();
                        return;
                    }

                    const normalText =
                        '<i class="fa-solid fa-envelope"></i> طلب تغيير البريد الإلكتروني';

                    setButtonLoading(
                        changeAdminEmailButton,
                        true,
                        normalText
                    );

                    try {
                        await verifyCurrentPassword(currentPassword);

                        const { error } = await client.auth.updateUser(
                            { email },
                            {
                                emailRedirectTo: "http://127.0.0.1:5500/pages/admin/settings.html"
                            }
                        );

                        if (error) throw error;

                        showStatus(
                            emailChangeStatus,
                            "تم إرسال طلب تغيير البريد. افتح رسالة التأكيد المرسلة إلى البريد الجديد واتبع الرابط لإتمام التغيير.",
                            "success"
                        );

                        newAdminEmail.value = "";
                        emailCurrentPassword.value = "";

                    } catch (error) {
                        console.error("Email Change Error:", error);

                        showStatus(
                            emailChangeStatus,
                            error.message ||
                            "تعذر إرسال طلب تغيير البريد الإلكتروني.",
                            "error"
                        );

                    } finally {
                        setButtonLoading(
                            changeAdminEmailButton,
                            false,
                            normalText
                        );
                    }
                }
            );
        } else {
            console.warn(
                "قسم تغيير البريد غير موجود في settings.html."
            );
        }

        // =====================================
        // تغيير كلمة المرور
        // =====================================

        if (
            changeAdminPasswordButton &&
            passwordCurrent &&
            newAdminPassword &&
            confirmAdminPassword
        ) {
            changeAdminPasswordButton.addEventListener(
                "click",
                async () => {
                    const currentPassword = passwordCurrent.value;
                    const newPassword = newAdminPassword.value;
                    const confirmPassword =
                        confirmAdminPassword.value;

                    showStatus(passwordChangeStatus, "");

                    if (
                        !currentPassword ||
                        !newPassword ||
                        !confirmPassword
                    ) {
                        showStatus(
                            passwordChangeStatus,
                            "من فضلك املأ جميع حقول كلمة المرور.",
                            "error"
                        );
                        return;
                    }

                    if (newPassword.length < 8) {
                        showStatus(
                            passwordChangeStatus,
                            "كلمة المرور الجديدة يجب ألا تقل عن 8 أحرف.",
                            "error"
                        );
                        newAdminPassword.focus();
                        return;
                    }

                    if (newPassword !== confirmPassword) {
                        showStatus(
                            passwordChangeStatus,
                            "كلمتا المرور الجديدتان غير متطابقتين.",
                            "error"
                        );
                        confirmAdminPassword.focus();
                        return;
                    }

                    if (currentPassword === newPassword) {
                        showStatus(
                            passwordChangeStatus,
                            "اختر كلمة مرور مختلفة عن الحالية.",
                            "error"
                        );
                        return;
                    }

                    const normalText =
                        '<i class="fa-solid fa-key"></i> تغيير كلمة المرور';

                    setButtonLoading(
                        changeAdminPasswordButton,
                        true,
                        normalText
                    );

                    try {
                        await verifyCurrentPassword(currentPassword);

                        const { error } = await client.auth.updateUser({
                            password: newPassword
                        });

                        if (error) throw error;

                        showStatus(
                            passwordChangeStatus,
                            "تم تغيير كلمة المرور بنجاح.",
                            "success"
                        );

                        passwordCurrent.value = "";
                        newAdminPassword.value = "";
                        confirmAdminPassword.value = "";

                    } catch (error) {
                        console.error("Password Change Error:", error);

                        showStatus(
                            passwordChangeStatus,
                            error.message || "تعذر تغيير كلمة المرور.",
                            "error"
                        );

                    } finally {
                        setButtonLoading(
                            changeAdminPasswordButton,
                            false,
                            normalText
                        );
                    }
                }
            );
        } else {
            console.warn(
                "قسم تغيير كلمة المرور غير موجود في settings.html."
            );
        }

        // =====================================
        // تشغيل الصفحة
        // =====================================

        await loadSettings();

    } catch (error) {
        console.error("Admin Settings Initialization Error:", error);

        showError(
            "حدث خطأ أثناء تحميل إعدادات المدير: " + error.message
        );
    }
});
