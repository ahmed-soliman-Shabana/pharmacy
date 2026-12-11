
/* =====================================
   NABTA PHARMACY - CART SYSTEM
   PRODUCT UNITS SUPPORT
===================================== */

const CART_KEY = "nabta_cart";

// =====================================
// 1. VALIDATE AND NORMALIZE CART
// =====================================

function normalizeCart(cart) {

    if (!Array.isArray(cart)) {
        return [];
    }

    return cart
        .filter(item => {

            if (!item || typeof item !== "object") {
                return false;
            }

            const price = Number(item.price);
            const quantity = Number(item.quantity);

            return (
                item.id !== undefined &&
                item.id !== null &&
                item.unit_id !== undefined &&
                item.unit_id !== null &&
                String(item.unit_name || "").trim() !== "" &&
                String(item.name || "").trim() !== "" &&
                Number.isFinite(price) &&
                price >= 0 &&
                Number.isInteger(quantity) &&
                quantity >= 1
            );
        })
        .map(item => ({

            ...item,

            id: String(item.id),

            unit_id: String(item.unit_id),

            unit_name: String(item.unit_name).trim(),

            name: String(item.name).trim(),

            price: Number(item.price),

            quantity: Number(item.quantity)

        }));
}

// =====================================
// 2. GET CART
// =====================================

function getCart() {

    try {

        const storedCart = localStorage.getItem(CART_KEY);

        if (!storedCart) {
            return [];
        }

        return normalizeCart(JSON.parse(storedCart));

    } catch (error) {

        console.error("Cart loading error:", error);

        return [];
    }
}

// =====================================
// 3. SAVE CART
// =====================================

function saveCart(cart) {

    try {

        const validCart = normalizeCart(cart);

        localStorage.setItem(
            CART_KEY,
            JSON.stringify(validCart)
        );

        updateCartCount();

        return true;

    } catch (error) {

        console.error("Cart saving error:", error);

        alert("تعذر حفظ السلة، حاول مرة أخرى.");

        return false;
    }
}

// =====================================
// 4. VERIFY PRODUCT AND UNIT
// =====================================

async function verifyProductUnit(productId, unitId) {

    const client = window.supabaseClient;

    if (!client) {
        throw new Error("تعذر الاتصال بقاعدة البيانات.");
    }

    // Get product

    const { data: product, error: productError } = await client
        .from("products")
        .select(`
            id,
            name,
            is_available,
            is_active,
            categories (
                is_active
            )
        `)
        .eq("id", productId)
        .maybeSingle();

    if (productError) {

        console.error("Product verification error:", productError);

        throw new Error("تعذر التحقق من بيانات المنتج.");
    }

    if (!product || product.is_active !== true) {
        throw new Error("هذا المنتج لم يعد متاحًا.");
    }

    if (product.is_available === false) {
        throw new Error("هذا المنتج غير متوفر حاليًا.");
    }

    const category = Array.isArray(product.categories)
        ? product.categories[0]
        : product.categories;

    if (!category || category.is_active !== true) {
        throw new Error("قسم هذا المنتج غير متاح حاليًا.");
    }

    // Get selected unit

    const { data: unit, error: unitError } = await client
        .from("product_units")
        .select(`
            id,
            product_id,
            unit_name,
            price,
            old_price,
            is_available
        `)
        .eq("id", unitId)
        .eq("product_id", productId)
        .maybeSingle();

    if (unitError) {

        console.error("Unit verification error:", unitError);

        throw new Error("تعذر التحقق من وحدة البيع.");
    }

    if (!unit) {
        throw new Error("وحدة البيع المختارة لم تعد موجودة.");
    }

    if (unit.is_available !== true) {
        throw new Error("وحدة البيع المختارة غير متاحة حاليًا.");
    }

    const currentPrice = Number(unit.price);

    if (!Number.isFinite(currentPrice) || currentPrice < 0) {
        throw new Error("سعر وحدة البيع غير صحيح.");
    }

    return {

        id: String(product.id),

        name: product.name,

        unit_id: String(unit.id),

        unit_name: unit.unit_name,

        price: currentPrice,

        old_price: unit.old_price

    };
}

// =====================================
// 5. ADD PRODUCT UNIT TO CART
// =====================================

async function addToCart(product) {

    if (
        !product ||
        typeof product !== "object" ||
        product.id === undefined ||
        product.id === null ||
        product.unit_id === undefined ||
        product.unit_id === null
    ) {

        alert("بيانات المنتج أو وحدة البيع غير صحيحة.");

        return;
    }

    try {

        // Always verify product and unit from database

        const verified = await verifyProductUnit(
            product.id,
            product.unit_id
        );

        const cart = getCart();

        // Match by both product ID and unit ID

        const existingItem = cart.find(item =>
            String(item.id) === verified.id &&
            String(item.unit_id) === verified.unit_id
        );

        if (existingItem) {

            existingItem.quantity += 1;

            existingItem.name = verified.name;
            existingItem.unit_name = verified.unit_name;
            existingItem.price = verified.price;
            existingItem.old_price = verified.old_price;

        } else {

            cart.push({

                id: verified.id,

                unit_id: verified.unit_id,

                unit_name: verified.unit_name,

                name: verified.name,

                price: verified.price,

                old_price: verified.old_price,

                category: product.category || "",

                icon: product.icon || "fa-solid fa-box-open",

                quantity: 1

            });
        }

        if (saveCart(cart)) {

            alert(
                `تمت إضافة ${verified.name} - ${verified.unit_name} إلى السلة.`
            );

            if (typeof window.renderCartPage === "function") {
                window.renderCartPage();
            }
        }

    } catch (error) {

        console.error("Add to cart error:", error);

        alert(
            error.message ||
            "تعذرت إضافة المنتج إلى السلة."
        );
    }
}

// =====================================
// 6. UPDATE PRODUCT UNIT QUANTITY
// =====================================

async function updateCartQuantity(id, change, unitId = null) {

    const productId = String(id);
    const quantityChange = Number(change);

    if (
        !Number.isInteger(quantityChange) ||
        quantityChange === 0
    ) {
        console.error("Invalid quantity change:", change);
        return;
    }

    const cart = getCart();

    const product = cart.find(item => {

        const sameProduct =
            String(item.id) === productId;

        const sameUnit = unitId === null ||
            String(item.unit_id) === String(unitId);

        return sameProduct && sameUnit;
    });

    if (!product) return;

    // Decrease quantity

    if (quantityChange < 0) {

        product.quantity += quantityChange;

        const updatedCart = cart.filter(item =>
            item.quantity > 0
        );

        if (saveCart(updatedCart)) {

            if (typeof window.renderCartPage === "function") {
                window.renderCartPage();
            }
        }

        return;
    }

    // Verify before increasing quantity

    try {

        const verified = await verifyProductUnit(
            product.id,
            product.unit_id
        );

        product.name = verified.name;
        product.unit_name = verified.unit_name;
        product.price = verified.price;
        product.old_price = verified.old_price;

        product.quantity += quantityChange;

        if (saveCart(cart)) {

            if (typeof window.renderCartPage === "function") {
                window.renderCartPage();
            }
        }

    } catch (error) {

        console.error("Quantity update error:", error);

        alert(
            error.message ||
            "لا يمكن زيادة كمية هذه الوحدة حاليًا."
        );
    }
}

// =====================================
// 7. REMOVE PRODUCT UNIT
// =====================================

function removeFromCart(id, unitId = null) {

    const productId = String(id);

    const cart = getCart().filter(item => {

        const sameProduct =
            String(item.id) === productId;

        const sameUnit = unitId === null ||
            String(item.unit_id) === String(unitId);

        // Remove only the selected unit line

        return !(sameProduct && sameUnit);
    });

    if (saveCart(cart)) {

        if (typeof window.renderCartPage === "function") {
            window.renderCartPage();
        }
    }
}

// =====================================
// 8. VERIFY ALL CART ITEMS
// =====================================

async function verifyCartItems() {

    const cart = getCart();

    const verifiedItems = [];

    for (const item of cart) {

        const verified = await verifyProductUnit(
            item.id,
            item.unit_id
        );

        verifiedItems.push({

            ...item,

            id: verified.id,

            unit_id: verified.unit_id,

            unit_name: verified.unit_name,

            name: verified.name,

            price: verified.price,

            old_price: verified.old_price

        });
    }

    if (!saveCart(verifiedItems)) {
        throw new Error("تعذر تحديث بيانات السلة.");
    }

    return verifiedItems;
}

// =====================================
// 9. CALCULATE CART TOTAL
// =====================================

function getCartTotal() {

    return getCart().reduce(

        (total, item) => {

            return total + (
                Number(item.price) *
                Number(item.quantity)
            );
        },

        0
    );
}

// =====================================
// 10. GET TOTAL ITEMS COUNT
// =====================================

function getCartItemsCount() {

    return getCart().reduce(

        (total, item) => {

            return total + Number(item.quantity);
        },

        0
    );
}

// =====================================
// 11. UPDATE CART BADGE
// =====================================

function updateCartCount() {

    const cart = getCart();

    const totalQuantity = cart.reduce(
        (total, item) => {

            return total + (
                Number(item.quantity) || 0
            );
        },
        0
    );

    document.querySelectorAll(".cart-count").forEach(element => {

        element.textContent = totalQuantity;

        element.setAttribute(
            "aria-label",
            `عدد الوحدات في السلة: ${totalQuantity}`
        );
    });
}

// =====================================
// 12. CLEAR CART
// =====================================

function clearCart() {

    if (!confirm("هل أنت متأكد من إفراغ السلة؟")) {
        return;
    }

    if (saveCart([])) {

        if (typeof window.renderCartPage === "function") {
            window.renderCartPage();
        }
    }
}

// =====================================
// 13. EXPOSE CART FUNCTIONS
// =====================================

window.getCart = getCart;
window.saveCart = saveCart;
window.addToCart = addToCart;

window.updateCartQuantity = updateCartQuantity;
window.removeFromCart = removeFromCart;

window.verifyProductUnit = verifyProductUnit;
window.verifyCartItems = verifyCartItems;

window.getCartTotal = getCartTotal;
window.getCartItemsCount = getCartItemsCount;

window.updateCartCount = updateCartCount;
window.clearCart = clearCart;

// =====================================
// 14. INITIALIZE CART
// =====================================

document.addEventListener("DOMContentLoaded", () => {

    updateCartCount();

});

// =====================================
// 15. SYNC CART BETWEEN TABS
// =====================================

window.addEventListener("storage", event => {

    if (event.key === CART_KEY || event.key === null) {

        updateCartCount();

        if (typeof window.renderCartPage === "function") {
            window.renderCartPage();
        }
    }
});
