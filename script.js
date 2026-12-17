document.addEventListener("DOMContentLoaded", () => {
    const travelOverlay = document.getElementById("travelOverlay");
    const travelText = document.getElementById("travelText");

    function navigateWithTravel(url, labelText) {
        if (!url) return;
        if (travelText && labelText) {
            travelText.innerHTML = `Traveling to <span>${labelText}</span>...`;
        }
        if (travelOverlay) {
            travelOverlay.classList.add("active");
            travelOverlay.setAttribute("aria-hidden", "false");
            setTimeout(() => {
                window.location.href = url;
            }, 520);
        } else {
            window.location.href = url;
        }
    }

    // 1. Mobile Navigation Toggle
    const hamburger = document.getElementById("hamburger");
    const navLinks = document.getElementById("navLinks");

    if (hamburger && navLinks) {
        hamburger.addEventListener("click", () => {
            const isOpen = navLinks.classList.toggle("active");
            hamburger.setAttribute("aria-expanded", String(isOpen));
        });

        navLinks.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", () => {
                navLinks.classList.remove("active");
                hamburger.setAttribute("aria-expanded", "false");
            });
        });
    }

    // 2. Interactive Gateway (index.html) -> Studio (home.html)
    const gatewayCard = document.getElementById("gatewayCard");
    const intentButtons = document.querySelectorAll(".intent-btn");
    const enterStudioBtn = document.getElementById("enterStudioBtn");
    const enterBtnText = document.getElementById("enterBtnText");
    const routeLabel = document.getElementById("selectedRouteLabel");
    const routePreviewTip = document.getElementById("routePreviewTip");
    let selectedTarget = "home.html";
    let selectedName = "Codlynx Dynamics";

    if (gatewayCard) {
        gatewayCard.addEventListener("pointermove", (e) => {
            const rect = gatewayCard.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * 100;
            const y = ((e.clientY - rect.top) / rect.height) * 100;
            gatewayCard.style.setProperty("--mx", `${x.toFixed(1)}%`);
            gatewayCard.style.setProperty("--my", `${y.toFixed(1)}%`);
        }, { passive: true });
    }

    intentButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
            intentButtons.forEach((b) => b.classList.remove("selected"));
            btn.classList.add("selected");

            selectedTarget = btn.getAttribute("data-target") || "home.html";
            selectedName = btn.getAttribute("data-route-name") || "Full Studio";
            const routeTip = btn.getAttribute("data-route-tip") || "";

            if (enterStudioBtn) enterStudioBtn.setAttribute("href", selectedTarget);
            if (enterBtnText) enterBtnText.textContent = `Go to ${selectedName}`;
            if (routeLabel) routeLabel.textContent = `Destination: ${selectedName}`;
            if (routePreviewTip && routeTip) routePreviewTip.textContent = routeTip;
        });

        btn.addEventListener("dblclick", () => {
            const target = btn.getAttribute("data-target") || "home.html";
            const name = btn.getAttribute("data-route-name") || "Codlynx Dynamics";
            navigateWithTravel(target, name);
        });
    });

    if (enterStudioBtn) {
        enterStudioBtn.addEventListener("click", (e) => {
            e.preventDefault();
            navigateWithTravel(enterStudioBtn.getAttribute("href") || selectedTarget, selectedName);
        });
    }

    const backToGateLink = document.getElementById("backToGateLink");
    if (backToGateLink) {
        backToGateLink.addEventListener("click", (e) => {
            e.preventDefault();
            navigateWithTravel("index.html", "Entry Gate");
        });
    }

    // 3. Single Conversational Lynx-Bot Controller (Bot 1)
    const guideBot = document.getElementById("guideBot");
    const botDialogue = document.getElementById("botDialogue");
    const botText = document.getElementById("botText");
    const botBoxLabel = document.getElementById("botBoxLabel");
    const botQuickReplies = document.getElementById("botQuickReplies");
    const botToggleBtn = document.getElementById("botToggleBtn");

    const botChatDrawer = document.getElementById("botChatDrawer");
    const botChatContext = document.getElementById("botChatContext");
    const botChatMessages = document.getElementById("botChatMessages");
    const botChatPrompts = document.getElementById("botChatPrompts");
    const botChatForm = document.getElementById("botChatForm");
    const botChatInput = document.getElementById("botChatInput");
    const botChatClose = document.getElementById("botChatClose");

    let lastBotMessage = "";
    let typeInterval = null;
    let talkTimer = null;
    let idleFollowupTimer = null;
    let activeBox = null;
    let pointerState = { x: null, y: null };
    let rafScheduled = false;
    let botFrozen = false;

    const botBoxes = Array.from(document.querySelectorAll("[data-bot-box]"));

    const boxFollowUps = {
        web: "Tap my body or 'Chat' if you want to tell me what kind of website you need!",
        backend: "Need APIs, databases, or forms? Tap my body and tell me what you want to build.",
        android: "Planning an Android app? Tap my body to chat about screens, features, and cost.",
        canva: "Need posters, banners, or photography? Tap my body to outline what you want.",
        planner: "Tip: Hit 'Load Into Direct Brief ↓' inside this Planner box to transfer your choices!",
        form: "Ready whenever you are—hit 'Send on WhatsApp →' to chat directly with Codlynx!",
        contact: "Prefer a quick chat? Tap WhatsApp Direct or tap my body to chat right here."
    };

    const assistantMemory = {
        initialized: false,
        projectType: "",
        features: "",
        budget: ""
    };

    function isCursorOverBotPart(target) {
        if (!target || !guideBot) return false;
        return Boolean(
            target.closest("#botDialogue") ||
            target.closest("#botChatDrawer") ||
            target.closest("#botToggleBtn") ||
            target.closest(".bot-rig")
        );
    }

    function isChatOpen() {
        return Boolean(guideBot && guideBot.classList.contains("chat-open"));
    }

    function renderQuickRepliesForBox() {
        if (!botQuickReplies) return;
        const isMuted = guideBot?.classList.contains("muted");
        botQuickReplies.innerHTML = `
            <button type="button" class="bot-reply-chip" data-bot-action="open-chat">Chat</button>
            <button type="button" class="bot-reply-chip" data-bot-action="brief-overview">Brief</button>
            <button type="button" class="bot-reply-chip" data-bot-action="toggle-mute">${isMuted ? "Show Bubble" : "Hide Bubble"}</button>
        `;
    }

    function sayBotMessage(msg, options = {}) {
        const { force = false, excited = false } = options;
        if (!guideBot || !botText || !msg) return;
        if (guideBot.classList.contains("muted") && !force) return;
        if (msg === lastBotMessage && !force) return;

        lastBotMessage = msg;
        clearInterval(typeInterval);
        clearTimeout(talkTimer);

        guideBot.classList.add("talking");
        if (excited) {
            guideBot.classList.remove("excited");
            void guideBot.offsetWidth;
            guideBot.classList.add("excited");
        }

        let idx = 0;
        botText.textContent = "";
        typeInterval = setInterval(() => {
            idx += 2;
            botText.textContent = msg.slice(0, idx);
            if (idx >= msg.length) {
                clearInterval(typeInterval);
                talkTimer = setTimeout(() => {
                    guideBot.classList.remove("talking");
                }, 450);
            }
        }, 16);
    }

    function setActiveBox(box) {
        if (!box || box === activeBox) return;
        activeBox = box;

        const boxTag = (box.getAttribute("data-bot-box") || "BOX").toUpperCase();
        if (botBoxLabel) botBoxLabel.textContent = boxTag;

        renderQuickRepliesForBox();
        sayBotMessage(box.getAttribute("data-bot-msg"), { excited: true });

        clearTimeout(idleFollowupTimer);
        const followUp = boxFollowUps[box.getAttribute("data-bot-box")];
        if (followUp && !isChatOpen()) {
            idleFollowupTimer = setTimeout(() => {
                if (activeBox === box && !botFrozen && !isChatOpen()) {
                    sayBotMessage(followUp);
                }
            }, 3400);
        }
    }

    function findBoxAtPoint(x, y) {
        let bestMatch = null;
        let smallestArea = Infinity;
        for (const box of botBoxes) {
            const rect = box.getBoundingClientRect();
            if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
                const area = rect.width * rect.height;
                if (area < smallestArea) {
                    smallestArea = area;
                    bestMatch = box;
                }
            }
        }
        return bestMatch;
    }

    function findVisibleBoxOnScroll() {
        const midY = window.innerHeight * 0.45;
        for (const box of botBoxes) {
            const rect = box.getBoundingClientRect();
            if (rect.top <= midY && rect.bottom >= midY) {
                return box;
            }
        }
        return activeBox || botBoxes[0];
    }

    function updateBotPosition() {
        rafScheduled = false;
        if (!guideBot || botFrozen || isChatOpen()) return;

        if (window.innerWidth <= 1360) {
            guideBot.style.left = "";
            guideBot.style.top = "";
            guideBot.classList.add("dock-right");
            return;
        }

        const viewportW = window.innerWidth;
        const viewportH = window.innerHeight;
        const botWidth = guideBot.offsetWidth || 256;
        const botHeight = guideBot.offsetHeight || 205;
        const edgePad = 14;

        const box = activeBox || botBoxes[0];
        const rect = box ? box.getBoundingClientRect() : {
            left: viewportW * 0.15,
            right: viewportW * 0.85,
            top: 120,
            bottom: viewportH - 120,
            height: 240
        };

        const leftOpenSpace = rect.left - edgePad;
        const rightOpenSpace = viewportW - rect.right - edgePad;
        const cursorX = pointerState.x !== null ? pointerState.x : rect.left + rect.width * 0.5;

        let placeOnLeft = cursorX <= rect.left + rect.width * 0.5;
        if (placeOnLeft && leftOpenSpace < botWidth && rightOpenSpace >= botWidth) {
            placeOnLeft = false;
        } else if (!placeOnLeft && rightOpenSpace < botWidth && leftOpenSpace >= botWidth) {
            placeOnLeft = true;
        }

        const containerEl = box ? box.closest(".container") : null;
        const containerRect = containerEl ? containerEl.getBoundingClientRect() : rect;

        let targetLeft;
        let angle;
        let flip;

        if (placeOnLeft) {
            const anchorLeft = leftOpenSpace >= botWidth ? rect.left : containerRect.left;
            targetLeft = Math.max(edgePad, Math.min(anchorLeft - botWidth - 10, viewportW - botWidth - edgePad));
            angle = -7;
            flip = 1;
            guideBot.classList.remove("dock-right");
        } else {
            const anchorRight = rightOpenSpace >= botWidth ? rect.right : containerRect.right;
            targetLeft = Math.max(edgePad, Math.min(anchorRight + 10, viewportW - botWidth - edgePad));
            angle = 7;
            flip = -1;
            guideBot.classList.add("dock-right");
        }

        const boxCenterY = rect.top + Math.min(rect.height * 0.5, 160);
        const clampedY = Math.max(115, Math.min(boxCenterY, viewportH - botHeight * 0.55));

        guideBot.style.left = `${Math.round(targetLeft)}px`;
        guideBot.style.top = `${Math.round(clampedY)}px`;
        guideBot.style.setProperty("--bot-angle", `${angle}deg`);
        guideBot.style.setProperty("--bot-flip", `${flip}`);
    }

    function scheduleBotUpdate() {
        if (botFrozen || isChatOpen()) return;
        if (!rafScheduled) {
            rafScheduled = true;
            requestAnimationFrame(updateBotPosition);
        }
    }

    function appendBotChatMessage(text, sender = "bot") {
        if (!botChatMessages || !text) return;
        const bubble = document.createElement("div");
        bubble.className = `chat-msg ${sender === "user" ? "user-msg" : "bot-msg"}`;
        bubble.textContent = text;
        botChatMessages.appendChild(bubble);
        botChatMessages.scrollTop = botChatMessages.scrollHeight;
    }

    function sendBotChatReply(text, nextChipsHtml = null, delay = 360) {
        if (!botChatMessages) return;
        const typingBubble = document.createElement("div");
        typingBubble.className = "chat-msg bot-msg typing-msg";
        typingBubble.textContent = "Lynx-Bot is thinking...";
        botChatMessages.appendChild(typingBubble);
        botChatMessages.scrollTop = botChatMessages.scrollHeight;

        setTimeout(() => {
            typingBubble.remove();
            appendBotChatMessage(text, "bot");
            if (botChatPrompts && nextChipsHtml !== null) {
                botChatPrompts.innerHTML = nextChipsHtml;
            }
        }, delay);
    }

    function getBriefOverviewText() {
        const type = assistantMemory.projectType || "any website, backend, Android app, or Canva & photography work";
        const feat = assistantMemory.features ? ` Key details noted: ${assistantMemory.features}.` : "";
        const bud = assistantMemory.budget ? ` Target budget: ${assistantMemory.budget}.` : "";
        return `Brief overview: Codlynx Dynamics works directly with you—zero middlemen—on ${type}.${feat}${bud} Tell me what specific thing you want to do and your budget, and I'll load it straight into your Direct Brief.`;
    }

    function extractSpecificTopic(rawText) {
        const lower = rawText.toLowerCase().trim();
        if (lower.includes("android") || lower.includes("app")) return "Android Studio App";
        if (lower.includes("backend") || lower.includes("api") || lower.includes("database")) return "Backend Handling";
        if (lower.includes("canva") || lower.includes("poster") || lower.includes("banner")) return "Canva Posters & Banners";
        if (lower.includes("photo") || lower.includes("shoot") || lower.includes("camera")) return "Photography";
        if (lower.includes("portfolio")) return "Portfolio Website";
        if (lower.includes("ecommerce") || lower.includes("e-commerce") || lower.includes("shop") || lower.includes("store")) {
            return "Online Store / E-Commerce Website";
        }
        if (lower.includes("booking") || lower.includes("dashboard") || lower.includes("portal")) {
            return "Web App / Dashboard";
        }
        return rawText
            .replace(/^(i want to|i need to|can you|please|create|build|make|help me with)\s+(a|an|the)?\s*/i, "")
            .trim() || "Custom Project";
    }

    function getTopicBrief(topic) {
        const t = topic.toLowerCase();
        if (t.includes("android") || t.includes("app")) {
            return "Brief on Android Studio Apps: we plan the screens, user flow, local or API data sync, and APK/project handover directly with you at your budget.";
        }
        if (t.includes("backend") || t.includes("api") || t.includes("database")) {
            return "Brief on Backend Handling: we set up clean endpoints/APIs, database schema, form validation, and server logic tailored to how your app or site works.";
        }
        if (t.includes("canva") || t.includes("poster") || t.includes("banner") || t.includes("photo")) {
            return "Brief on Canva & Photography: we align on visual style, dimensions (posters, banners, social creatives, or photo shoots), revisions, and final ready-to-use exports.";
        }
        if (t.includes("portfolio")) {
            return "Brief on Portfolio Websites: clean sections for your work, bio, skills, and direct contact/inquiry links, built responsive for mobile and desktop.";
        }
        if (t.includes("store") || t.includes("e-commerce") || t.includes("shop")) {
            return "Brief on Store / E-Commerce Sites: product catalog, categories, cart/order flow, and direct customer inquiry or checkout setup at your target cost.";
        }
        return `Brief on "${topic}": we define the exact pages or features you need, keep the scope practical for your budget, and deliver directly with zero middleman markup.`;
    }

    function looksLikeCostQuestion(text) {
        const lower = text.toLowerCase();
        return (
            lower.includes("cost") ||
            lower.includes("how much") ||
            lower.includes("price") ||
            lower.includes("pricing") ||
            lower.includes("charge") ||
            lower.includes("budget") ||
            lower.includes("estimate")
        );
    }

    function extractBudgetAmount(text) {
        const match = text.match(/(?:₹|rs\.?|inr|\$)?\s*\d[\d,]*(?:\s*(?:k|lakhs?|lac))?(?:\s*(?:-|to|–)\s*(?:₹|rs\.?|inr|\$)?\s*\d[\d,]*(?:\s*(?:k|lakhs?|lac))?)?/i);
        return match ? match[0].trim() : "";
    }

    function syncBriefForm() {
        const serviceSelectEl = document.getElementById("serviceSelect");
        const budgetInputEl = document.getElementById("budgetInput");
        const detailsInputEl = document.getElementById("detailsInput");

        if (serviceSelectEl && assistantMemory.projectType) {
            const pLower = assistantMemory.projectType.toLowerCase();
            if (pLower.includes("android")) {
                serviceSelectEl.value = "Android Studio App";
            } else if (pLower.includes("backend")) {
                serviceSelectEl.value = "Backend Handling";
            } else if (pLower.includes("canva") || pLower.includes("poster") || pLower.includes("banner")) {
                serviceSelectEl.value = "Canva Posters & Banners";
            } else if (pLower.includes("photo")) {
                serviceSelectEl.value = "Photography";
            } else {
                serviceSelectEl.value = "Website Development";
            }
        }

        if (detailsInputEl) {
            const parts = [];
            if (assistantMemory.projectType) parts.push(assistantMemory.projectType);
            if (assistantMemory.features) parts.push(`Details: ${assistantMemory.features}`);
            if (parts.length > 0) {
                detailsInputEl.value = parts.join(" | ");
            }
        }

        if (budgetInputEl && assistantMemory.budget) {
            budgetInputEl.value = assistantMemory.budget;
        }
    }

    function openBotChat(initialMode = "ask") {
        if (!guideBot) return;
        botFrozen = true;
        guideBot.classList.add("chat-open");
        guideBot.classList.remove("muted");
        renderQuickRepliesForBox();

        if (botChatDrawer) {
            botChatDrawer.setAttribute("aria-hidden", "false");
        }

        const boxHint = activeBox ? activeBox.getAttribute("data-service-name") : "";
        if (botChatContext) {
            botChatContext.textContent = boxHint ? `Help with ${boxHint}` : "What help can I do?";
        }

        if (!assistantMemory.initialized) {
            assistantMemory.initialized = true;
            if (initialMode === "brief") {
                appendBotChatMessage(
                    `What help can I do? ${getBriefOverviewText()} What specific thing do you want to do?`,
                    "bot"
                );
            } else if (boxHint) {
                appendBotChatMessage(
                    `What help can I do? I see you were checking ${boxHint}—what specific thing do you want to do, and what are the main details you have in mind?`,
                    "bot"
                );
            } else {
                appendBotChatMessage(
                    "What help can I do? Tell me what specific thing you want to do—such as a website, backend, Android app, Canva posters/banners, photography, or another idea—and share a brief about it.",
                    "bot"
                );
            }
        } else if (initialMode === "brief") {
            appendBotChatMessage(getBriefOverviewText(), "bot");
        } else {
            appendBotChatMessage("What help can I do? Tell me what specific thing you want to do next.", "bot");
        }

        if (botChatInput) {
            setTimeout(() => botChatInput.focus(), 120);
        }
    }

    function closeBotChat() {
        if (!guideBot) return;
        guideBot.classList.remove("chat-open");
        if (botChatDrawer) {
            botChatDrawer.setAttribute("aria-hidden", "true");
        }
        botFrozen = false;
        scheduleBotUpdate();
    }

    function processBotChatTurn(userText) {
        const clean = userText.trim();
        if (!clean) return;
        appendBotChatMessage(clean, "user");

        const lower = clean.toLowerCase();
        const detectedBudget = extractBudgetAmount(clean);

        if (looksLikeCostQuestion(clean) && !detectedBudget) {
            const targetName = assistantMemory.projectType || "your project";
            syncBriefForm();
            sendBotChatReply(
                `Because there are zero middlemen at Codlynx Dynamics, cost stays aligned with what you actually need for ${targetName}. Tell me your rough budget or target range and I'll shape the scope around it.`,
                `
                    <button type="button" class="desk-prompt-btn" data-bot-pick="Starter budget around ₹1,500 – ₹3,000">₹1,500 – ₹3,000</button>
                    <button type="button" class="desk-prompt-btn" data-bot-pick="Custom budget around ₹4,000 – ₹8,000">₹4,000 – ₹8,000</button>
                    <button type="button" class="desk-prompt-btn" data-bot-action="brief-overview">Brief Overview</button>
                `
            );
            return;
        }

        if (detectedBudget || (lower.includes("budget") && clean.length <= 45)) {
            assistantMemory.budget = clean;
            syncBriefForm();
            const proj = assistantMemory.projectType || "your project";
            const briefBit = assistantMemory.features ? ` (${assistantMemory.features})` : "";
            sendBotChatReply(
                `Noted—budget set to "${clean}" for ${proj}${briefBit}. I've updated your Direct Brief form. Want to jump to the brief or send on WhatsApp?`,
                `
                    <button type="button" class="desk-prompt-btn" data-bot-action="jump-brief">Go to Direct Brief ↓</button>
                    <button type="button" class="desk-prompt-btn" data-bot-action="send-wa">Send on WhatsApp ↗</button>
                    <button type="button" class="desk-prompt-btn" data-bot-action="brief-overview">Brief Overview</button>
                `
            );
            return;
        }

        if (!assistantMemory.projectType) {
            const topic = extractSpecificTopic(clean);
            assistantMemory.projectType = topic;
            syncBriefForm();

            sendBotChatReply(
                `${getTopicBrief(topic)} What specific details, pages, features, or timeline do you want for it, and what budget fits you?`,
                `
                    <button type="button" class="desk-prompt-btn" data-bot-pick="Clean design, responsive layout & direct contact setup">Clean &amp; Responsive</button>
                    <button type="button" class="desk-prompt-btn" data-bot-pick="What is the rough cost for this?">Ask Cost</button>
                    <button type="button" class="desk-prompt-btn" data-bot-action="jump-brief">Open Direct Brief ↓</button>
                `
            );
            return;
        }

        assistantMemory.features = assistantMemory.features
            ? `${assistantMemory.features}; ${clean}`
            : clean;
        syncBriefForm();

        sendBotChatReply(
            `Got it—added "${clean}" to your brief for ${assistantMemory.projectType}. ${getBriefOverviewText()} Ready to open Direct Brief or send on WhatsApp?`,
            `
                <button type="button" class="desk-prompt-btn" data-bot-action="jump-brief">Open Direct Brief ↓</button>
                <button type="button" class="desk-prompt-btn" data-bot-action="send-wa">Send on WhatsApp ↗</button>
                <button type="button" class="desk-prompt-btn" data-bot-pick="What is the rough cost for this?">Ask Cost</button>
            `
        );
    }

    // 4. Home Studio Page (home.html) Interactions + Section Routing from index.html
    if (document.body.classList.contains("studio-page")) {
        const params = new URLSearchParams(window.location.search);
        const focusParam = params.get("focus");
        const serviceParam = params.get("service");
        const serviceSelect = document.getElementById("serviceSelect");
        const budgetInput = document.getElementById("budgetInput");
        const clientNameInput = document.getElementById("clientName");
        const detailsInput = document.getElementById("detailsInput");
        const studioFeedback = document.getElementById("formFeedback");

        const focusAliasMap = {
            services: "capabilities",
            inquiry: "brief",
            builders: "capabilities",
            "why-us": "workflow",
            "web-backend": "web-card",
            android: "android-card",
            "canva-photo": "canva-card"
        };

        const serviceMap = {
            "web": "Website Development",
            "web-backend": "Website Development",
            "backend": "Backend Handling",
            "android": "Android Studio App",
            "canva-photo": "Canva Posters & Banners"
        };

        if (serviceParam && serviceMap[serviceParam] && serviceSelect) {
            serviceSelect.value = serviceMap[serviceParam];
            assistantMemory.projectType = serviceMap[serviceParam];
        }

        const resolvedFocus = focusAliasMap[focusParam] || focusParam;
        const highlightMap = {
            "web-card": "#web-card, #backend-card",
            "backend-card": "#backend-card",
            "android-card": "#android-card",
            "canva-card": "#canva-card"
        };

        if (resolvedFocus && highlightMap[resolvedFocus]) {
            document.querySelectorAll(highlightMap[resolvedFocus]).forEach((card) => {
                card.classList.add("highlighted");
            });
        } else if (serviceParam) {
            document.querySelectorAll(`.service-card[data-service="${serviceParam}"]`).forEach((card) => {
                card.classList.add("highlighted");
            });
        }

        if (resolvedFocus) {
            const targetSection = document.getElementById(resolvedFocus);
            if (targetSection) {
                setTimeout(() => {
                    targetSection.scrollIntoView({ behavior: "smooth", block: "center" });
                }, 160);
            }
        }

        let plannedService = "Website Development";
        let plannedBudget = "Starter / Student Cost";
        const planSummaryTitle = document.getElementById("planSummaryTitle");
        const planSummaryBudget = document.getElementById("planSummaryBudget");
        const planSummaryNote = document.getElementById("planSummaryNote");
        const applyPlanBtn = document.getElementById("applyPlanBtn");

        document.querySelectorAll("#plannerServicePills .planner-pill").forEach((pill) => {
            pill.addEventListener("click", () => {
                document.querySelectorAll("#plannerServicePills .planner-pill").forEach((p) => p.classList.remove("active"));
                pill.classList.add("active");
                plannedService = pill.getAttribute("data-plan-service") || plannedService;
                assistantMemory.projectType = plannedService;
                const note = pill.getAttribute("data-plan-note") || "";
                if (planSummaryTitle) planSummaryTitle.textContent = plannedService;
                if (planSummaryNote && note) {
                    planSummaryNote.textContent = `${note} 100% direct with Codlynx.`;
                }
                sayBotMessage(`Nice! You picked ${plannedService}. Tap my body if you want to outline what you need!`, { excited: true });
            });
        });

        document.querySelectorAll("#plannerBudgetPills .planner-pill").forEach((pill) => {
            pill.addEventListener("click", () => {
                document.querySelectorAll("#plannerBudgetPills .planner-pill").forEach((p) => p.classList.remove("active"));
                pill.classList.add("active");
                plannedBudget = pill.getAttribute("data-plan-budget") || plannedBudget;
                assistantMemory.budget = plannedBudget;
                if (planSummaryBudget) planSummaryBudget.textContent = plannedBudget;
                sayBotMessage(`Got it—${plannedBudget}. Hit 'Load Into Direct Brief ↓' whenever you're ready!`, { excited: true });
            });
        });

        if (applyPlanBtn) {
            applyPlanBtn.addEventListener("click", () => {
                if (serviceSelect) serviceSelect.value = plannedService;
                if (budgetInput) budgetInput.value = plannedBudget;
                const briefSection = document.getElementById("brief");
                if (briefSection) {
                    briefSection.scrollIntoView({ behavior: "smooth", block: "start" });
                }
                if (studioFeedback) {
                    studioFeedback.textContent = `Loaded "${plannedService}" (${plannedBudget}) into your brief.`;
                }
                sayBotMessage(`Loaded ${plannedService} (${plannedBudget}) right into the Direct Brief box!`, { excited: true });
            });
        }

        const stepTabs = document.querySelectorAll(".step-tab");
        const stepBadge = document.getElementById("stepBadge");
        const stepGuarantee = document.getElementById("stepGuarantee");
        const stepTitle = document.getElementById("stepTitle");
        const stepDesc = document.getElementById("stepDesc");
        const stepHighlights = document.getElementById("stepHighlights");

        const stepsData = {
            "1": {
                badge: "STEP 01 // ZERO MIDDLEMEN",
                guarantee: "Direct 1-on-1",
                title: "Tell Codlynx What You Need and What You Can Spend",
                desc: "Message Codlynx directly on WhatsApp or Email with your goal and budget. Instead of rigid agency packages, we map out the smartest way to complete your work at your cost.",
                highlights: ["No third-party commission", "Clear scope before starting", "Honest timeline"],
                bot: "Step 01: Tell Codlynx your idea and budget directly—no middleman fees!"
            },
            "2": {
                badge: "STEP 02 // DIRECT EXECUTION",
                guarantee: "Live Progress",
                title: "Codlynx Designs, Codes, and Builds With You in the Loop",
                desc: "Whether it is a website, backend setup, Android Studio app, photography, or Canva posters and banners, you see real progress directly from the builders—no middleman delays.",
                highlights: ["Direct feedback loop", "Code + visuals aligned", "Built to your budget"],
                bot: "Step 02: You get direct progress updates as we build—no middleman delays!"
            },
            "3": {
                badge: "STEP 03 // FINAL HANDOVER",
                guarantee: "Ready to Launch",
                title: "Final Review, Clean Delivery, and Ongoing Support",
                desc: "Once everything matches what you asked for, Codlynx hands over your finished files, app build, or live site cleanly—and stays reachable directly whenever you need updates.",
                highlights: ["Complete file & build handover", "No hidden charges", "Direct support anytime"],
                bot: "Step 03: Clean handover at your agreed cost, plus direct support anytime!"
            }
        };

        stepTabs.forEach((tab) => {
            tab.addEventListener("click", () => {
                stepTabs.forEach((t) => t.classList.remove("active"));
                tab.classList.add("active");
                const data = stepsData[tab.getAttribute("data-step")];
                if (!data) return;

                if (stepBadge) stepBadge.textContent = data.badge;
                if (stepGuarantee) stepGuarantee.textContent = data.guarantee;
                if (stepTitle) stepTitle.textContent = data.title;
                if (stepDesc) stepDesc.textContent = data.desc;
                if (stepHighlights) {
                    stepHighlights.innerHTML = data.highlights
                        .map((item) => `<span>${item}</span>`)
                        .join("");
                }
                sayBotMessage(data.bot, { excited: true });
            });
        });

        function selectCapabilityCard(card) {
            document.querySelectorAll(".service-card").forEach((c) => c.classList.remove("highlighted"));
            card.classList.add("highlighted");

            const chosenName = card.getAttribute("data-service-name");
            if (chosenName) {
                assistantMemory.projectType = chosenName;
            }
            if (chosenName && serviceSelect) {
                const matchingOption = Array.from(serviceSelect.options).find((opt) =>
                    opt.value.toLowerCase().includes(chosenName.toLowerCase().split(" ")[0])
                );
                if (matchingOption) {
                    serviceSelect.value = matchingOption.value;
                }
            }

            const briefSection = document.getElementById("brief");
            if (briefSection) {
                briefSection.scrollIntoView({ behavior: "smooth", block: "start" });
            }
            if (studioFeedback && chosenName) {
                studioFeedback.textContent = `Selected "${chosenName}" for your Codlynx brief.`;
            }
            if (chosenName) {
                sayBotMessage(`Awesome choice! I selected "${chosenName}" in the Direct Brief box for you.`, { excited: true });
            }
        }

        document.querySelectorAll(".service-card").forEach((card) => {
            card.addEventListener("click", () => selectCapabilityCard(card));
            card.addEventListener("keydown", (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    selectCapabilityCard(card);
                }
            });
        });

        document.querySelectorAll(".budget-chip").forEach((chip) => {
            chip.addEventListener("click", () => {
                document.querySelectorAll(".budget-chip").forEach((c) => c.classList.remove("active"));
                chip.classList.add("active");
                const preset = chip.getAttribute("data-budget") || "";
                assistantMemory.budget = preset;
                if (budgetInput) {
                    budgetInput.value = preset;
                    budgetInput.focus();
                }
                sayBotMessage(`Applied "${preset}"! Add your name and hit Send on WhatsApp or Email.`, { excited: true });
            });
        });

        if (clientNameInput) {
            clientNameInput.addEventListener("focus", () => {
                sayBotMessage("Type your name here so Codlynx knows who they're chatting with!");
            });
            clientNameInput.addEventListener("blur", () => {
                const nameVal = clientNameInput.value.trim();
                if (nameVal) {
                    sayBotMessage(`Nice to meet you, ${nameVal}! Now set your budget or choose what you need.`);
                }
            });
        }

        if (budgetInput) {
            budgetInput.addEventListener("focus", () => {
                sayBotMessage("Enter whatever budget works for you—Codlynx shapes the build around your cost.");
            });
        }

        if (serviceSelect) {
            serviceSelect.addEventListener("change", () => {
                assistantMemory.projectType = serviceSelect.value;
                sayBotMessage(`Switched service to "${serviceSelect.value}". Tell us a bit about it below!`, { excited: true });
            });
        }

        if (detailsInput) {
            detailsInput.addEventListener("focus", () => {
                sayBotMessage("Share your idea or deadline in short—then send via WhatsApp or Email!");
            });
        }
    }

    // 5. Attach Bot 1 Movement, Hover Vibration, Body Click Prompt & Chat Listeners
    if (guideBot && botBoxes.length > 0) {
        if (botDialogue) {
            botDialogue.addEventListener("pointerenter", () => {
                botFrozen = true;
            });
            botDialogue.addEventListener("pointerleave", (e) => {
                if (isChatOpen()) return;
                if (!e.relatedTarget || !guideBot.contains(e.relatedTarget)) {
                    botFrozen = false;
                    scheduleBotUpdate();
                }
            });
        }

        if (botChatDrawer) {
            botChatDrawer.addEventListener("pointerenter", () => {
                botFrozen = true;
            });
        }

        if (botToggleBtn) {
            botToggleBtn.addEventListener("pointerenter", () => {
                botFrozen = true;
            });
            botToggleBtn.addEventListener("pointerleave", (e) => {
                if (isChatOpen()) return;
                if (!e.relatedTarget || !guideBot.contains(e.relatedTarget)) {
                    botFrozen = false;
                    scheduleBotUpdate();
                }
            });
        }

        guideBot.addEventListener("pointerleave", () => {
            if (isChatOpen()) return;
            botFrozen = false;
            scheduleBotUpdate();
        });

        botBoxes.forEach((box) => {
            box.addEventListener("pointerenter", (e) => {
                if (botFrozen || isChatOpen() || isCursorOverBotPart(e.target)) return;
                pointerState.x = e.clientX;
                pointerState.y = e.clientY;
                setActiveBox(box);
                scheduleBotUpdate();
            });

            box.addEventListener("focusin", () => {
                if (botFrozen || isChatOpen()) return;
                setActiveBox(box);
                scheduleBotUpdate();
            });
        });

        document.addEventListener("pointermove", (e) => {
            pointerState.x = e.clientX;
            pointerState.y = e.clientY;

            if (isCursorOverBotPart(e.target) || isChatOpen()) {
                botFrozen = true;
                return;
            }

            if (botFrozen) {
                botFrozen = false;
            }

            const hitBox = findBoxAtPoint(e.clientX, e.clientY);
            if (hitBox && hitBox !== activeBox) {
                setActiveBox(hitBox);
            }
            scheduleBotUpdate();
        }, { passive: true });

        if (botQuickReplies) {
            botQuickReplies.addEventListener("click", (e) => {
                const chip = e.target.closest("[data-bot-action]");
                if (!chip) return;
                e.stopPropagation();
                const action = chip.getAttribute("data-bot-action");

                if (action === "open-chat") {
                    openBotChat("ask");
                } else if (action === "brief-overview") {
                    openBotChat("brief");
                } else if (action === "toggle-mute") {
                    const isMuted = guideBot.classList.toggle("muted");
                    renderQuickRepliesForBox();
                    if (!isMuted) {
                        sayBotMessage("What help can I do? Tap my body anytime to chat!", { force: true, excited: true });
                    }
                }
            }, true);
        }

        if (botToggleBtn) {
            botToggleBtn.addEventListener("click", () => {
                guideBot.classList.remove("muted");
                renderQuickRepliesForBox();
                sayBotMessage("What help can I do? Let's chat!", { force: true, excited: true });
                openBotChat("ask");
            });
        }

        if (botChatClose) {
            botChatClose.addEventListener("click", closeBotChat);
        }

        if (botChatPrompts) {
            botChatPrompts.addEventListener("click", (e) => {
                const pickBtn = e.target.closest("[data-bot-pick]");
                if (pickBtn) {
                    processBotChatTurn(pickBtn.getAttribute("data-bot-pick"));
                    return;
                }

                const actionBtn = e.target.closest("[data-bot-action]");
                if (!actionBtn) return;
                const act = actionBtn.getAttribute("data-bot-action");

                if (act === "brief-overview") {
                    appendBotChatMessage(getBriefOverviewText(), "bot");
                } else if (act === "jump-brief") {
                    syncBriefForm();
                    const briefEl = document.getElementById("brief");
                    if (briefEl) briefEl.scrollIntoView({ behavior: "smooth", block: "start" });
                } else if (act === "send-wa") {
                    syncBriefForm();
                    const waBtn = document.getElementById("sendWhatsAppBtn");
                    if (waBtn) waBtn.click();
                }
            });
        }

        if (botChatForm && botChatInput) {
            botChatForm.addEventListener("submit", (e) => {
                e.preventDefault();
                const query = botChatInput.value.trim();
                if (!query) return;
                botChatInput.value = "";
                processBotChatTurn(query);
            });
        }

        const firstBotBody = guideBot.querySelector("#botToggleBtn") || guideBot;
        let vibTimeout = null;

        function triggerFirstBotVibration() {
            guideBot.classList.add("vibrating");
            clearTimeout(vibTimeout);
            vibTimeout = setTimeout(() => {
                guideBot.classList.remove("vibrating");
            }, 360);
        }

        firstBotBody.addEventListener("pointerenter", triggerFirstBotVibration);
        firstBotBody.addEventListener("pointermove", triggerFirstBotVibration, { passive: true });

        window.addEventListener("scroll", () => {
            if (botFrozen || isChatOpen()) return;
            const visibleBox =
                pointerState.x !== null && pointerState.y !== null && window.innerWidth > 1360
                    ? findBoxAtPoint(pointerState.x, pointerState.y)
                    : findVisibleBoxOnScroll();

            if (visibleBox && visibleBox !== activeBox) {
                setActiveBox(visibleBox);
            }
            scheduleBotUpdate();
        }, { passive: true });

        window.addEventListener("resize", scheduleBotUpdate);

        setActiveBox(botBoxes[0]);
        scheduleBotUpdate();
    }

    // 6. Scroll Reveal Observer
    const revealElements = document.querySelectorAll(".reveal");
    if (revealElements.length > 0 && "IntersectionObserver" in window) {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.1 }
        );

        revealElements.forEach((el) => observer.observe(el));
    } else {
        revealElements.forEach((el) => el.classList.add("visible"));
    }

    // 7. Direct Brief Form (WhatsApp & Email)
    const inquiryForm = document.getElementById("quickInquiryForm");
    const sendWhatsAppBtn = document.getElementById("sendWhatsAppBtn");
    const formFeedback = document.getElementById("formFeedback");

    function buildInquiryMessage() {
        const name = document.getElementById("clientName")?.value.trim() || "Visitor";
        const service = document.getElementById("serviceSelect")?.value || "Project";
        const budget = document.getElementById("budgetInput")?.value.trim() || "To be discussed";
        const details = document.getElementById("detailsInput")?.value.trim() || "Direct brief with Codlynx Dynamics";

        return (
            `Hi Codlynx Dynamics,\n` +
            `Name: ${name}\n` +
            `Need: ${service}\n` +
            `Budget / Target Cost: ${budget}\n` +
            `Summary: ${details}`
        );
    }

    if (inquiryForm) {
        inquiryForm.addEventListener("submit", (e) => {
            e.preventDefault();
            const message = buildInquiryMessage();
            const subject = encodeURIComponent("Codlynx Dynamics — Direct Brief");
            const body = encodeURIComponent(message);

            if (formFeedback) {
                formFeedback.textContent = "Opening your email app to send directly to Codlynx...";
            }
            sayBotMessage("Opening your email app so your brief goes straight to Codlynx!", { force: true, excited: true });
            window.location.href = `mailto:codlynxdynamics@gmail.com?subject=${subject}&body=${body}`;
        });
    }

    if (sendWhatsAppBtn) {
        sendWhatsAppBtn.addEventListener("click", () => {
            const message = encodeURIComponent(buildInquiryMessage());
            if (formFeedback) {
                formFeedback.textContent = "Opening WhatsApp to chat directly with Codlynx...";
            }
            sayBotMessage("Launching WhatsApp chat with Codlynx Dynamics!", { force: true, excited: true });
            window.open(`https://wa.me/916385303741?text=${message}`, "_blank", "noopener,noreferrer");
        });
    }

    // 8. Responsive Interactive Particle Canvas
    const canvas = document.getElementById("bgCanvas");
    if (canvas) {
        const ctx = canvas.getContext("2d");
        let width = (canvas.width = window.innerWidth);
        let height = (canvas.height = window.innerHeight);
        const pointer = { x: null, y: null };

        const particleCount = window.innerWidth < 600 ? 24 : 48;
        const particles = Array.from({ length: particleCount }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            r: Math.random() * 2.1 + 0.8,
            vx: (Math.random() - 0.5) * 0.42,
            vy: (Math.random() - 0.5) * 0.42
        }));

        window.addEventListener("resize", () => {
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
        });

        window.addEventListener("pointermove", (e) => {
            pointer.x = e.clientX;
            pointer.y = e.clientY;
        }, { passive: true });

        function renderParticles() {
            ctx.clearRect(0, 0, width, height);

            for (const p of particles) {
                p.x += p.vx;
                p.y += p.vy;

                if (p.x < 0 || p.x > width) p.vx *= -1;
                if (p.y < 0 || p.y > height) p.vy *= -1;

                if (pointer.x !== null && pointer.y !== null) {
                    const dx = pointer.x - p.x;
                    const dy = pointer.y - p.y;
                    const dist = Math.hypot(dx, dy);
                    if (dist < 130 && dist > 1) {
                        p.x -= (dx / dist) * 0.35;
                        p.y -= (dy / dist) * 0.35;
                    }
                }

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = "rgba(34, 211, 238, 0.45)";
                ctx.fill();
            }

            requestAnimationFrame(renderParticles);
        }

        renderParticles();
    }

    // 9. Gateway QR Codes + 360° Dual-Sided Card Viewer & Combined PNG Download
    const WHATSAPP_QR_URL = "https://wa.me/916385303741?text=Hi%20Codlynx%20Dynamics%2C%20I%20want%20to%20talk%20directly%20about%20a%20project.";
    const SITE_QR_URL = WHATSAPP_QR_URL;

    function drawMiniQrPattern(targetCanvas, seedText, accentHex = "#061426") {
        if (!targetCanvas) return;
        const ctx = targetCanvas.getContext("2d");
        if (!ctx) return;

        const size = 21;
        const w = targetCanvas.width;
        const h = targetCanvas.height;
        const pad = Math.round(w * 0.08);
        const cell = (w - pad * 2) / size;

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);

        let hash = 2166136261;
        for (let i = 0; i < seedText.length; i++) {
            hash ^= seedText.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }

        function isFinder(r, c) {
            return (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
        }

        ctx.fillStyle = accentHex;
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                if (isFinder(r, c)) {
                    const edge = r === 0 || r === 6 || c === 0 || c === 6 ||
                        (r < 7 && (c === size - 7 || c === size - 1)) ||
                        (r >= size - 7 && (c === 0 || c === 6));
                    const center = (r >= 2 && r <= 4 && c >= 2 && c <= 4) ||
                        (r >= 2 && r <= 4 && c >= size - 5 && c <= size - 3) ||
                        (r >= size - 5 && r <= size - 3 && c >= 2 && c <= 4);
                    if (edge || center) {
                        ctx.fillRect(pad + c * cell, pad + r * cell, Math.ceil(cell), Math.ceil(cell));
                    }
                } else {
                    hash = (Math.imul(hash ^ (r * 31 + c * 17), 1103515245) + 12345) >>> 0;
                    if ((hash % 3) !== 0) {
                        ctx.fillRect(pad + c * cell, pad + r * cell, Math.ceil(cell), Math.ceil(cell));
                    }
                }
            }
        }
    }

    const qrCard360Canvas = document.getElementById("qrCard360");
    const qrWhatsAppCanvas = document.getElementById("qrWhatsApp");
    const cardFrontQr = document.getElementById("cardFrontQr");
    const cardBackQr = document.getElementById("cardBackQr");

    let card360Url = "index.html?card360=1";
    try {
        card360Url = new URL("index.html?card360=1", window.location.href).href;
    } catch (_) {
        // Fallback when opened via unusual local path
    }

    if (qrCard360Canvas) drawMiniQrPattern(qrCard360Canvas, card360Url, "#09172a");
    if (qrWhatsAppCanvas) drawMiniQrPattern(qrWhatsAppCanvas, WHATSAPP_QR_URL, "#062e22");
    if (cardFrontQr) drawMiniQrPattern(cardFrontQr, SITE_QR_URL, "#09172a");
    if (cardBackQr) drawMiniQrPattern(cardBackQr, WHATSAPP_QR_URL, "#062e22");

    const card360Modal = document.getElementById("card360Modal");
    const open360ModalBtn = document.getElementById("open360ModalBtn");
    const close360ModalBtn = document.getElementById("close360ModalBtn");
    const card360Stage = document.getElementById("card360Stage");
    const card360Object = document.getElementById("card360Object");
    const card360Slider = document.getElementById("card360Slider");
    const card360AngleLabel = document.getElementById("card360AngleLabel");
    const card360Controls = document.getElementById("card360Controls");
    const mode360Btn = document.getElementById("mode360Btn");
    const modeBothSidesBtn = document.getElementById("modeBothSidesBtn");
    const download360CardBtn = document.getElementById("download360CardBtn");
    const spin360AutoBtn = document.getElementById("spin360AutoBtn");

    let currentAngle = 0;
    let spinAnimId = null;

    function setCardViewMode(mode) {
        if (!card360Modal) return;
        const isBoth = mode === "both";
        card360Modal.classList.toggle("both-sides-mode", isBoth);
        if (mode360Btn) mode360Btn.classList.toggle("active", !isBoth);
        if (modeBothSidesBtn) modeBothSidesBtn.classList.toggle("active", isBoth);
        if (card360Controls) card360Controls.style.display = isBoth ? "none" : "flex";
        if (spin360AutoBtn) spin360AutoBtn.style.display = isBoth ? "none" : "inline-flex";

        if (isBoth) {
            stopAutoSpin();
            if (card360Object) card360Object.style.setProperty("--rotY", "0deg");
        } else {
            applyCardRotation(currentAngle);
        }
    }

    function applyCardRotation(deg) {
        let normalized = ((deg + 180) % 360 + 360) % 360 - 180;
        if (Math.abs(normalized) === 180 && deg < 0) normalized = -180;
        currentAngle = Math.round(normalized);
        if (card360Object && !card360Modal?.classList.contains("both-sides-mode")) {
            card360Object.style.setProperty("--rotY", `${currentAngle}deg`);
        }
        if (card360Slider) card360Slider.value = String(currentAngle);
        if (card360AngleLabel) card360AngleLabel.textContent = `${currentAngle}°`;
    }

    function stopAutoSpin() {
        if (spinAnimId) {
            cancelAnimationFrame(spinAnimId);
            spinAnimId = null;
        }
    }

    function open360Viewer() {
        if (!card360Modal) return;
        card360Modal.classList.add("open");
        card360Modal.setAttribute("aria-hidden", "false");
        setCardViewMode("360");
        applyCardRotation(0);
    }

    function close360Viewer() {
        if (!card360Modal) return;
        stopAutoSpin();
        card360Modal.classList.remove("open");
        card360Modal.setAttribute("aria-hidden", "true");
    }

    if (open360ModalBtn) open360ModalBtn.addEventListener("click", open360Viewer);
    if (qrCard360Canvas) {
        qrCard360Canvas.style.cursor = "pointer";
        qrCard360Canvas.addEventListener("click", open360Viewer);
    }
    if (close360ModalBtn) close360ModalBtn.addEventListener("click", close360Viewer);
    if (card360Modal) {
        card360Modal.addEventListener("click", (e) => {
            if (e.target === card360Modal) close360Viewer();
        });
    }
    if (mode360Btn) mode360Btn.addEventListener("click", () => setCardViewMode("360"));
    if (modeBothSidesBtn) modeBothSidesBtn.addEventListener("click", () => setCardViewMode("both"));

    if (card360Slider) {
        card360Slider.addEventListener("input", () => {
            if (card360Modal?.classList.contains("both-sides-mode")) return;
            stopAutoSpin();
            applyCardRotation(Number(card360Slider.value));
        });
    }

    if (card360Stage) {
        let dragging = false;
        let lastX = 0;

        card360Stage.addEventListener("pointerdown", (e) => {
            if (card360Modal?.classList.contains("both-sides-mode")) return;
            stopAutoSpin();
            dragging = true;
            lastX = e.clientX;
            card360Stage.setPointerCapture(e.pointerId);
        });
        card360Stage.addEventListener("pointermove", (e) => {
            if (!dragging) return;
            const dx = e.clientX - lastX;
            lastX = e.clientX;
            applyCardRotation(currentAngle + dx * 1.1);
        });
        card360Stage.addEventListener("pointerup", () => {
            dragging = false;
        });
    }

    if (spin360AutoBtn) {
        spin360AutoBtn.addEventListener("click", () => {
            if (card360Modal?.classList.contains("both-sides-mode")) return;
            stopAutoSpin();
            let steps = 0;
            const totalSteps = 60;
            const startAngle = currentAngle;

            function stepSpin() {
                steps++;
                applyCardRotation(startAngle + (steps / totalSteps) * 360);
                if (steps < totalSteps) {
                    spinAnimId = requestAnimationFrame(stepSpin);
                } else {
                    spinAnimId = null;
                    applyCardRotation(startAngle);
                }
            }
            spinAnimId = requestAnimationFrame(stepSpin);
        });
    }

    function roundRectPath(ctx, x, y, w, h, r) {
        const radius = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + w, y, x + w, y + h, radius);
        ctx.arcTo(x + w, y + h, x, y + h, radius);
        ctx.arcTo(x, y + h, x, y, radius);
        ctx.arcTo(x, y, x + w, y, radius);
        ctx.closePath();
    }

    function drawQrBoxOnExport(ctx, qrCanvas, x, y, boxW, boxH, borderColor, labelText, labelColor) {
        ctx.save();
        roundRectPath(ctx, x, y, boxW, boxH, 14);
        ctx.fillStyle = "#060d19";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = borderColor;
        ctx.stroke();

        const qrSize = Math.min(boxW - 22, boxH - 36);
        const qrX = x + (boxW - qrSize) / 2;
        const qrY = y + 10;

        ctx.fillStyle = "#ffffff";
        roundRectPath(ctx, qrX, qrY, qrSize, qrSize, 8);
        ctx.fill();

        if (qrCanvas && qrCanvas.width > 0) {
            ctx.drawImage(qrCanvas, qrX + 4, qrY + 4, qrSize - 8, qrSize - 8);
        }

        ctx.fillStyle = labelColor;
        ctx.font = "700 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(labelText, x + boxW / 2, y + boxH - 11);
        ctx.restore();
    }

    function drawCardSideOnCanvas(ctx, x, y, w, h, side, logoImg) {
        const isFront = side === "front";
        ctx.save();
        roundRectPath(ctx, x, y, w, h, 24);

        const grad = ctx.createLinearGradient(x, y, x + w, y + h);
        if (isFront) {
            grad.addColorStop(0, "#0b182e");
            grad.addColorStop(1, "#050a15");
        } else {
            grad.addColorStop(0, "#171235");
            grad.addColorStop(1, "#090b17");
        }
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = isFront ? "rgba(34, 211, 238, 0.65)" : "rgba(167, 139, 250, 0.65)";
        ctx.stroke();
        ctx.clip();

        const glow = ctx.createRadialGradient(
            x + w * 0.82,
            y + h * 0.2,
            10,
            x + w * 0.82,
            y + h * 0.2,
            w * 0.55
        );
        if (isFront) {
            glow.addColorStop(0, "rgba(34, 211, 238, 0.22)");
            glow.addColorStop(1, "rgba(34, 211, 238, 0)");
        } else {
            glow.addColorStop(0, "rgba(167, 139, 250, 0.24)");
            glow.addColorStop(1, "rgba(167, 139, 250, 0)");
        }
        ctx.fillStyle = glow;
        ctx.fillRect(x, y, w, h);

        const padX = 32;
        const topY = y + 28;
        const qrW = 112;
        const qrH = 132;
        const qrX = x + w - padX - qrW;
        const qrY = y + 114;

        if (isFront) {
            const logoBoxSize = 58;
            if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
                ctx.drawImage(logoImg, x + padX, topY, logoBoxSize, logoBoxSize);
            } else {
                roundRectPath(ctx, x + padX, topY, logoBoxSize, logoBoxSize, 14);
                const logoGrad = ctx.createLinearGradient(x + padX, topY, x + padX + logoBoxSize, topY + logoBoxSize);
                logoGrad.addColorStop(0, "#22d3ee");
                logoGrad.addColorStop(1, "#a78bfa");
                ctx.fillStyle = logoGrad;
                ctx.fill();
                ctx.fillStyle = "#041018";
                ctx.font = "800 22px 'Plus Jakarta Sans', sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("CD", x + padX + logoBoxSize / 2, topY + logoBoxSize / 2);
            }

            const brandTextX = x + padX + logoBoxSize + 16;
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
            ctx.fillStyle = "#f8fafc";
            ctx.font = "800 22px 'Plus Jakarta Sans', sans-serif";
            ctx.fillText("CODLYNX DYNAMICS", brandTextX, topY + 4);

            ctx.fillStyle = "#94a3b8";
            ctx.font = "500 13px 'Plus Jakarta Sans', sans-serif";
            ctx.fillText("Zero Middlemen • Built at Your Cost", brandTextX, topY + 34);

            const badgeText = "DIRECT EXECUTION";
            ctx.font = "700 11px 'JetBrains Mono', monospace";
            const badgeW = ctx.measureText(badgeText).width + 24;
            const badgeH = 28;
            const badgeX = x + w - padX - badgeW;
            const badgeY = topY + 12;
            roundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 999);
            ctx.fillStyle = "rgba(34, 211, 238, 0.14)";
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = "rgba(34, 211, 238, 0.65)";
            ctx.stroke();
            ctx.fillStyle = "#67e8f9";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.5);

            drawQrBoxOnExport(
                ctx,
                cardFrontQr,
                qrX,
                qrY,
                qrW,
                qrH,
                "rgba(34, 211, 238, 0.72)",
                "SCAN TO VISIT SITE",
                "#67e8f9"
            );

            const copyMaxW = qrX - (x + padX) - 24;
            ctx.textAlign = "left";
            ctx.textBaseline = "top";
            ctx.fillStyle = "#f8fafc";
            ctx.font = "800 26px 'Plus Jakarta Sans', sans-serif";
            ctx.fillText("Direct Builders.", x + padX, y + 122);
            ctx.fillStyle = "#22d3ee";
            ctx.fillText("Transparent Cost.", x + padX, y + 152);

            ctx.fillStyle = "#cbd5e1";
            ctx.font = "400 14px 'Plus Jakarta Sans', sans-serif";
            const desc = "One-on-one digital execution without agency markups—tailored directly to your budget.";
            const words = desc.split(" ");
            let line = "";
            let lineY = y + 190;
            for (const word of words) {
                const test = line ? `${line} ${word}` : word;
                if (ctx.measureText(test).width > copyMaxW) {
                    ctx.fillText(line, x + padX, lineY);
                    line = word;
                    lineY += 20;
                } else {
                    line = test;
                }
            }
            if (line) ctx.fillText(line, x + padX, lineY);
        } else {
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#c4b5fd";
            ctx.font = "800 22px 'Plus Jakarta Sans', sans-serif";
            ctx.fillText("WHAT WE DELIVER", x + padX, topY + 20);

            const badgeText = "YOUR BUDGET • YOUR CODE";
            ctx.font = "700 11px 'JetBrains Mono', monospace";
            const badgeW = ctx.measureText(badgeText).width + 24;
            const badgeH = 28;
            const badgeX = x + w - padX - badgeW;
            const badgeY = topY + 6;
            roundRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 999);
            ctx.fillStyle = "rgba(167, 139, 250, 0.15)";
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = "rgba(167, 139, 250, 0.65)";
            ctx.stroke();
            ctx.fillStyle = "#e9d5ff";
            ctx.textAlign = "center";
            ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + badgeH / 2 + 0.5);

            drawQrBoxOnExport(
                ctx,
                cardBackQr,
                qrX,
                qrY,
                qrW,
                qrH,
                "rgba(52, 211, 153, 0.78)",
                "SCAN TO CHAT DIRECT",
                "#6ee7b7"
            );

            const items = [
                "🌐 Website Development & Hosting Setup",
                "⚙️ Backend APIs, Databases & Logic",
                "📱 Native Android Studio App Creation",
                "📸 Photography, Canva Posters & Banners"
            ];
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillStyle = "#f1f5f9";
            ctx.font = "500 15px 'Plus Jakarta Sans', sans-serif";
            items.forEach((item, idx) => {
                ctx.fillText(item, x + padX, y + 128 + idx * 31);
            });
        }

        const footY = y + h - 54;
        ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + padX, footY);
        ctx.lineTo(x + w - padX, footY);
        ctx.stroke();

        ctx.fillStyle = "#f1f5f9";
        ctx.font = "600 14px 'Plus Jakarta Sans', sans-serif";
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        ctx.fillText(
            isFront ? "📞 +91 63853 03741" : "💬 WhatsApp / Call: +91 63853 03741",
            x + padX,
            footY + 26
        );
        ctx.textAlign = "right";
        ctx.fillText("✉️ codlynxdynamics@gmail.com", x + w - padX, footY + 26);

        ctx.restore();
    }

    function exportBothSidesCard(logoImg) {
        const scale = 2;
        const cardW = 540;
        const cardH = 320;
        const gap = 28;
        const pad = 24;

        const exportCanvas = document.createElement("canvas");
        exportCanvas.width = (pad * 2 + cardW * 2 + gap) * scale;
        exportCanvas.height = (pad * 2 + cardH) * scale;
        const ctx = exportCanvas.getContext("2d");
        if (!ctx) return;

        ctx.scale(scale, scale);
        ctx.fillStyle = "#050811";
        ctx.fillRect(0, 0, pad * 2 + cardW * 2 + gap, pad * 2 + cardH);

        drawCardSideOnCanvas(ctx, pad, pad, cardW, cardH, "front", logoImg);
        drawCardSideOnCanvas(ctx, pad + cardW + gap, pad, cardW, cardH, "back", logoImg);

        const dataUrl = exportCanvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.download = "Codlynx-Dynamics-Company-Card-Both-Sides.png";
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        link.remove();
    }

    if (download360CardBtn) {
        download360CardBtn.addEventListener("click", () => {
            const domLogo = document.querySelector(".card360-front .biz-logo");
            const usableDomLogo = domLogo && domLogo.complete && domLogo.naturalWidth > 0 ? domLogo : null;

            try {
                exportBothSidesCard(usableDomLogo);
                return;
            } catch (_) {
                // Retry without logo if image taints the canvas (e.g., on file://)
            }

            try {
                exportBothSidesCard(null);
            } catch (err) {
                console.error("Card PNG export failed:", err);
            }
        });
    }

    let autoOpen360 = false;
    try {
        autoOpen360 = new URLSearchParams(window.location.search).get("card360") === "1";
    } catch (_) {
        autoOpen360 = false;
    }
    if (autoOpen360) {
        setTimeout(open360Viewer, 250);
    }
});
