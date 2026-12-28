
// ==========================================
// API CONFIGURATION
// ==========================================

window.API_URL = [
    "localhost",
    "127.0.0.1"
].includes(window.location.hostname)
    ? "http://127.0.0.1:8000"
    : "https://algomancer-backend.onrender.com";

const API_URL = window.API_URL;


// ==========================================
// 24. GENERAL AI CHATBOT
// ==========================================

function initializeAlgomancerChatbot() {

    // Prevent duplicate initialization.
    if (window.algomancerChatbotInitialized) {
        return;
    }

    // ==========================================
    // HTML ELEMENTS
    // ==========================================

    const chatMessages =
        document.getElementById("chatMessages");

    const chatInput =
        document.getElementById("chatInput");

    const sendChatButton =
        document.getElementById("sendChatButton");

    const newChatButton =
        document.getElementById("newChatButton");

    const clearChatButton =
        document.getElementById("clearChatButton");

    const chatTypingIndicator =
        document.getElementById("chatTypingIndicator");

    const chatCharacterCount =
        document.getElementById("chatCharacterCount");

    const chatStatus =
        document.getElementById("chatStatus");

    const requiredElements = [
        chatMessages,
        chatInput,
        sendChatButton,
        newChatButton,
        clearChatButton,
        chatTypingIndicator,
        chatCharacterCount,
        chatStatus
    ];

    if (requiredElements.some(element => !element)) {

        console.error(
            "Chatbot initialization failed. Check the HTML element IDs."
        );

        return;
    }

    window.algomancerChatbotInitialized = true;

    sendChatButton.type = "button";
    newChatButton.type = "button";
    clearChatButton.type = "button";

    // ==========================================
    // INITIAL STATE
    // ==========================================

    let chatHistory = [];

    let isChatLoading = false;

    const MAX_MESSAGE_LENGTH = 12000;

    const MAX_HISTORY_MESSAGES = 20;

    const originalSendButtonHTML =
        sendChatButton.innerHTML;

    // ==========================================
    // STATUS MESSAGE
    // ==========================================

    function showChatStatus(message, type = "") {

        chatStatus.textContent = message;

        chatStatus.className = type
            ? `status-message ${type}`
            : "status-message";
    }

    function clearChatStatus() {

        chatStatus.textContent = "";

        chatStatus.className = "status-message";
    }

    // ==========================================
    // SCROLL CHAT
    // ==========================================

    function scrollChatToBottom() {

        chatMessages.scrollTop =
            chatMessages.scrollHeight;
    }

    // ==========================================
    // MARKDOWN RENDERING
    // ==========================================

    function renderChatMarkdown(content) {

        if (
            typeof marked !== "undefined" &&
            typeof DOMPurify !== "undefined"
        ) {

            try {

                const html = marked.parse(content);

                return DOMPurify.sanitize(html);

            } catch (error) {

                console.error(
                    "Markdown rendering error:",
                    error
                );
            }
        }

        const safeText =
            document.createElement("div");

        safeText.textContent = content;

        return safeText.innerHTML.replace(/\n/g, "<br>");
    }

    // ==========================================
    // CREATE CHAT MESSAGE
    // ==========================================

    function createChatMessage(role, content) {

        const messageWrapper =
            document.createElement("div");

        messageWrapper.className =
            `chat-message ${role}-message`;

        const messageAvatar =
            document.createElement("div");

        messageAvatar.className =
            "chat-message-avatar";

        messageAvatar.textContent =
            role === "user" ? "You" : "✦";

        const messageContent =
            document.createElement("div");

        messageContent.className =
            "chat-message-content";

        const messageBody =
            document.createElement("div");

        messageBody.className =
            "chat-message-body";

        if (role === "assistant") {

            messageBody.innerHTML =
                renderChatMarkdown(content);

        } else {

            messageBody.textContent = content;
        }

        messageContent.appendChild(messageBody);

        // ==========================================
        // COPY ASSISTANT MESSAGE
        // ==========================================

        if (role === "assistant") {

            const messageActions =
                document.createElement("div");

            messageActions.className =
                "chat-message-actions";

            const copyButton =
                document.createElement("button");

            copyButton.type = "button";

            copyButton.className =
                "chat-copy-button";

            copyButton.textContent = "Copy";

            copyButton.addEventListener(
                "click",
                async () => {

                    try {

                        await navigator.clipboard.writeText(
                            content
                        );

                        copyButton.textContent = "Copied!";

                        setTimeout(() => {

                            copyButton.textContent = "Copy";

                        }, 1500);

                    } catch (error) {

                        console.error(
                            "Copy error:",
                            error
                        );

                        copyButton.textContent = "Failed";
                    }
                }
            );

            messageActions.appendChild(copyButton);

            messageContent.appendChild(messageActions);
        }

        messageWrapper.appendChild(messageAvatar);

        messageWrapper.appendChild(messageContent);

        chatMessages.appendChild(messageWrapper);

        scrollChatToBottom();
    }

    // ==========================================
    // TYPING INDICATOR
    // ==========================================

    function showChatTyping(isTyping) {

        chatTypingIndicator.hidden = !isTyping;

        if (isTyping) {
            scrollChatToBottom();
        }
    }

    // ==========================================
    // CHARACTER COUNT
    // ==========================================

    function updateChatCharacterCount() {

        chatCharacterCount.textContent =
            `${chatInput.value.length} / ${MAX_MESSAGE_LENGTH}`;
    }

    // ==========================================
    // LOADING STATE
    // ==========================================

    function setChatLoading(isLoading) {

        isChatLoading = isLoading;

        sendChatButton.disabled = isLoading;

        chatInput.disabled = isLoading;

        if (isLoading) {

            sendChatButton.textContent = "Sending...";

        } else {

            sendChatButton.innerHTML =
                originalSendButtonHTML;
        }
    }

    // ==========================================
    // REMOVE WELCOME MESSAGE
    // ==========================================

    function removeChatWelcome() {

        const welcomeMessage =
            document.getElementById("chatWelcome");

        if (welcomeMessage) {
            welcomeMessage.remove();
        }
    }

    // ==========================================
    // BACKEND ERROR HANDLING
    // ==========================================

    function getBackendError(data, status) {

        if (
            data &&
            typeof data.detail === "string"
        ) {
            return data.detail;
        }

        if (
            data &&
            Array.isArray(data.detail)
        ) {

            return data.detail
                .map(item => item.msg || JSON.stringify(item))
                .join(", ");
        }

        if (
            data &&
            typeof data.message === "string"
        ) {
            return data.message;
        }

        return `Backend returned HTTP ${status}.`;
    }

    // ==========================================
    // SEND CHAT MESSAGE
    // ==========================================

    async function sendChatMessage(message = null) {

        if (isChatLoading) {
            return;
        }

        const userMessage = (
            message !== null
                ? message
                : chatInput.value
        ).trim();

        if (!userMessage) {

            showChatStatus(
                "Please enter a message first.",
                "error"
            );

            chatInput.focus();

            return;
        }

        if (userMessage.length > MAX_MESSAGE_LENGTH) {

            showChatStatus(
                "Message exceeds the 12000 character limit.",
                "error"
            );

            return;
        }

        if (!API_URL) {

            showChatStatus(
                "Chatbot API URL is not configured.",
                "error"
            );

            return;
        }

        clearChatStatus();

        removeChatWelcome();

        createChatMessage(
            "user",
            userMessage
        );

        chatInput.value = "";

        updateChatCharacterCount();

        chatHistory.push({
            role: "user",
            content: userMessage
        });

        chatHistory =
            chatHistory.slice(-MAX_HISTORY_MESSAGES);

        setChatLoading(true);

        showChatTyping(true);

        try {

            console.log(
                "Chatbot request:",
                `${API_URL}/chat`
            );

            const response = await fetch(
                `${API_URL}/chat`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },

                    body: JSON.stringify({
                        messages: chatHistory
                    })
                }
            );

            const responseText =
                await response.text();

            let data;

            try {

                data = JSON.parse(responseText);

            } catch (error) {

                throw new Error(
                    "Backend returned an invalid response. Check the backend deployment."
                );
            }

            if (!response.ok) {

                throw new Error(
                    getBackendError(
                        data,
                        response.status
                    )
                );
            }

            if (
                !data ||
                typeof data.reply !== "string"
            ) {

                throw new Error(
                    "The AI response format is invalid. Expected a reply field."
                );
            }

            const aiReply = data.reply.trim();

            if (!aiReply) {

                throw new Error(
                    "The AI returned an empty response."
                );
            }

            chatHistory.push({
                role: "assistant",
                content: aiReply
            });

            chatHistory =
                chatHistory.slice(-MAX_HISTORY_MESSAGES);

            createChatMessage(
                "assistant",
                aiReply
            );

            showChatStatus(
                "Response generated successfully.",
                "success"
            );

            console.log(
                "Chatbot response received successfully."
            );

        } catch (error) {

            console.error(
                "Chatbot request failed:",
                error
            );

            let errorMessage;

            if (error.name === "TypeError") {

                errorMessage =
                    "Unable to connect to the backend. Check your internet connection, backend URL and CORS settings.";

            } else {

                errorMessage =
                    `Chat failed: ${error.message}`;
            }

            showChatStatus(
                errorMessage,
                "error"
            );

        } finally {

            showChatTyping(false);

            setChatLoading(false);

            chatInput.focus();
        }
    }

    // ==========================================
    // NEW CHAT
    // ==========================================

    function startNewChat() {

        if (isChatLoading) {
            return;
        }

        chatHistory = [];

        chatMessages.innerHTML = `
            <div class="chat-welcome" id="chatWelcome">

                <div class="chat-welcome-icon">✦</div>

                <h3>How can I help you today?</h3>

                <p>
                    Ask me anything about programming,
                    education, science, technology,
                    career guidance, writing and more.
                </p>

                <div class="chat-suggestions">

                    <button
                        type="button"
                        class="chat-suggestion"
                        data-prompt="Explain artificial intelligence in simple words."
                    >
                        Explain artificial intelligence
                    </button>

                    <button
                        type="button"
                        class="chat-suggestion"
                        data-prompt="What is the difference between Java and Python?"
                    >
                        Compare Java and Python
                    </button>

                    <button
                        type="button"
                        class="chat-suggestion"
                        data-prompt="Give me a roadmap to become a software developer."
                    >
                        Software developer roadmap
                    </button>

                    <button
                        type="button"
                        class="chat-suggestion"
                        data-prompt="Explain how the internet works."
                    >
                        How does the internet work?
                    </button>

                </div>

            </div>
        `;

        clearChatStatus();

        chatInput.value = "";

        updateChatCharacterCount();

        showChatTyping(false);

        scrollChatToBottom();

        chatInput.focus();
    }

    // ==========================================
    // CLEAR CHAT
    // ==========================================

    function clearCurrentChat() {

        startNewChat();

        showChatStatus(
            "Conversation cleared.",
            "success"
        );
    }

    // ==========================================
    // SUGGESTED PROMPTS
    // ==========================================

    chatMessages.addEventListener(
        "click",
        event => {

            const suggestion =
                event.target.closest(".chat-suggestion");

            if (!suggestion) {
                return;
            }

            const prompt =
                suggestion.dataset.prompt;

            if (!prompt || isChatLoading) {
                return;
            }

            chatInput.value = prompt;

            updateChatCharacterCount();

            sendChatMessage(prompt);
        }
    );

    // ==========================================
    // SEND BUTTON EVENT
    // ==========================================

    sendChatButton.addEventListener(
        "click",
        event => {

            event.preventDefault();

            console.log(
                "Send button clicked."
            );

            sendChatMessage();
        }
    );

    // ==========================================
    // KEYBOARD SUPPORT
    // ==========================================

    chatInput.addEventListener(
        "keydown",
        event => {

            if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.isComposing
            ) {

                event.preventDefault();

                sendChatMessage();
            }
        }
    );

    // ==========================================
    // INPUT EVENTS
    // ==========================================

    chatInput.addEventListener(
        "input",
        () => {

            updateChatCharacterCount();

            clearChatStatus();
        }
    );

    // ==========================================
    // NEW CHAT BUTTON
    // ==========================================

    newChatButton.addEventListener(
        "click",
        event => {

            event.preventDefault();

            startNewChat();
        }
    );

    // ==========================================
    // CLEAR CHAT BUTTON
    // ==========================================

    clearChatButton.addEventListener(
        "click",
        event => {

            event.preventDefault();

            clearCurrentChat();
        }
    );

    // ==========================================
    // INITIALIZATION
    // ==========================================

    updateChatCharacterCount();

    showChatTyping(false);

    console.log(
        "Algomancer AI chatbot initialized successfully."
    );
}


// ==========================================
// DOM READY INITIALIZATION
// ==========================================

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeAlgomancerChatbot,
        { once: true }
    );

} else {

    initializeAlgomancerChatbot();
}


// ==========================================
// END OF GENERAL AI CHATBOT
// ==========================================
