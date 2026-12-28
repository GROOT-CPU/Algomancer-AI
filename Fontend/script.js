
// ==========================================
// API CONFIGURATION
// ==========================================

window.API_URL = ["localhost", "127.0.0.1"].includes(
    window.location.hostname
)
    ? "http://127.0.0.1:8000"
    : "https://algomancer-backend.onrender.com";

const API_URL = window.API_URL;


// ==========================================
// 24. GENERAL AI CHATBOT
// ==========================================

const chatMessages = document.getElementById("chatMessages");
const chatInput = document.getElementById("chatInput");
const sendChatButton = document.getElementById("sendChatButton");
const newChatButton = document.getElementById("newChatButton");
const clearChatButton = document.getElementById("clearChatButton");
const chatTypingIndicator = document.getElementById("chatTypingIndicator");
const chatCharacterCount = document.getElementById("chatCharacterCount");
const chatStatus = document.getElementById("chatStatus");


// ==========================================
// CHATBOT INITIAL STATE
// ==========================================

let chatHistory = [];
let isChatLoading = false;


// ==========================================
// CHECK HTML ELEMENTS
// ==========================================

const chatbotElementsAvailable = [
    chatMessages,
    chatInput,
    sendChatButton,
    newChatButton,
    clearChatButton,
    chatTypingIndicator,
    chatCharacterCount,
    chatStatus
].every(element => element !== null);

if (!chatbotElementsAvailable) {

    console.warn(
        "Chatbot HTML elements are missing. Check index.html IDs."
    );

} else {


    // ==========================================
    // STATUS MESSAGE
    // ==========================================

    function showChatStatus(message, type = "") {

        chatStatus.textContent = message;

        chatStatus.className = type
            ? `chat-status ${type}`
            : "chat-status";
    }


    function clearChatStatus() {

        chatStatus.textContent = "";
        chatStatus.className = "chat-status";
    }


    // ==========================================
    // SCROLL CHAT
    // ==========================================

    function scrollChatToBottom() {

        chatMessages.scrollTop = chatMessages.scrollHeight;
    }


    // ==========================================
    // MARKDOWN RENDERING
    // ==========================================

    function renderChatMarkdown(content) {

        if (
            typeof marked !== "undefined" &&
            typeof DOMPurify !== "undefined"
        ) {

            const html = marked.parse(content);

            return DOMPurify.sanitize(html);
        }

        const safeText = document.createElement("div");

        safeText.textContent = content;

        return safeText.innerHTML.replace(/\n/g, "<br>");
    }


    // ==========================================
    // CREATE CHAT MESSAGE
    // ==========================================

    function createChatMessage(role, content) {

        const messageWrapper = document.createElement("div");

        messageWrapper.className =
            `chat-message ${role}-message`;

        const messageAvatar = document.createElement("div");

        messageAvatar.className = "chat-message-avatar";

        messageAvatar.textContent =
            role === "user" ? "You" : "✦";

        const messageContent = document.createElement("div");

        messageContent.className = "chat-message-content";

        const messageBody = document.createElement("div");

        messageBody.className = "chat-message-body";

        if (role === "assistant") {

            messageBody.innerHTML =
                renderChatMarkdown(content);

        } else {

            messageBody.textContent = content;
        }

        messageContent.appendChild(messageBody);

        if (role === "assistant") {

            const messageActions =
                document.createElement("div");

            messageActions.className =
                "chat-message-actions";

            const copyButton =
                document.createElement("button");

            copyButton.type = "button";
            copyButton.className = "chat-copy-button";
            copyButton.textContent = "Copy";

            copyButton.addEventListener("click", async () => {

                try {

                    await navigator.clipboard.writeText(content);

                    copyButton.textContent = "Copied!";

                    setTimeout(() => {
                        copyButton.textContent = "Copy";
                    }, 1500);

                } catch (error) {

                    console.error("Copy error:", error);

                    copyButton.textContent = "Failed";
                }
            });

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
            `${chatInput.value.length} / 12000`;
    }


    // ==========================================
    // LOADING STATE
    // ==========================================

    function setChatLoading(isLoading) {

        isChatLoading = isLoading;

        sendChatButton.disabled = isLoading;
        chatInput.disabled = isLoading;

        sendChatButton.textContent =
            isLoading ? "Sending..." : "Send";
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
    // SEND CHAT MESSAGE
    // ==========================================

    async function sendChatMessage(message = null) {

        if (isChatLoading) {
            return;
        }

        const userMessage = (
            message !== null ? message : chatInput.value
        ).trim();

        if (!userMessage) {

            showChatStatus(
                "Please enter a message first.",
                "error"
            );

            chatInput.focus();

            return;
        }

        if (userMessage.length > 12000) {

            showChatStatus(
                "Your message is too long. Maximum 12000 characters.",
                "error"
            );

            return;
        }

        const chatbotAPI = window.API_URL;

        if (!chatbotAPI) {

            showChatStatus(
                "Chatbot API URL is not configured.",
                "error"
            );

            return;
        }

        clearChatStatus();

        removeChatWelcome();

        createChatMessage("user", userMessage);

        chatInput.value = "";

        updateChatCharacterCount();

        chatHistory.push({
            role: "user",
            content: userMessage
        });

        chatHistory = chatHistory.slice(-20);

        setChatLoading(true);

        showChatTyping(true);

        try {

            console.log(
                "Chatbot API URL:",
                `${chatbotAPI}/chat`
            );

            const response = await fetch(
                `${chatbotAPI}/chat`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify({
                        messages: chatHistory
                    })
                }
            );

            const responseText = await response.text();

            let data;

            try {

                data = JSON.parse(responseText);

            } catch {

                throw new Error(
                    "Backend returned an invalid JSON response."
                );
            }

            if (!response.ok) {

                throw new Error(
                    data.detail ||
                    data.reply ||
                    `Backend returned HTTP ${response.status}`
                );
            }

            if (
                !data.reply ||
                typeof data.reply !== "string"
            ) {

                throw new Error(
                    "The AI did not return a valid response."
                );
            }

            const aiReply = data.reply.trim();

            if (!aiReply) {

                throw new Error(
                    "The AI returned an empty response."
                );
            }

            if (
                aiReply.startsWith("Server Error:") ||
                aiReply.startsWith("AI API Error:") ||
                aiReply.startsWith("Unexpected response")
            ) {

                throw new Error(aiReply);
            }

            chatHistory.push({
                role: "assistant",
                content: aiReply
            });

            chatHistory = chatHistory.slice(-20);

            createChatMessage("assistant", aiReply);

            showChatStatus(
                "Response generated successfully.",
                "success"
            );

            console.log(
                "Algomancer AI chatbot response received."
            );

        } catch (error) {

            console.error(
                "Algomancer AI chatbot error:",
                error
            );

            if (
                chatHistory.length > 0 &&
                chatHistory[chatHistory.length - 1].role === "user"
            ) {

                chatHistory.pop();
            }

            const errorMessage =
                error.message === "Failed to fetch"
                    ? "Unable to connect to the chatbot backend. Check the server and try again."
                    : `Chat failed: ${error.message}`;

            showChatStatus(errorMessage, "error");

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

    chatMessages.addEventListener("click", event => {

        const suggestion =
            event.target.closest(".chat-suggestion");

        if (!suggestion) {
            return;
        }

        const prompt = suggestion.dataset.prompt;

        if (!prompt) {
            return;
        }

        chatInput.value = prompt;

        updateChatCharacterCount();

        sendChatMessage(prompt);
    });


    // ==========================================
    // SEND BUTTON
    // ==========================================

    sendChatButton.addEventListener("click", () => {

        sendChatMessage();
    });


    // ==========================================
    // KEYBOARD SUPPORT
    // ==========================================

    chatInput.addEventListener("keydown", event => {

        if (
            event.key === "Enter" &&
            !event.shiftKey &&
            !event.isComposing
        ) {

            event.preventDefault();

            sendChatMessage();
        }
    });


    // ==========================================
    // INPUT EVENTS
    // ==========================================

    chatInput.addEventListener("input", () => {

        updateChatCharacterCount();

        clearChatStatus();
    });


    // ==========================================
    // NEW CHAT BUTTON
    // ==========================================

    newChatButton.addEventListener(
        "click",
        startNewChat
    );


    // ==========================================
    // CLEAR CHAT BUTTON
    // ==========================================

    clearChatButton.addEventListener(
        "click",
        clearCurrentChat
    );


    // ==========================================
    // INITIALIZE CHATBOT
    // ==========================================

    updateChatCharacterCount();

    showChatTyping(false);

    console.log(
        "Algomancer AI chatbot initialized successfully."
    );
}


// ==========================================
// END OF GENERAL AI CHATBOT
// ==========================================
