
"use strict";

// ==========================================
// 1. API CONFIGURATION
// ==========================================

window.API_URL = [
    "localhost",
    "127.0.0.1"
].includes(window.location.hostname)
    ? "http://127.0.0.1:8000"
    : "https://algomancer-backend.onrender.com";

const API_URL = window.API_URL;


// ==========================================
// 2. SHARED HELPER FUNCTIONS
// ==========================================

function getElement(id) {
    const element = document.getElementById(id);

    if (!element) {
        console.error(`HTML element not found: ${id}`);
    }

    return element;
}


function showStatus(element, message, type = "") {
    if (!element) return;

    element.textContent = message;
    element.className = type
        ? `status-message ${type}`
        : "status-message";
}


function updateLineCount(textarea, counter) {
    if (!textarea || !counter) return;

    const lines = textarea.value
        ? textarea.value.split("\n").length
        : 0;

    counter.textContent =
        `${lines} ${lines === 1 ? "line" : "lines"}`;
}


function setButtonLoading(button, textElement, loading, normalText) {
    if (!button) return;

    button.disabled = loading;

    if (textElement) {
        textElement.textContent = loading
            ? "Please wait..."
            : normalText;
    }
}


async function copyText(text) {
    if (!text) {
        throw new Error("There is no content to copy.");
    }

    if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return;
    }

    const temporaryTextarea = document.createElement("textarea");

    temporaryTextarea.value = text;
    temporaryTextarea.style.position = "fixed";
    temporaryTextarea.style.opacity = "0";

    document.body.appendChild(temporaryTextarea);

    temporaryTextarea.select();

    const successful = document.execCommand("copy");

    temporaryTextarea.remove();

    if (!successful) {
        throw new Error("Unable to copy content.");
    }
}


async function callBackend(endpoint, payload) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",

        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },

        body: JSON.stringify(payload)
    });

    const responseText = await response.text();

    let data;

    try {
        data = JSON.parse(responseText);
    } catch {
        throw new Error(
            "Backend returned an invalid response."
        );
    }

    if (!response.ok) {
        const detail = Array.isArray(data.detail)
            ? data.detail.map(item => item.msg || "").join(", ")
            : data.detail || data.message;

        throw new Error(
            detail || `Backend error: HTTP ${response.status}`
        );
    }

    return data;
}


function renderMarkdown(content) {
    if (
        typeof marked !== "undefined" &&
        typeof DOMPurify !== "undefined"
    ) {
        try {
            return DOMPurify.sanitize(
                marked.parse(content)
            );
        } catch (error) {
            console.error("Markdown rendering error:", error);
        }
    }

    const div = document.createElement("div");
    div.textContent = content;

    return div.innerHTML.replace(/\n/g, "<br>");
}


function cleanGeneratedCode(code) {
    // Remove an outer Markdown code fence if the AI includes one.
    return code
        .replace(/^```[\w+#.-]*\s*\n?/, "")
        .replace(/\n?```\s*$/, "")
        .trim();
}


function showRequestError(error, statusElement, prefix) {
    console.error(`${prefix}:`, error);

    const message = error instanceof TypeError
        ? "Unable to connect to the backend. Check your internet connection."
        : error.message;

    showStatus(
        statusElement,
        `${prefix}: ${message}`,
        "error"
    );
}


// ==========================================
// 3. CODE CONVERTER
// ==========================================

function initializeCodeConverter() {

    const inputLanguage = getElement("inputLanguage");
    const outputLanguage = getElement("outputLanguage");

    const swapButton = getElement("swapButton");

    const codeInput = getElement("codeInput");
    const outputCode = getElement("outputCode");

    const sourceLanguageLabel = getElement("sourceLanguageLabel");
    const targetLanguageLabel = getElement("targetLanguageLabel");

    const inputLineCount = getElement("inputLineCount");
    const outputLineCount = getElement("outputLineCount");

    const clearButton = getElement("clearButton");
    const copyButton = getElement("copyButton");
    const downloadButton = getElement("downloadButton");

    const convertButton = getElement("convertButton");
    const buttonText = getElement("buttonText");

    const statusMessage = getElement("statusMessage");

    const requiredElements = [
        inputLanguage,
        outputLanguage,
        swapButton,
        codeInput,
        outputCode,
        sourceLanguageLabel,
        targetLanguageLabel,
        inputLineCount,
        outputLineCount,
        clearButton,
        copyButton,
        downloadButton,
        convertButton,
        buttonText,
        statusMessage
    ];

    if (requiredElements.some(element => !element)) {
        console.error("Code converter initialization failed.");
        return;
    }

    if (convertButton.dataset.initialized === "true") {
        return;
    }

    convertButton.dataset.initialized = "true";

    let isConverting = false;

    let convertedCode = "";


    function updateLanguageLabels() {
        sourceLanguageLabel.textContent =
            inputLanguage.value.toUpperCase();

        targetLanguageLabel.textContent =
            outputLanguage.value.toUpperCase();
    }


    function updateInputLines() {
        updateLineCount(codeInput, inputLineCount);
    }


    function updateOutputLines() {
        const lines = convertedCode
            ? convertedCode.split("\n").length
            : 0;

        outputLineCount.textContent =
            `${lines} ${lines === 1 ? "line" : "lines"}`;
    }


    inputLanguage.addEventListener("change", updateLanguageLabels);

    outputLanguage.addEventListener("change", updateLanguageLabels);


    // ======================================
    // SWAP LANGUAGES
    // ======================================

    swapButton.addEventListener("click", () => {

        if (isConverting) return;

        const previousInput = inputLanguage.value;

        inputLanguage.value = outputLanguage.value;
        outputLanguage.value = previousInput;

        updateLanguageLabels();

        showStatus(
            statusMessage,
            "Languages swapped successfully.",
            "success"
        );
    });


    // ======================================
    // INPUT LINE COUNT
    // ======================================

    codeInput.addEventListener("input", () => {
        updateInputLines();
        showStatus(statusMessage, "");
    });


    // ======================================
    // CLEAR SOURCE CODE
    // ======================================

    clearButton.addEventListener("click", () => {

        if (isConverting) return;

        codeInput.value = "";

        convertedCode = "";

        outputCode.textContent =
            "Your converted code will appear here...";

        updateInputLines();
        updateOutputLines();

        showStatus(
            statusMessage,
            "Code cleared.",
            "success"
        );

        codeInput.focus();
    });


    // ======================================
    // CONVERT AND OPTIMIZE CODE
    // ======================================

    convertButton.addEventListener("click", async () => {

        if (isConverting) return;

        const code = codeInput.value.trim();

        if (!code) {
            showStatus(
                statusMessage,
                "Please enter source code first.",
                "error"
            );

            codeInput.focus();
            return;
        }

        if (inputLanguage.value === outputLanguage.value) {
            showStatus(
                statusMessage,
                "Please select two different programming languages.",
                "error"
            );

            return;
        }

        isConverting = true;

        convertedCode = "";

        outputCode.textContent = "Converting your code...";

        updateOutputLines();

        setButtonLoading(
            convertButton,
            buttonText,
            true,
            "Convert & Optimize"
        );

        showStatus(
            statusMessage,
            "AI is converting your code...",
            ""
        );

        try {

            console.log(
                "Code conversion request:",
                `${API_URL}/optimize`
            );

            const data = await callBackend(
                "/optimize",
                {
                    code: code,
                    input_language: inputLanguage.value,
                    output_language: outputLanguage.value
                }
            );

            if (
                typeof data.optimized_code !== "string" ||
                !data.optimized_code.trim()
            ) {
                throw new Error(
                    "The backend did not return converted code."
                );
            }

            if (
                data.optimized_code.startsWith("OpenRouter API Error:") ||
                data.optimized_code.startsWith("OpenRouter connection error:")
            ) {
                throw new Error(data.optimized_code);
            }

            convertedCode = data.optimized_code.trim();

            outputCode.textContent = convertedCode;

            updateOutputLines();

            showStatus(
                statusMessage,
                "Code converted successfully!",
                "success"
            );

            console.log("Code conversion completed.");

        } catch (error) {

            outputCode.textContent =
                "Code conversion failed. Please try again.";

            showRequestError(
                error,
                statusMessage,
                "Conversion failed"
            );

        } finally {

            isConverting = false;

            setButtonLoading(
                convertButton,
                buttonText,
                false,
                "Convert & Optimize"
            );
        }
    });


    // ======================================
    // COPY CONVERTED CODE
    // ======================================

    copyButton.addEventListener("click", async () => {

        if (!convertedCode) {
            showStatus(
                statusMessage,
                "There is no converted code to copy.",
                "error"
            );
            return;
        }

        try {

            await copyText(convertedCode);

            showStatus(
                statusMessage,
                "Converted code copied successfully!",
                "success"
            );

        } catch (error) {

            showRequestError(
                error,
                statusMessage,
                "Copy failed"
            );
        }
    });


    // ======================================
    // DOWNLOAD CONVERTED CODE
    // ======================================

    downloadButton.addEventListener("click", () => {

        if (!convertedCode) {
            showStatus(
                statusMessage,
                "There is no converted code to download.",
                "error"
            );
            return;
        }

        const extensions = {
            python: "py",
            java: "java",
            javascript: "js",
            c: "c",
            cpp: "cpp"
        };

        const extension =
            extensions[outputLanguage.value] || "txt";

        const blob = new Blob(
            [convertedCode],
            { type: "text/plain;charset=utf-8" }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;
        link.download = `converted_code.${extension}`;

        document.body.appendChild(link);

        link.click();

        link.remove();

        URL.revokeObjectURL(url);

        showStatus(
            statusMessage,
            "Code downloaded successfully.",
            "success"
        );
    });


    updateLanguageLabels();
    updateInputLines();
    updateOutputLines();

    console.log("Code converter initialized successfully.");
}


// ==========================================
// 4. AI CODE EXPLANATION
// ==========================================

function initializeCodeExplanation() {

    const explainLanguage = getElement("explainLanguage");

    const explainLanguageLabel =
        getElement("explainLanguageLabel");

    const explainCodeInput =
        getElement("explainCodeInput");

    const explainInputLineCount =
        getElement("explainInputLineCount");

    const explainClearButton =
        getElement("explainClearButton");

    const explanationOutput =
        getElement("explanationOutput");

    const explanationStatus =
        getElement("explanationStatus");

    const copyExplanationButton =
        getElement("copyExplanationButton");

    const explainButton =
        getElement("explainButton");

    const explainButtonText =
        getElement("explainButtonText");

    const explainStatusMessage =
        getElement("explainStatusMessage");

    const requiredElements = [
        explainLanguage,
        explainLanguageLabel,
        explainCodeInput,
        explainInputLineCount,
        explainClearButton,
        explanationOutput,
        explanationStatus,
        copyExplanationButton,
        explainButton,
        explainButtonText,
        explainStatusMessage
    ];

    if (requiredElements.some(element => !element)) {
        console.error("Code explanation initialization failed.");
        return;
    }

    if (explainButton.dataset.initialized === "true") {
        return;
    }

    explainButton.dataset.initialized = "true";

    let isExplaining = false;

    let currentExplanation = "";


    function updateExplanationLanguage() {
        explainLanguageLabel.textContent =
            explainLanguage.value.toUpperCase();
    }


    explainLanguage.addEventListener(
        "change",
        updateExplanationLanguage
    );


    explainCodeInput.addEventListener("input", () => {

        updateLineCount(
            explainCodeInput,
            explainInputLineCount
        );

        showStatus(explainStatusMessage, "");
    });


    // ======================================
    // CLEAR EXPLANATION INPUT
    // ======================================

    explainClearButton.addEventListener("click", () => {

        if (isExplaining) return;

        explainCodeInput.value = "";

        currentExplanation = "";

        explanationOutput.textContent =
            "Your code explanation will appear here...";

        explanationStatus.textContent =
            "Waiting for code";

        updateLineCount(
            explainCodeInput,
            explainInputLineCount
        );

        showStatus(
            explainStatusMessage,
            "Code cleared.",
            "success"
        );

        explainCodeInput.focus();
    });


    // ======================================
    // EXPLAIN CODE
    // ======================================

    explainButton.addEventListener("click", async () => {

        if (isExplaining) return;

        const code = explainCodeInput.value.trim();

        if (!code) {

            showStatus(
                explainStatusMessage,
                "Please enter code to explain.",
                "error"
            );

            explainCodeInput.focus();
            return;
        }

        isExplaining = true;

        currentExplanation = "";

        explanationOutput.textContent =
            "AI is analyzing your code...";

        explanationStatus.textContent =
            "Analyzing code";

        setButtonLoading(
            explainButton,
            explainButtonText,
            true,
            "Explain Code"
        );

        showStatus(
            explainStatusMessage,
            "Generating code explanation...",
            ""
        );

        try {

            console.log(
                "Code explanation request:",
                `${API_URL}/explain`
            );

            const data = await callBackend(
                "/explain",
                {
                    code: code,
                    input_language: explainLanguage.value
                }
            );

            if (
                typeof data.explanation !== "string" ||
                !data.explanation.trim()
            ) {
                throw new Error(
                    "The backend did not return an explanation."
                );
            }

            if (
                data.explanation.startsWith("OpenRouter API Error:") ||
                data.explanation.startsWith("OpenRouter connection error:")
            ) {
                throw new Error(data.explanation);
            }

            currentExplanation = data.explanation.trim();

            explanationOutput.innerHTML =
                renderMarkdown(currentExplanation);

            explanationStatus.textContent =
                "Explanation completed";

            showStatus(
                explainStatusMessage,
                "Code explained successfully!",
                "success"
            );

            console.log("Code explanation completed.");

        } catch (error) {

            explanationOutput.textContent =
                "Unable to generate explanation.";

            explanationStatus.textContent =
                "Explanation failed";

            showRequestError(
                error,
                explainStatusMessage,
                "Explanation failed"
            );

        } finally {

            isExplaining = false;

            setButtonLoading(
                explainButton,
                explainButtonText,
                false,
                "Explain Code"
            );
        }
    });


    // ======================================
    // COPY EXPLANATION
    // ======================================

    copyExplanationButton.addEventListener(
        "click",
        async () => {

            if (!currentExplanation) {

                showStatus(
                    explainStatusMessage,
                    "There is no explanation to copy.",
                    "error"
                );

                return;
            }

            try {

                await copyText(currentExplanation);

                showStatus(
                    explainStatusMessage,
                    "Explanation copied successfully!",
                    "success"
                );

            } catch (error) {

                showRequestError(
                    error,
                    explainStatusMessage,
                    "Copy failed"
                );
            }
        }
    );


    updateExplanationLanguage();

    updateLineCount(
        explainCodeInput,
        explainInputLineCount
    );

    console.log("AI code explanation initialized successfully.");
}


// ==========================================
// 5. AI CODE GENERATOR
// ==========================================

function initializeCodeGenerator() {

    const generatorLanguage =
        getElement("generatorLanguage");

    const generatorPrompt =
        getElement("generatorPrompt");

    const clearGeneratorButton =
        getElement("clearGeneratorButton");

    const generateButton =
        getElement("generateButton");

    const generateButtonText =
        getElement("generateButtonText");

    const generatorStatus =
        getElement("generatorStatus");

    const generatedLanguageLabel =
        getElement("generatedLanguageLabel");

    const copyGeneratedCode =
        getElement("copyGeneratedCode");

    const generatedCode =
        getElement("generatedCode");

    const requiredElements = [
        generatorLanguage,
        generatorPrompt,
        clearGeneratorButton,
        generateButton,
        generateButtonText,
        generatorStatus,
        generatedLanguageLabel,
        copyGeneratedCode,
        generatedCode
    ];

    if (requiredElements.some(element => !element)) {
        console.error("Code generator initialization failed.");
        return;
    }

    if (generateButton.dataset.initialized === "true") {
        return;
    }

    generateButton.dataset.initialized = "true";

    let isGenerating = false;

    let currentGeneratedCode = "";


    function updateGeneratorLanguage() {

        generatedLanguageLabel.textContent =
            generatorLanguage.value.toUpperCase();
    }


    generatorLanguage.addEventListener(
        "change",
        updateGeneratorLanguage
    );


    // ======================================
    // CLEAR GENERATOR
    // ======================================

    clearGeneratorButton.addEventListener("click", () => {

        if (isGenerating) return;

        generatorPrompt.value = "";

        currentGeneratedCode = "";

        generatedCode.textContent =
            "Your generated code will appear here...";

        showStatus(
            generatorStatus,
            "Generator input cleared.",
            "success"
        );

        generatorPrompt.focus();
    });


    // ======================================
    // GENERATE CODE
    // ======================================

    generateButton.addEventListener("click", async () => {

        if (isGenerating) return;

        const prompt = generatorPrompt.value.trim();

        if (!prompt) {

            showStatus(
                generatorStatus,
                "Please describe the code you want to generate.",
                "error"
            );

            generatorPrompt.focus();
            return;
        }

        isGenerating = true;

        currentGeneratedCode = "";

        generatedCode.textContent =
            "AI is generating your code...";

        setButtonLoading(
            generateButton,
            generateButtonText,
            true,
            "Generate Code"
        );

        showStatus(
            generatorStatus,
            "Generating code with AI...",
            ""
        );

        try {

            console.log(
                "Code generation request:",
                `${API_URL}/generate`
            );

            const data = await callBackend(
                "/generate",
                {
                    prompt: prompt,
                    language: generatorLanguage.value
                }
            );

            if (
                typeof data.generated_code !== "string" ||
                !data.generated_code.trim()
            ) {
                throw new Error(
                    "The backend did not return generated code."
                );
            }

            if (
                data.generated_code.startsWith("OpenRouter API Error:") ||
                data.generated_code.startsWith("OpenRouter connection error:")
            ) {
                throw new Error(data.generated_code);
            }

            currentGeneratedCode =
                cleanGeneratedCode(data.generated_code);

            if (!currentGeneratedCode) {
                throw new Error(
                    "The AI returned empty source code."
                );
            }

            generatedCode.textContent =
                currentGeneratedCode;

            updateGeneratorLanguage();

            showStatus(
                generatorStatus,
                "Code generated successfully!",
                "success"
            );

            console.log("Code generation completed.");

        } catch (error) {

            generatedCode.textContent =
                "Unable to generate code.";

            showRequestError(
                error,
                generatorStatus,
                "Generation failed"
            );

        } finally {

            isGenerating = false;

            setButtonLoading(
                generateButton,
                generateButtonText,
                false,
                "Generate Code"
            );
        }
    });


    // ======================================
    // COPY GENERATED CODE
    // ======================================

    copyGeneratedCode.addEventListener("click", async () => {

        if (!currentGeneratedCode) {

            showStatus(
                generatorStatus,
                "There is no generated code to copy.",
                "error"
            );

            return;
        }

        try {

            await copyText(currentGeneratedCode);

            showStatus(
                generatorStatus,
                "Generated code copied successfully!",
                "success"
            );

        } catch (error) {

            showRequestError(
                error,
                generatorStatus,
                "Copy failed"
            );
        }
    });


    updateGeneratorLanguage();

    console.log("AI code generator initialized successfully.");
}


// ==========================================
// 6. GENERAL AI CHATBOT
// ==========================================

function initializeAlgomancerChatbot() {

    if (window.algomancerChatbotInitialized) {
        return;
    }

    const chatMessages = getElement("chatMessages");
    const chatInput = getElement("chatInput");
    const sendChatButton = getElement("sendChatButton");

    const newChatButton = getElement("newChatButton");
    const clearChatButton = getElement("clearChatButton");

    const chatTypingIndicator = getElement("chatTypingIndicator");
    const chatCharacterCount = getElement("chatCharacterCount");
    const chatStatus = getElement("chatStatus");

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
        console.error("Chatbot initialization failed.");
        return;
    }

    window.algomancerChatbotInitialized = true;

    sendChatButton.type = "button";
    newChatButton.type = "button";
    clearChatButton.type = "button";

    let chatHistory = [];
    let isChatLoading = false;

    const MAX_MESSAGE_LENGTH = 12000;
    const MAX_HISTORY_MESSAGES = 20;

    const originalSendButtonHTML = sendChatButton.innerHTML;


    function showChatStatus(message, type = "") {
        showStatus(chatStatus, message, type);
    }


    function scrollChatToBottom() {
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }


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
            messageBody.innerHTML = renderMarkdown(content);
        } else {
            messageBody.textContent = content;
        }

        messageContent.appendChild(messageBody);

        if (role === "assistant") {

            const messageActions = document.createElement("div");

            messageActions.className = "chat-message-actions";

            const copyButton = document.createElement("button");

            copyButton.type = "button";
            copyButton.className = "chat-copy-button";
            copyButton.textContent = "Copy";

            copyButton.addEventListener("click", async () => {

                try {

                    await copyText(content);

                    copyButton.textContent = "Copied!";

                    setTimeout(() => {
                        copyButton.textContent = "Copy";
                    }, 1500);

                } catch (error) {

                    console.error("Chat copy error:", error);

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


    function showChatTyping(isTyping) {

        chatTypingIndicator.hidden = !isTyping;

        if (isTyping) {
            scrollChatToBottom();
        }
    }


    function updateChatCharacterCount() {

        chatCharacterCount.textContent =
            `${chatInput.value.length} / ${MAX_MESSAGE_LENGTH}`;
    }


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


    function removeChatWelcome() {

        const welcomeMessage =
            document.getElementById("chatWelcome");

        if (welcomeMessage) {
            welcomeMessage.remove();
        }
    }


    async function sendChatMessage(message = null) {

        if (isChatLoading) return;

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

        if (userMessage.length > MAX_MESSAGE_LENGTH) {

            showChatStatus(
                "Message exceeds the 12000 character limit.",
                "error"
            );

            return;
        }

        removeChatWelcome();

        showChatStatus("");

        createChatMessage("user", userMessage);

        chatInput.value = "";

        updateChatCharacterCount();

        chatHistory.push({
            role: "user",
            content: userMessage
        });

        chatHistory = chatHistory.slice(-MAX_HISTORY_MESSAGES);

        setChatLoading(true);

        showChatTyping(true);

        try {

            console.log(
                "Chatbot request:",
                `${API_URL}/chat`
            );

            const data = await callBackend(
                "/chat",
                {
                    messages: chatHistory
                }
            );

            if (
                typeof data.reply !== "string" ||
                !data.reply.trim()
            ) {
                throw new Error(
                    "The AI returned an invalid or empty response."
                );
            }

            if (
                data.reply.startsWith("OpenRouter API Error:") ||
                data.reply.startsWith("OpenRouter connection error:")
            ) {
                throw new Error(data.reply);
            }

            const aiReply = data.reply.trim();

            chatHistory.push({
                role: "assistant",
                content: aiReply
            });

            chatHistory = chatHistory.slice(-MAX_HISTORY_MESSAGES);

            createChatMessage("assistant", aiReply);

            showChatStatus(
                "Response generated successfully.",
                "success"
            );

            console.log(
                "Chatbot response received successfully."
            );

        } catch (error) {

            showRequestError(
                error,
                chatStatus,
                "Chat failed"
            );

        } finally {

            showChatTyping(false);

            setChatLoading(false);

            chatInput.focus();
        }
    }


    // ======================================
    // NEW CHAT
    // ======================================

    function startNewChat() {

        if (isChatLoading) return;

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

        showChatStatus("");

        chatInput.value = "";

        updateChatCharacterCount();

        showChatTyping(false);

        scrollChatToBottom();

        chatInput.focus();
    }


    function clearCurrentChat() {

        startNewChat();

        showChatStatus(
            "Conversation cleared.",
            "success"
        );
    }


    // ======================================
    // SUGGESTED PROMPTS
    // ======================================

    chatMessages.addEventListener("click", event => {

        const suggestion =
            event.target.closest(".chat-suggestion");

        if (!suggestion) return;

        const prompt = suggestion.dataset.prompt;

        if (!prompt || isChatLoading) return;

        chatInput.value = prompt;

        updateChatCharacterCount();

        sendChatMessage(prompt);
    });


    // ======================================
    // SEND BUTTON
    // ======================================

    sendChatButton.addEventListener("click", event => {

        event.preventDefault();

        console.log("Send button clicked.");

        sendChatMessage();
    });


    // ======================================
    // ENTER KEY
    // ======================================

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


    // ======================================
    // CHAT INPUT EVENTS
    // ======================================

    chatInput.addEventListener("input", () => {

        updateChatCharacterCount();

        showChatStatus("");
    });


    // ======================================
    // NEW CHAT BUTTON
    // ======================================

    newChatButton.addEventListener("click", event => {

        event.preventDefault();

        startNewChat();
    });


    // ======================================
    // CLEAR CHAT BUTTON
    // ======================================

    clearChatButton.addEventListener("click", event => {

        event.preventDefault();

        clearCurrentChat();
    });


    updateChatCharacterCount();

    showChatTyping(false);

    console.log(
        "Algomancer AI chatbot initialized successfully."
    );
}


// ==========================================
// 7. INITIALIZE ALL FOUR FEATURES
// ==========================================

function initializeAlgomancerAI() {

    console.log("Initializing Algomancer AI...");

    initializeCodeConverter();

    initializeCodeExplanation();

    initializeCodeGenerator();

    initializeAlgomancerChatbot();

    console.log(
        "All Algomancer AI features initialized."
    );
}


// ==========================================
// 8. DOM READY
// ==========================================

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeAlgomancerAI,
        { once: true }
    );

} else {

    initializeAlgomancerAI();
}


// ==========================================
// END OF ALGOMANCER AI JAVASCRIPT
// ==========================================
