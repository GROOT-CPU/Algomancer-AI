
/* =====================================================
   24. GENERAL AI CHATBOT
   Algomancer AI - General Purpose Assistant
===================================================== */


/* =========================================
   GET CHATBOT HTML ELEMENTS
========================================= */

const chatMessages = document.getElementById("chatMessages");

const chatInput = document.getElementById("chatInput");

const sendChatButton = document.getElementById("sendChatButton");

const newChatButton = document.getElementById("newChatButton");

const clearChatButton = document.getElementById("clearChatButton");

const chatTypingIndicator = document.getElementById(
    "chatTypingIndicator"
);

const chatCharacterCount = document.getElementById(
    "chatCharacterCount"
);

const chatStatus = document.getElementById("chatStatus");


/* =========================================
   CHATBOT INITIAL STATE
========================================= */

// Stores the conversation history.
// This is sent to the backend to maintain context.

let chatHistory = [];

let isChatLoading = false;


/* =========================================
   CHECK CHATBOT ELEMENTS
========================================= */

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
        "Chatbot HTML elements are missing. Check the chatbot section IDs in index.html."
    );

} else {


    /* =========================================
       CHATBOT STATUS MESSAGE
    ========================================= */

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


    /* =========================================
       CHATBOT SCROLL
    ========================================= */

    function scrollChatToBottom() {

        chatMessages.scrollTop =
            chatMessages.scrollHeight;
    }


    /* =========================================
       CHATBOT MARKDOWN RENDERING
    ========================================= */

    function renderChatMarkdown(content) {

        // Use Markdown rendering when the libraries
        // are available in index.html.

        if (
            typeof marked !== "undefined" &&
            typeof DOMPurify !== "undefined"
        ) {

            const html = marked.parse(content);

            return DOMPurify.sanitize(html);
        }

        // Safe fallback if Markdown libraries are unavailable.

        const safeText = document.createElement("div");

        safeText.textContent = content;

        return safeText.innerHTML.replace(/\n/g, "<br>");
    }


    /* =========================================
       CREATE CHAT MESSAGE
    ========================================= */

    function createChatMessage(role, content) {

        const messageWrapper =
            document.createElement("div");

        messageWrapper.className =
            `chat-message ${role}-message`;

        const messageAvatar =
            document.createElement("div");

        messageAvatar.className = "chat-message-avatar";

        messageAvatar.textContent =
            role === "user" ? "You" : "✦";

        const messageContent =
            document.createElement("div");

        messageContent.className = "chat-message-content";

        const messageBody =
            document.createElement("div");

        messageBody.className = "chat-message-body";

        if (role === "assistant") {

            messageBody.innerHTML =
                renderChatMarkdown(content);

        } else {

            // User messages are displayed as plain text.

            messageBody.textContent = content;
        }

        messageContent.appendChild(messageBody);

        // Add copy button only to AI responses.

        if (role === "assistant") {

            const messageActions =
                document.createElement("div");

            messageActions.className = "chat-message-actions";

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

                    console.error(
                        "Chat copy error:",
                        error
                    );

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


    /* =========================================
       SHOW CHAT TYPING INDICATOR
    ========================================= */

    function showChatTyping(isTyping) {

        chatTypingIndicator.hidden = !isTyping;

        if (isTyping) {

            scrollChatToBottom();
        }
    }


    /* =========================================
       CHAT INPUT CHARACTER COUNT
    ========================================= */

    function updateChatCharacterCount() {

        const count = chatInput.value.length;

        chatCharacterCount.textContent =
            `${count} / 12000`;
    }


    /* =========================================
       CHAT LOADING STATE
    ========================================= */

    function setChatLoading(isLoading) {

        isChatLoading = isLoading;

        sendChatButton.disabled = isLoading;

        chatInput.disabled = isLoading;

        if (isLoading) {

            sendChatButton.textContent = "Sending...";

        } else {

            sendChatButton.textContent = "Send";
        }
    }


    /* =========================================
       REMOVE CHAT WELCOME MESSAGE
    ========================================= */

    function removeChatWelcome() {

        const welcomeMessage =
            document.getElementById("chatWelcome");

        if (welcomeMessage) {

            welcomeMessage.remove();
        }
    }


    /* =========================================
       SEND MESSAGE TO AI CHATBOT
    ========================================= */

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

        if (userMessage.length > 12000) {

            showChatStatus(
                "Your message is too long. Please keep it under 12000 characters.",
                "error"
            );

            return;
        }

        clearChatStatus();

        removeChatWelcome();

        // Display the user's message.

        createChatMessage("user", userMessage);

        // Clear the input field.

        chatInput.value = "";

        updateChatCharacterCount();

        // Add user message to conversation history.

        chatHistory.push({
            role: "user",
            content: userMessage
        });

        // Keep the latest 20 messages, matching
        // the backend's conversation-history limit.

        chatHistory = chatHistory.slice(-20);

        setChatLoading(true);

        showChatTyping(true);

        try {

            console.log(
                "Chatbot API URL:",
                `${API_URL}/chat`
            );

            const response = await fetch(
                `${API_URL}/chat`,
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

            // Save the AI response to conversation history.

            chatHistory.push({
                role: "assistant",
                content: aiReply
            });

            chatHistory = chatHistory.slice(-20);

            // Display AI response.

            createChatMessage(
                "assistant",
                aiReply
            );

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

            // Remove the failed user message from
            // history so the user can retry safely.

            if (
                chatHistory.length > 0 &&
                chatHistory[chatHistory.length - 1].role === "user"
            ) {

                chatHistory.pop();
            }

            showChatStatus(
                error.message.includes("Failed to fetch")
                    ? "Unable to connect to the chatbot backend. Please check the server and try again."
                    : `Chat failed: ${error.message}`,
                "error"
            );

        } finally {

            showChatTyping(false);

            setChatLoading(false);

            chatInput.focus();
        }
    }


    /* =========================================
       NEW CHAT
    ========================================= */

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


    /* =========================================
       CLEAR CURRENT CHAT
    ========================================= */

    function clearCurrentChat() {

        startNewChat();

        showChatStatus(
            "Conversation cleared.",
            "success"
        );
    }


    /* =========================================
       SUGGESTED PROMPT BUTTONS
    ========================================= */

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


    /* =========================================
       CHAT SEND BUTTON
    ========================================= */

    sendChatButton.addEventListener("click", () => {

        sendChatMessage();
    });


    /* =========================================
       CHAT INPUT KEYBOARD SUPPORT
    ========================================= */

    chatInput.addEventListener("keydown", event => {

        // Enter sends the message.
        // Shift + Enter creates a new line.

        if (
            event.key === "Enter" &&
            !event.shiftKey &&
            !event.isComposing
        ) {

            event.preventDefault();

            sendChatMessage();
        }
    });


    /* =========================================
       CHAT INPUT CHARACTER COUNTER
    ========================================= */

    chatInput.addEventListener("input", () => {

        updateChatCharacterCount();

        clearChatStatus();
    });


    /* =========================================
       NEW CHAT BUTTON
    ========================================= */

    newChatButton.addEventListener(
        "click",
        startNewChat
    );


    /* =========================================
       CLEAR CHAT BUTTON
    ========================================= */

    clearChatButton.addEventListener(
        "click",
        clearCurrentChat
    );


    /* =========================================
       INITIALIZE CHATBOT
    ========================================= */

    updateChatCharacterCount();

    showChatTyping(false);

    console.log(
        "Algomancer AI chatbot initialized successfully."
    );

}


/* =====================================================
   END OF ALGOMANCER AI CHATBOT
===================================================== */
