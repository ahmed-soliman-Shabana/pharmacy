
document.addEventListener("DOMContentLoaded", async () => {

    const client = window.supabaseClient;

    const form = document.getElementById("resetPasswordForm");
    const passwordInput = document.getElementById("newPassword");
    const confirmInput = document.getElementById("confirmPassword");
    const button = document.getElementById("resetButton");
    const message = document.getElementById("resetMessage");

    if (!client || !form) return;

    function showMessage(text, type = "error") {
        message.textContent = text;
        message.className = `message ${type}`;
    }

    button.disabled = true;
    button.textContent = "جاري التحقق...";

    try {

        const { data, error } = await client.auth.getSession();

        if (error) throw error;

        const session = data.session;

        if (!session) {
            throw new Error(
                "رابط استعادة كلمة المرور غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا."
            );
        }

        // التأكد من أن المستخدم الحالي مدير
        const { data: role, error: roleError } = await client
            .from("user_roles")
            .select("role")
            .eq("user_id", session.user.id)
            .maybeSingle();

        if (roleError) throw roleError;

        if (!role || role.role !== "admin") {
            await client.auth.signOut();

            throw new Error(
                "هذا الحساب غير مصرح له بتغيير كلمة مرور الإدارة."
            );
        }

        button.disabled = false;
        button.textContent = "حفظ كلمة المرور الجديدة";

    } catch (error) {

        console.error("Password recovery verification:", error);

        showMessage(error.message);

        button.textContent = "تعذر التحقق";
        return;
    }

    form.addEventListener("submit", async (event) => {

        event.preventDefault();

        const password = passwordInput.value;
        const confirmPassword = confirmInput.value;

        if (password.length < 8) {
            showMessage("كلمة المرور يجب ألا تقل عن 8 أحرف.");
            return;
        }

        if (password !== confirmPassword) {
            showMessage("كلمتا المرور غير متطابقتين.");
            return;
        }

        button.disabled = true;
        button.textContent = "جاري حفظ كلمة المرور...";
        message.textContent = "";

        try {

            const { error } = await client.auth.updateUser({
                password: password
            });

            if (error) throw error;

            showMessage(
                "تم تغيير كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول.",
                "success"
            );

            form.reset();

            setTimeout(async () => {
                await client.auth.signOut();
                window.location.href = "login.html";
            }, 2500);

        } catch (error) {

            console.error("Password update error:", error);
            showMessage(error.message || "تعذر تغيير كلمة المرور.");

        } finally {

            button.disabled = false;
            button.textContent = "حفظ كلمة المرور الجديدة";

        }

    });

});
