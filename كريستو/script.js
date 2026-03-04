const firebaseConfig = {
    apiKey: "AIzaSyDkaQ0pHQhW7ZWcQwELTrH66QbD7e_jm40",
  authDomain: "cresto-726ab.firebaseapp.com",
  projectId: "cresto-726ab",
  storageBucket: "cresto-726ab.firebasestorage.app",
  messagingSenderId: "116954640066",
  appId: "1:116954640066:web:95fe8b8e94eb7f94eed55b",
};

const db = (firebase.initializeApp(firebaseConfig), firebase.firestore());

// === دالة الإشعارات العصرية ===
// النوع (type) يمكن أن يكون: 'success', 'error', 'warning', أو 'info' (افتراضي)
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return; // إذا لم تكن الحاوية موجودة، لا تفعل شيئاً

    const toast = document.createElement('div');
    toast.className = `custom-toast ${type}`;

    // تحديد الأيقونة بناءً على النوع
    let iconClass = 'fas fa-info-circle';
    if (type === 'success') iconClass = 'fas fa-check-circle';
    if (type === 'error') iconClass = 'fas fa-exclamation-circle';
    if (type === 'warning') iconClass = 'fas fa-exclamation-triangle';

    toast.innerHTML = `<i class="${iconClass}"></i> <span>${message}</span>`;
    
    container.appendChild(toast);

    // إظهار الإشعار (Trigger animation)
    setTimeout(() => toast.classList.add('show'), 10);

    // إخفاء وحذف الإشعار بعد 3 ثوانٍ
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400); // انتظر حتى ينتهي تأثير الاختفاء
    }, 3000);
}

// دالة لاستبدال الـ alert الافتراضي في كل الموقع بضغطة زر!
window.alert = function(message) {
    // نحاول التخمين الذكي لنوع الرسالة من النص المكتوب فيها
    let type = 'info';
    if (message.includes('بنجاح') || message.includes('تم') || message.includes('✅')) type = 'success';
    else if (message.includes('خطأ') || message.includes('فشل') || message.includes('غير صحيح') || message.includes('❌') || message.includes('⛔')) type = 'error';
    else if (message.includes('يرجى') || message.includes('يجب') || message.includes('⚠️')) type = 'warning';

    showToast(message, type);
};

// متغيرات عامة
let selectedServiceName = "";
let selectedServicePrice = 0; // تخزين السعر
let appSettings = {};
let userBalance = 0; // الرصيد
let cart = []; // مصفوفة السلة
let isCartCheckout = false; // هل العملية للسلة بالكامل؟

// ==========================================
// 🎮 خاصية تحريك زر السلة ورسالة الترحيب
// ==========================================

window.addEventListener('DOMContentLoaded', () => {
    const cartBtn = document.getElementById("cartFloatingBtn");
    const tooltip = document.getElementById("cartTooltip");

    // 1. إظهار الرسالة المنبثقة
    if (tooltip) {
        setTimeout(() => {
            tooltip.classList.add("show");
            setTimeout(() => tooltip.classList.remove("show"), 5000);
        }, 2000);
    }

    // 2. برمجة السحب والإفلات (المطورة)
    if (cartBtn) {
        let isDragging = false;
        let startX, startY, initialLeft, initialTop;
        let movedManually = false; // علم لتحديد هل حدث تحريك حقيقي أم مجرد ضغطة

        const onMove = (e) => {
            if (!isDragging) return;
            
            const clientX = e.type.includes('touch') ? e.touches[0].clientX : e.clientX;
            const clientY = e.type.includes('touch') ? e.touches[0].clientY : e.clientY;
            
            const dx = clientX - startX;
            const dy = clientY - startY;

            // إذا تحرك الزر أكثر من 5 بكسل، نعتبره سحباً
            if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                movedManually = true;
                cartBtn.style.left = (initialLeft + dx) + "px";
                cartBtn.style.top = (initialTop + dy) + "px";
                cartBtn.style.bottom = "auto";
                cartBtn.style.right = "auto";
            }
        };

        const onEnd = () => {
            isDragging = false;
            window.removeEventListener("mousemove", onMove);
            window.removeEventListener("mouseup", onEnd);
            window.removeEventListener("touchmove", onMove);
            window.removeEventListener("touchend", onEnd);
        };

        cartBtn.addEventListener("mousedown", (e) => {
            isDragging = true;
            movedManually = false; 
            startX = e.clientX;
            startY = e.clientY;
            const rect = cartBtn.getBoundingClientRect();
            initialLeft = rect.left;
            initialTop = rect.top;
            window.addEventListener("mousemove", onMove);
            window.addEventListener("mouseup", onEnd);
        });

        cartBtn.addEventListener("touchstart", (e) => {
            isDragging = true;
            movedManually = false;
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
            const rect = cartBtn.getBoundingClientRect();
            initialLeft = rect.left;
            initialTop = rect.top;
            window.addEventListener("touchmove", onMove, { passive: false });
            window.addEventListener("touchend", onEnd);
        });

        cartBtn.addEventListener("click", (e) => {
            if (!movedManually) {
                openCartModal();
            }
        });
    }
});

// ==========================================
// 🛍️ نظام الفئات والخدمات (كروت) المطور
// ==========================================

// جلب الفئات ككروت
db.collection("categories").orderBy("createdAt").onSnapshot(e => {
    let n = document.getElementById("categoriesGrid");
    if(!n) return;
    n.innerHTML = "";
    e.empty ? n.innerHTML = '<p style="text-align:center; width:100%;">لا توجد فئات</p>' : e.forEach(e => {
        var t = e.data();
        n.innerHTML += `
            <div class="product-card animate-in" onclick="selectUserCategory('${e.id}', '${t.name}')">
                <img src="${t.icon}" onerror="this.onerror=null; this.src='https://via.placeholder.com/60';">
                <span>${t.name}</span>
            </div>
        `
    })
});

// عند الضغط على فئة، نخفي الفئات ونعرض الخدمات
function selectUserCategory(catId, catName) {
    document.getElementById("categoriesView").style.display = "none";
    document.getElementById("servicesView").style.display = "block";
    document.getElementById("actionButtonsView").style.display = "none";
    loadUserServices(catId);
}

// زر الرجوع للفئات
function goBackToCategories() {
    document.getElementById("servicesView").style.display = "none";
    document.getElementById("categoriesView").style.display = "block";
    document.getElementById("actionButtonsView").style.display = "none";
}

// تحميل الخدمات وعرضها ككروت (مع السعر والصورة)
function loadUserServices(catId) {
    let grid = document.getElementById("servicesGrid");
    grid.innerHTML = '<p style="text-align:center; width:100%;">جاري التحميل...</p>';
    db.collection("categories").doc(catId).collection("services").orderBy("createdAt").get().then(snap => {
        grid.innerHTML = "";
        snap.empty ? grid.innerHTML = '<p style="text-align:center; width:100%;">لا توجد خدمات في هذه الفئة</p>' : snap.forEach(doc => {
            let data = doc.data();
            grid.innerHTML += `
                <div class="product-card animate-in" onclick="selectUserService('${data.name}', ${data.price || 0})">
                    <img src="${data.icon}" onerror="this.onerror=null; this.src='https://via.placeholder.com/60';">
                    <span>${data.name}</span>
                    <div class="product-price">${data.price || 0} EGP</div>
                </div>
            `;
        })
    })
}

// عند اختيار خدمة من الكروت
function selectUserService(name, price) {
    selectedServiceName = name; 
    selectedServicePrice = price; 
    isCartCheckout = false; 
    
    document.getElementById("selectedServiceDisplayText").innerText = name + " (" + price + " EGP)";
    document.getElementById("actionButtonsView").style.display = "block";

    let buyBtn = document.getElementById("buyServiceBtn");
    buyBtn.removeAttribute("href");
    buyBtn.removeAttribute("target");
    buyBtn.onclick = function(event) {
        event.preventDefault();
        openCheckout();
    };
    
    // عمل سكرول بسيط للأزرار
    document.getElementById("actionButtonsView").scrollIntoView({ behavior: 'smooth', block: 'end' });
}

function toggleSelect(t) {
    var e = document.getElementById(t);
    document.querySelectorAll(".custom-select-wrapper").forEach(e => {
        e.id !== t && e.classList.remove("open")
    });
    e.classList.toggle("open")
}

// --- وظائف السلة ---

function loadUserCart() {
    const user = firebase.auth().currentUser;
    if (user) {
        const savedCart = localStorage.getItem('cart_' + user.uid);
        cart = savedCart ? JSON.parse(savedCart) : [];
        updateCartBadge();
    }
}

function saveCart() {
    const user = firebase.auth().currentUser;
    if (user) {
        localStorage.setItem('cart_' + user.uid, JSON.stringify(cart));
        updateCartBadge();
    }
}

function addToCart() {
    if (!firebase.auth().currentUser) return alert("يجب تسجيل الدخول أولاً لإضافة خدمات للسلة! 🔐");
    if (!selectedServiceName) return alert("اختر خدمة أولاً!");
    const existingItem = cart.find(item => item.name === selectedServiceName);
    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({ 
            name: selectedServiceName, 
            price: selectedServicePrice, 
            quantity: 1 
        });
    }
    saveCart();
    alert(`تمت إضافة (${selectedServiceName}) إلى السلة بنجاح! 🛒`);
}

function updateCartBadge() {
    const count = cart.reduce((total, item) => total + item.quantity, 0);
    const badge = document.getElementById('cartBadgeCount');
    if(badge) badge.innerText = count;
}

function openCartModal() {
    if (!firebase.auth().currentUser) return alert("سجل دخولك أولاً لمشاهدة سلتك! 🔑");
    renderCart();
    document.getElementById('cartModal').classList.add('active');
}

function closeCartModal() { 
    document.getElementById('cartModal').classList.remove('active'); 
}

function renderCart() {
    const list = document.getElementById('cartItemsList');
    const totalBox = document.getElementById('cartTotalBox');
    const emptyMsg = document.getElementById('emptyCartMsg');
    list.innerHTML = "";
    let totalPrice = 0;
    if (cart.length === 0) {
        emptyMsg.style.display = "block";
        totalBox.style.display = "none";
        return;
    }
    emptyMsg.style.display = "none";
    totalBox.style.display = "block";
    cart.forEach((item, index) => {
        totalPrice += (item.price * item.quantity);
        list.innerHTML += `
            <div style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:12px; border-radius:12px; margin-bottom:10px; border:1px solid rgba(0,242,255,0.2);">
                <div style="flex:1; text-align:right;">
                    <p style="margin:0; font-weight:bold; color:var(--primary-cyan);">${item.name}</p>
                    <p style="margin:0; font-size:0.8rem; color:#aaa;">السعر: ${item.price} EGP</p>
                </div>
                <div style="display:flex; align-items:center; gap:10px;">
                    <button onclick="changeQty(${index}, -1)" style="width:25px; height:25px; background:#444; color:white; border:none; border-radius:5px; cursor:pointer;">-</button>
                    <span style="color:white; font-weight:bold;">${item.quantity}</span>
                    <button onclick="changeQty(${index}, 1)" style="width:25px; height:25px; background:var(--primary-cyan); color:black; border:none; border-radius:5px; cursor:pointer;">+</button>
                    <button onclick="removeItem(${index})" style="color:#ff4444; border:none; background:none; font-size:1.1rem; cursor:pointer; margin-right:5px;"><i class="fas fa-trash"></i></button>
                </div>
            </div>
        `;
    });
    document.getElementById('cartTotalPriceDisplay').innerText = totalPrice.toFixed(2);
}

function changeQty(index, delta) {
    cart[index].quantity += delta;
    if (cart[index].quantity < 1) cart[index].quantity = 1;
    saveCart();
    renderCart();
}

function removeItem(index) {
    cart.splice(index, 1);
    saveCart();
    renderCart();
}

function openCheckoutFromCart() {
    isCartCheckout = true;
    closeCartModal();
    const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    document.getElementById('checkoutServiceName').innerText = "إجمالي السلة (" + cart.length + " خدمة)";
    selectedServicePrice = totalPrice; 
    document.getElementById('checkoutModal').classList.add('active');
}

function init3D() {
    document.querySelectorAll(".card").forEach(o => {
        o.addEventListener("mousemove", e => {
            var t = o.getBoundingClientRect(),
                n = e.clientX - t.left;
            o.style.transform = `perspective(1000px) rotateX(${-15*((e.clientY-t.top)/t.height-.5)}deg) rotateY(${15*(n/t.width-.5)}deg) scale(1.02)`
        });
        o.addEventListener("mouseleave", () => {
            o.style.transform = "perspective(1000px) rotateX(0) rotateY(0) scale(1)"
        })
    })
}

function filterLinks() {
    var t = document.getElementById("searchInput").value.toUpperCase(),
        n = document.getElementsByClassName("card");
    for (let e = 0; e < n.length; e++) - 1 < n[e].querySelector(".card-title").innerText.toUpperCase().indexOf(t) ? n[e].style.display = "flex" : n[e].style.display = "none"
}

function shareTo(e) {
    var t = encodeURIComponent(window.location.href),
        n = encodeURIComponent("انضم لأقوى جروبات وايت ستور!");
    if(e === "whatsapp") window.open(`https://wa.me/?text=${n} ` + t, "_blank");
    else if(e === "telegram") window.open(`https://t.me/share/url?url=${t}&text=` + n, "_blank");
    else if(e === "messenger") window.open("fb-messenger://share/?link=" + t, "_blank");
    else if(e === "copy") { navigator.clipboard.writeText(window.location.href); alert("تم نسخ الرابط! ✅"); }
}

function copyNum(e, t) {
    e.classList.add("copied");
    setTimeout(() => {
        e.classList.remove("copied")
    }, 2e3)
}

function closePopup() { document.getElementById("offerPopup").classList.remove("show") }
function toggleUserModal() { document.getElementById("authModal").classList.toggle("active") }

function showSignUp() {
    document.getElementById("loginForm").style.display = "none";
    document.getElementById("signupForm").style.display = "block"
}

function showLogin() {
    document.getElementById("loginForm").style.display = "block";
    document.getElementById("signupForm").style.display = "none"
}

function registerUser() {
    const t = document.getElementById("regName").value,
        n = document.getElementById("regUsername").value,
        o = document.getElementById("regEmail").value;
    var e = document.getElementById("regPass").value;
    t && n && o && e ? firebase.auth().createUserWithEmailAndPassword(o, e).then(e => {
        e = e.user;
        return db.collection("users").doc(e.uid).set({
            name: t,
            username: n,
            email: o,
            balance: 0, 
            totalSpent: 0,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        })
    }).then(() => {
        alert("تم إنشاء الحساب بنجاح! 🎉");
        showProfileData(t, n, o)
    }).catch(e => {
        alert("خطأ: " + e.message)
    }) : alert("يرجى ملء جميع البيانات!")
}

function loginUser() {
    var e = document.getElementById("loginEmail").value,
        t = document.getElementById("loginPass").value;
    firebase.auth().signInWithEmailAndPassword(e, t).then(() => {
        alert("تم تسجيل الدخول ✅")
    }).catch(e => {
        alert("خطأ في الدخول: " + e.message)
    })
}

function logoutUser() {
    firebase.auth().signOut().then(() => {
        alert("تم تسجيل الخروج 👋");
        location.reload()
    })
}

function showProfileData(e, t, n) {
    document.getElementById("loginForm").style.display = "none";
    document.getElementById("signupForm").style.display = "none";
    document.getElementById("profileView").style.display = "block";
    document.getElementById("dispName").innerText = e;
    document.getElementById("dispUser").innerText = t;
    document.getElementById("dispEmail").innerText = n
}

window.addEventListener("click", function(e) {
    e.target.closest(".custom-select-wrapper") || document.querySelectorAll(".custom-select-wrapper").forEach(e => {
        e.classList.remove("open")
    })
});

firebase.auth().onAuthStateChanged(e => {
    if(e) {
        db.collection("users").doc(e.uid).get().then(doc => {
            if(doc.exists) {
                let data = doc.data();
                showProfileData(data.name, data.username, data.email);
                listenToUserBalance(e.uid);
                loadUserCart(); 
            }
        });
    } else {
        document.getElementById("loginForm").style.display = "block";
        document.getElementById("profileView").style.display = "none";
        document.getElementById("signupForm").style.display = "none";
        cart = []; updateCartBadge();
    }
});

db.collection("settings").doc("general").onSnapshot(e => {
    if (e.exists) {
        let t = e.data();
        appSettings = t; 
        
        if (document.getElementById("tickerContent").innerText = t.tickerText || "أهلاً بك في وايت ستور", document.getElementById("siteTitle").innerHTML = t.siteTitle + ' <i class="fas fa-check-circle verified-badge"></i>', t.logoUrl && (document.getElementById("mainLogo").src = t.logoUrl), t.themeColor) {
            document.documentElement.style.setProperty("--primary-cyan", t.themeColor);
            let e = document.querySelector("meta[name=theme-color]");
            e || ((e = document.createElement("meta")).name = "theme-color", document.head.appendChild(e));
            e.content = t.themeColor
        }
        var e = document.getElementById("statusBadge"),
            n = document.getElementById("statusText"),
            o = e.querySelector(".status-dot");
        "busy" === t.siteStatus ? (n.innerText = "مشغول جداً", e.style.borderColor = "orange", e.style.color = "orange", o.style.background = "orange", o.style.boxShadow = "0 0 5px orange") : "closed" === t.siteStatus ? (n.innerText = "مغلق", e.style.borderColor = "red", e.style.color = "red", o.style.background = "red", o.style.boxShadow = "0 0 5px red") : (n.innerText = "متاح الآن", e.style.borderColor = "#00ff00", e.style.color = "#00ff00", o.style.background = "#00ff00", o.style.boxShadow = "0 0 5px #00ff00");
        t.supportPhone && (document.getElementById("waSupportBtn").onclick = function() {
            window.open("https://wa.me/" + t.supportPhone, "_blank")
        });
        t.popupShow ? (document.getElementById("popupTitle").innerText = t.popupTitle, document.getElementById("popupMsg").innerText = t.popupMsg, document.getElementById("popupBtn").href = t.popupLink, setTimeout(() => document.getElementById("offerPopup").classList.add("show"), 2e3)) : document.getElementById("offerPopup").classList.remove("show")
    }
});

db.collection("links").orderBy("order").onSnapshot(e => {
    let n = document.getElementById("linksGrid");
    n.innerHTML = "";
    e.empty ? n.innerHTML = '<p style="text-align:center; color:#888;">لا يوجد جروبات حالياً</p>' : (e.forEach(e => {
        var e = e.data(),
            t = e.icon.includes("shield") ? "danger" : "";
        t = `
            <a href="${e.url}" class="card glass-panel ${t} animate-in">
                <div class="card-content">
                    <div class="card-icon"><i class="${e.icon}"></i></div>
                    <span class="card-title">${e.title}</span>
                </div>
                <i class="fas fa-chevron-left arrow-icon"></i>
            </a>`;
        n.innerHTML += t
    }), init3D())
});

// ==========================================
// نظام المحفظة والإيداع
// ==========================================

function listenToUserBalance(uid) {
    db.collection('users').doc(uid).onSnapshot(doc => {
        if(doc.exists) {
            userBalance = doc.data().balance || 0;
            document.getElementById('userBalanceDisplay').innerText = userBalance.toFixed(2);
            updateWalletOptionInPayment();
        }
    });
}

function updateWalletOptionInPayment() {
    const select = document.getElementById('checkoutPaymentMethod');
    let walletOpt = select.querySelector('option[value="wallet"]');
    if(userBalance > 0) {
        if(!walletOpt) {
            walletOpt = document.createElement('option');
            walletOpt.value = 'wallet';
            select.add(walletOpt);
        }
        walletOpt.text = `محفظة الموقع (رصيدك: ${userBalance.toFixed(2)} EGP)`;
    } else if(walletOpt) {
        select.remove(walletOpt.index);
    }
}

function openDepositModal() { document.getElementById('depositModal').classList.add('active'); }

function closeDepositModal() { document.getElementById('depositModal').classList.remove('active'); }

function updateDepositPaymentDetails() {
    const method = document.getElementById('depositMethod').value;
    const target = document.getElementById('depPaymentTarget');
    const box = document.getElementById('depPaymentBox');
    let payVal = appSettings['pay' + method.charAt(0).toUpperCase() + method.slice(1)] || "غير متوفر";
    target.innerText = payVal;
    box.style.display = "block";
}

function submitDepositRequest() {
    const amount = parseFloat(document.getElementById('depositAmount').value);
    const method = document.getElementById('depositMethod').value;
    const sender = document.getElementById('depSenderNumber').value.trim();
    const receiptFile = document.getElementById('depReceipt').files[0];
    const user = firebase.auth().currentUser;
    if(!amount || amount <= 0 || !method || !sender || !receiptFile) return alert("اكمل كافة البيانات وارفع صورة التحويل!");
    const btn = document.getElementById('confirmDepositBtn');
    btn.innerText = "جاري الإرسال..."; btn.disabled = true;
    const caption = `💰 طلب شحن محفظة!\n👤 العميل: ${user.email}\n💵 المبلغ: ${amount} EGP\n💳 الطريقة: ${method}\n📤 من رقم: ${sender}`;
    const formData = new FormData();
    formData.append('chat_id', appSettings.tgChatId);
    formData.append('photo', receiptFile);
    formData.append('caption', caption);
    fetch(`https://api.telegram.org/bot${appSettings.tgToken}/sendPhoto`, { method: 'POST', body: formData });
    db.collection('deposits').add({
        userId: user.uid,
        userEmail: user.email,
        amount: amount,
        method: method,
        senderNumber: sender,
        status: "pending",
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    }).then(() => {
        alert("تم إرسال طلب الشحن! سيتم إضافة الرصيد بعد المراجعة.");
        closeDepositModal();
    }).finally(() => {
        btn.innerText = "إرسال طلب الشحن 🚀"; btn.disabled = false;
    });
}

// ==========================================
// دوال نافذة الدفع وإرسال الطلبات والتتبع
// ==========================================

function openCheckout() {
    document.getElementById('checkoutServiceName').innerText = selectedServiceName;
    document.getElementById('checkoutModal').classList.add('active');
}

function closeCheckout() {
    document.getElementById('checkoutModal').classList.remove('active');
}

function updatePaymentDetails() {
    const method = document.getElementById('checkoutPaymentMethod').value;
    const box = document.getElementById('paymentDetailsBox');
    const target = document.getElementById('paymentTarget');
    
    if(method === 'wallet') {
        box.style.display = "none";
        document.getElementById('checkoutSenderNumber').style.display = "none";
        document.getElementById('checkoutReceipt').style.display = "none";
        return;
    } else {
        document.getElementById('checkoutSenderNumber').style.display = "block";
        document.getElementById('checkoutReceipt').style.display = "block";
    }
    let payValue = "";
    if (method === 'vodafone') payValue = appSettings.payVodafone || "الرقم غير متوفر";
    else if (method === 'orange') payValue = appSettings.payOrange || "الرقم غير متوفر";
    else if (method === 'etisalat') payValue = appSettings.payEtisalat || "الرقم غير متوفر";
    else if (method === 'we') payValue = appSettings.payWe || "الرقم غير متوفر";
    else if (method === 'instapay') payValue = appSettings.payInsta || "الحساب غير متوفر";
    if(method) {
        target.innerText = payValue;
        box.style.display = "block";
    } else {
        box.style.display = "none";
    }
}

function copyPaymentTarget() {
    const target = document.getElementById('paymentTarget').innerText;
    if(target && target !== "الرقم غير متوفر" && target !== "الحساب غير متوفر"){
        navigator.clipboard.writeText(target);
        alert("تم النسخ بنجاح! ✅");
    }
}

function submitOrder() {
    const accountId = document.getElementById('checkoutAccountId').value.trim();
    const methodSelect = document.getElementById('checkoutPaymentMethod');
    const method = methodSelect.options[methodSelect.selectedIndex].text;
    const methodValue = methodSelect.value;
    const senderNumber = document.getElementById('checkoutSenderNumber').value.trim();
    const receiptFile = document.getElementById('checkoutReceipt').files[0];
    
    if(!accountId) return alert("يرجى إدخال أيدي الحساب أو رقم الواتساب الخاص بك.");
    if(!methodValue) return alert("يرجى اختيار طريقة الدفع.");

    let orderDescription = isCartCheckout ? cart.map(item => `${item.name} (x${item.quantity})`).join(", ") : selectedServiceName;

    if(methodValue === 'wallet') {
        if(userBalance < selectedServicePrice) return alert("رصيد محفظتك غير كافٍ لشراء هذا الطلب!");
    } else {
        if(!senderNumber) return alert("يرجى إدخال الرقم أو الحساب الذي قمت بالتحويل منه.");
        if(!receiptFile) return alert("رفع صورة إثبات التحويل (الاسكرين شوت) إجباري!");
    }

    if(!appSettings.tgToken || !appSettings.tgChatId) {
        return alert("عذراً، هناك مشكلة في إعدادات استقبال الطلبات من الإدارة.");
    }

    const btn = document.getElementById('confirmOrderBtn');
    btn.innerText = "جاري الإرسال..."; btn.disabled = true;

    let currentUser = firebase.auth().currentUser;
    let userInfo = currentUser ? `البريد: ${currentUser.email}` : "مستخدم زائر";

    const processOrder = () => {
        db.collection('orders').add({
            user: currentUser ? currentUser.email : "زائر",
            serviceName: orderDescription,
            price: selectedServicePrice, // حفظ المبلغ في الداتابيز
            accountId: accountId,
            paymentMethod: method,
            senderNumber: methodValue === 'wallet' ? 'تم الخصم من المحفظة' : senderNumber,
            status: "جاري المعالجة ⏳",
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        }).then(docRef => {
            const orderId = docRef.id;
            const captionText = `🛒 طلب جديد!\n\n🔖 الطلب: ${orderId}\n📌 الخدمات: ${orderDescription}\n💵 الإجمالي: ${selectedServicePrice} EGP\n👤 الحساب: ${accountId}\n💳 الطريقة: ${method}\n📤 من رقم: ${methodValue === 'wallet' ? 'خصم تلقائي من المحفظة' : senderNumber}\n\nبيانات العميل:\n${userInfo}`;
            
            const formData = new FormData();
            formData.append('chat_id', appSettings.tgChatId);
            if(receiptFile) formData.append('photo', receiptFile);
            formData.append(receiptFile ? 'caption' : 'text', captionText);
            
            let tgUrl = receiptFile ? `https://api.telegram.org/bot${appSettings.tgToken}/sendPhoto` : `https://api.telegram.org/bot${appSettings.tgToken}/sendMessage`;
            fetch(tgUrl, { method: 'POST', body: formData });

            if(isCartCheckout) { cart = []; saveCart(); }

            closeCheckout();
            document.getElementById('generatedOrderId').innerText = orderId;
            document.getElementById('successModal').classList.add('active');

            document.getElementById('checkoutAccountId').value = "";
            document.getElementById('checkoutPaymentMethod').value = "";
            document.getElementById('checkoutSenderNumber').value = "";
            document.getElementById('checkoutReceipt').value = "";
            document.getElementById('paymentDetailsBox').style.display = "none";
        }).finally(() => {
            btn.innerText = "تأكيد وإرسال الطلب 🚀";
            btn.disabled = false;
        });
    };

    if(methodValue === 'wallet' && currentUser) {
        const userRef = db.collection('users').doc(currentUser.uid);
        db.runTransaction(t => {
            return t.get(userRef).then(doc => {
                const newBalance = doc.data().balance - selectedServicePrice;
                const newSpent = (doc.data().totalSpent || 0) + selectedServicePrice;
                t.update(userRef, { balance: newBalance, totalSpent: newSpent });
            });
        }).then(() => processOrder()).catch(err => { alert("فشل الدفع من المحفظة"); btn.disabled = false; });
    } else {
        processOrder();
    }
}

function copyOrderId() {
    navigator.clipboard.writeText(document.getElementById('generatedOrderId').innerText);
    alert("تم نسخ رقم الطلب بنجاح! احتفظ به لتتبع طلبك ✅");
}

function closeSuccessModal() { 
    document.getElementById('successModal').classList.remove('active'); 
}

function openTrackModal() { 
    document.getElementById('trackModal').classList.add('active'); 
    document.getElementById('trackResultBox').style.display = 'none'; 
    document.getElementById('trackOrderIdInput').value = ''; 
}

function closeTrackModal() { 
    document.getElementById('trackModal').classList.remove('active'); 
}

function trackOrder() {
    const orderId = document.getElementById('trackOrderIdInput').value.trim();
    if(!orderId) return alert("يرجى إدخال رقم الطلب! 🔖");
    
    const statusSpan = document.getElementById('trackStatus');
    statusSpan.innerText = "جاري البحث... 🔍";
    statusSpan.style.color = "white";
    document.getElementById('trackResultBox').style.display = "block";

    db.collection('orders').doc(orderId).get().then(doc => {
        if(doc.exists) {
            const data = doc.data();
            document.getElementById('trackService').innerText = data.serviceName;
            
            let totalPrice = data.price || data.totalPrice || 0;
            document.getElementById('trackPrice').innerText = parseFloat(totalPrice).toFixed(2);

            if(data.createdAt) {
                const dateObj = data.createdAt.toDate();
                const formattedDate = dateObj.toLocaleString('ar-EG', {
                    day: 'numeric', month: 'long', year: 'numeric',
                    hour: '2-digit', minute: '2-digit', hour12: true
                });
                document.getElementById('trackDate').innerText = formattedDate;
            } else {
                document.getElementById('trackDate').innerText = "جاري التحديث...";
            }
            
            let statusText = data.status || "جاري المعالجة ⏳";
            statusSpan.innerText = statusText;
            
            if(statusText.includes('المعالجة')) statusSpan.style.color = "orange";
            else if(statusText.includes('التنفيذ')) statusSpan.style.color = "#00f2ff";
            else if(statusText.includes('تم')) statusSpan.style.color = "#00ff00";
            else if(statusText.includes('ملغي')) statusSpan.style.color = "#ff4444";
            else statusSpan.style.color = "white";

        } else {
            alert("❌ رقم الطلب غير صحيح.");
            document.getElementById('trackResultBox').style.display = "none";
        }
    }).catch(err => {
        console.error("Firebase Error:", err);
        alert("خطأ فني: " + err.message);
    });
}

// بتعمل ايه هنا في الانسبيكت يغالي ؟ 🤨
// منع الزر الأيمن (Right Click)
document.addEventListener('contextmenu', event => event.preventDefault());

// منع اختصارات لوحة المفاتيح الخاصة بالـ Inspect
document.onkeydown = function(e) {
    // F12
    if (e.keyCode == 123) return false;
    // Ctrl+Shift+I (Inspect)
    if (e.ctrlKey && e.shiftKey && e.keyCode == 'I'.charCodeAt(0)) return false;
    // Ctrl+Shift+C (Element Selector)
    if (e.ctrlKey && e.shiftKey && e.keyCode == 'C'.charCodeAt(0)) return false;
    // Ctrl+Shift+J (Console)
    if (e.ctrlKey && e.shiftKey && e.keyCode == 'J'.charCodeAt(0)) return false;
    // Ctrl+U (View Source)
    if (e.ctrlKey && e.keyCode == 'U'.charCodeAt(0)) return false;
};
// === وظيفة إخفاء شاشة التحميل بعد 5 ثوانٍ ===
window.addEventListener('load', () => {
    // 5000 ملي ثانية تعني 5 ثوانٍ
    setTimeout(() => {
        const loader = document.getElementById('siteLoader');
        if (loader) {
            loader.classList.add('hidden');
        }
    }, 2000); 
});// === برمجة عجلة الحظ ===
let wheelSettings = {
    isActive: false,
    whatsapp: "",
    slices: ["10% خصم", "حظ أوفر", "5 EGP رصيد", "حساب مجاني", "خصم 20%", "حظ أوفر"] // قيم افتراضية
};
let currentWheelRot = 0;
let isSpinning = false;
let currentPrize = "";

// جلب إعدادات العجلة من الداتابيز
db.collection("settings").doc("wheel").onSnapshot(doc => {
    if(doc.exists) {
        wheelSettings = doc.data();
        if(wheelSettings.slices && wheelSettings.slices.length > 0) {
            drawWheel();
        }
        // إظهار العجلة عند بدء الموقع إذا كانت مفعلة (بعد 6 ثواني ليتجاوز شاشة التحميل)
        if(wheelSettings.isActive && !sessionStorage.getItem('wheelShown')) {
            setTimeout(() => {
                document.getElementById('wheelPopup').classList.add('show');
                sessionStorage.setItem('wheelShown', 'true'); // عشان تظهر مرة واحدة في الجلسة
            }, 6000); 
        }
    }
});

function drawWheel() {
    const wheel = document.getElementById('wheelElement');
    wheel.innerHTML = "";
    const numSlices = wheelSettings.slices.length;
    const sliceAngle = 360 / numSlices;

    wheelSettings.slices.forEach((text, i) => {
        const slice = document.createElement('div');
        slice.className = 'wheel-slice';
        // تلوين العجلة بالتبادل
        slice.style.backgroundColor = i % 2 === 0 ? 'var(--primary-cyan)' : '#1a1a1a';
        slice.style.color = i % 2 === 0 ? 'black' : 'white';
        // حساب زاوية كل شريحة
        slice.style.transform = `rotate(${i * sliceAngle}deg) skewY(${90 - sliceAngle}deg)`;
        
        // ضبط النص
        const span = document.createElement('span');
        span.innerText = text;
        // تعديل زاوية النص ليظهر بشكل صحيح داخل الشريحة
        span.style.transform = `skewY(${-(90 - sliceAngle)}deg) rotate(${sliceAngle / 2}deg) translateY(-60px)`;
        
        slice.appendChild(span);
        wheel.appendChild(slice);
    });
}

function spinWheel() {
    if(isSpinning) return;
    isSpinning = true;

    const numSlices = wheelSettings.slices.length;
    const sliceAngle = 360 / numSlices;
    
    // عدد اللفات العشوائية (من 3 إلى 6 لفات) + زاوية عشوائية
    const randomSpins = Math.floor(Math.random() * 4) + 3;
    const randomDegree = Math.floor(Math.random() * 360);
    
    currentWheelRot += (randomSpins * 360) + randomDegree;
    
    const wheel = document.getElementById('wheelElement');
    wheel.style.transform = `rotate(${currentWheelRot}deg)`;

    // إخفاء النتيجة السابقة والزر
    document.getElementById('wheelResult').style.display = 'none';
    document.getElementById('spinBtn').style.display = 'none';

    // بعد انتهاء الأنيميشن (4 ثواني)
    setTimeout(() => {
        isSpinning = false;
        
        // حساب الشريحة الفائزة (حسبة رياضية لضبط الزاوية مع المؤشر العلوي)
        const actualRot = currentWheelRot % 360;
        const normalizedRot = (360 - actualRot) % 360; 
        const winningIndex = Math.floor(normalizedRot / sliceAngle);
        
        currentPrize = wheelSettings.slices[winningIndex];

        // إظهار النتيجة
        document.getElementById('winningText').innerText = currentPrize;
        document.getElementById('wheelResult').style.display = 'block';

        // إطلاق الزينة (Confetti) إذا لم يكن "حظ أوفر"
        if(!currentPrize.includes("حظ أوفر")) {
            confetti({
                particleCount: 150,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#00f2ff', '#ffffff', '#ffbb33']
            });
            showToast("لقد ربحت! 🎉", "success");
        } else {
            showToast("حظ أوفر المرة القادمة 😢", "warning");
        }

    }, 4000);
}

function claimWheelPrize() {
    if(!wheelSettings.whatsapp) {
        showToast("رقم الاستلام غير متوفر حالياً!", "error");
        return;
    }
    const msg = encodeURIComponent(`مرحباً، لقد لعبت عجلة الحظ في موقع White Store وربحت: (${currentPrize}) 🎉\nأريد استلام هديتي!`);
    window.open(`https://wa.me/${wheelSettings.whatsapp}?text=${msg}`, '_blank');
}

function closeWheelPopup() {
    document.getElementById('wheelPopup').classList.remove('show');
}

