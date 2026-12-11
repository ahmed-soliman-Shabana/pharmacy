
// =====================================
// DR RANA PHARMACY - ADMIN AUTHENTICATION
// LOGIN + PASSWORD RECOVERY
// =====================================

document.addEventListener("DOMContentLoaded", () => {

    const loginForm = document.getElementById("adminLoginForm");
    const emailInput = document.getElementById("adminEmail");
    const passwordInput = document.getElementById("adminPassword");
    const message = document.getElementById("loginMessage");
    const loginButton = document.getElementById("loginButton");
    const forgotButton = document.getElementById("forgotPasswordButton");

    if (!loginForm) return;

    const client = window.supabaseClient;

    if (!client) {
        message.textContent = "تعذر الاتصال بقاعدة البيانات.";
        message.className = "login-message error";
        return;
    }

    function showMessage(text, type = "error") {
        message.textContent = text;
        message.className = `login-message ${type}`;
    }

    // =====================================
    // ADMIN LOGIN
    // =====================================

    loginForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {
            showMessage("من فضلك أدخل البريد الإلكتروني وكلمة المرور.");
            return;
        }

        loginButton.disabled = true;
        loginButton.textContent = "جاري تسجيل الدخول...";
        message.textContent = "";

        try {

            const { data, error } = await client.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            const user = data.user;

            const { data: role, error: roleError } = await client
                .from("user_roles")
                .select("role")
                .eq("user_id", user.id)
                .maybeSingle();

            if (roleError) throw roleError;

            if (!role || role.role !== "admin") {

                await client.auth.signOut();

                throw new Error(
                    "هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة."
                );
            }

            showMessage("تم تسجيل الدخول بنجاح.", "success");

            window.location.href = "dashboard.html";

        } catch (error) {

            console.error("Admin login error:", error);

            showMessage(
                error.message === "Invalid login credentials"
                    ? "البريد الإلكتروني أو كلمة المرور غير صحيحة."
                    : error.message
            );

        } finally {

            loginButton.disabled = false;
            loginButton.textContent = "تسجيل الدخول";

        }

    });

    // =====================================
    // FORGOT PASSWORD
    // =====================================

    if (forgotButton) {

        forgotButton.addEventListener("click", async () => {

            const email = emailInput.value.trim();

            if (!email) {
                showMessage(
                    "اكتب البريد الإلكتروني أولاً ثم اضغط نسيت كلمة المرور."
                );

                emailInput.focus();
                return;
            }

            forgotButton.disabled = true;
            forgotButton.textContent = "جاري إرسال رابط الاستعادة...";

            try {

                const { error } = await client.auth.resetPasswordForEmail(
                    email,
                    {
                        redirectTo:
                            "http://127.0.0.1:5500/pages/admin/reset-password.html"
                    }
                );

                if (error) throw error;

                showMessage(
                    "إذا كان البريد مسجلاً، ستصلك رسالة تحتوي على رابط استعادة كلمة المرور. افحص صندوق الوارد والرسائل غير المرغوب فيها.",
                    "success"
                );

            } catch (error) {

                console.error("Password recovery error:", error);

                showMessage(
                    error.message || "تعذر إرسال رابط استعادة كلمة المرور."
                );

            } finally {

                forgotButton.disabled = false;
                forgotButton.textContent = "نسيت كلمة المرور؟";

            }

        });

    }

});
