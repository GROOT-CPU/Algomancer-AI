/* =========================================
   ALGOMANCER AI - FRONTEND LOGIC
========================================= */

/* AUTO SWITCH LOCAL / DEPLOYED BACKEND */

const isLocal = ["localhost", "127.0.0.1"].includes(
    window.location.hostname
);

const API_URL = isLocal
    ? "http://127.0.0.1:8000"
    : "https://algomancer-backend.onrender.com";


/* GET HTML ELEMENTS */

const codeInput = document.getElementById("codeInput");
const outputCode = document.getElementById("outputCode");

const inputLanguage = document.getElementById("inputLanguage");
const outputLanguage = document.getElementById("outputLanguage");

const convertButton = document.getElementById("convertButton");
const buttonText = document.getElementById("buttonText");
const buttonIcon = document.getElementById("buttonIcon");

const copyButton = document.getElementById("copyButton");
const downloadButton = document.getElementById("downloadButton");
const clearButton = document.getElementById("clearButton");
const swapButton = document.getElementById("swapButton");

const statusMessage = document.getElementById("statusMessage");

const inputLineCount = document.getElementById("inputLineCount");
const outputLineCount = document.getElementById("outputLineCount");

const sourceLanguageLabel = document.getElementById("sourceLanguageLabel");
const targetLanguageLabel = document.getElementById("targetLanguageLabel");


/* INITIAL VALUES */

const DEFAULT_OUTPUT = "Your converted code will appear here...";

let hasConvertedCode = false;


/* LANGUAGE LABELS */

function updateLanguageLabels() {

    sourceLanguageLabel.textContent =
        inputLanguage.options[inputLanguage.selectedIndex].text.toUpperCase();

    targetLanguageLabel.textContent =
        outputLanguage.options[outputLanguage.selectedIndex].text.toUpperCase();
}


/* UPDATE LINE COUNTS */

function updateLineCounts() {

    const inputLines = codeInput.value
        ? codeInput.value.split("\n").length
        : 0;

    const outputText = hasConvertedCode ? outputCode.textContent : "";

    const outputLines = outputText
        ? outputText.split("\n").length
        : 0;

    inputLineCount.textContent =
        `${inputLines} ${inputLines === 1 ? "line" : "lines"}`;

    outputLineCount.textContent =
        `${outputLines} ${outputLines === 1 ? "line" : "lines"}`;
}


/* SHOW STATUS MESSAGE */

function showStatus(message, type) {

    statusMessage.textContent = message;
    statusMessage.className = `status-message ${type}`;
}


/* CLEAR STATUS MESSAGE */

function clearStatus() {

    statusMessage.textContent = "";
    statusMessage.className = "status-message";
}


/* RESET OUTPUT */

function resetOutput() {

    outputCode.textContent = DEFAULT_OUTPUT;
    hasConvertedCode = false;

    updateLineCounts();
}


/* LOADING STATE */

function setLoading(isLoading) {

    convertButton.disabled = isLoading;

    if (isLoading) {

        buttonIcon.textContent = "✦";
        buttonIcon.classList.add("loading-pulse");

        buttonText.textContent = "Converting...";

    } else {

        buttonIcon.textContent = "⚡";
        buttonIcon.classList.remove("loading-pulse");

        buttonText.textContent = "Convert & Optimize";
    }
}


/* =========================================
   CONVERT / OPTIMIZE CODE
========================================= */

async function optimizeCode() {

    const code = codeInput.value.trim();

    const sourceLanguage = inputLanguage.value;
    const targetLanguage = outputLanguage.value;

    clearStatus();

    if (!code) {

        showStatus("Please enter your source code first.", "error");

        codeInput.focus();
        return;
    }

    if (sourceLanguage === targetLanguage) {

        showStatus(
            "Please select two different programming languages.",
            "error"
        );

        return;
    }

    resetOutput();

    setLoading(true);

    showStatus(
        "Algomancer AI is processing your code. Please wait...",
        "loading"
    );

    try {

        const response = await fetch(`${API_URL}/optimize`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                code: code,

                input_language: sourceLanguage,

                output_language: targetLanguage

            })

        });

        if (!response.ok) {

            throw new Error(
                `Backend returned HTTP ${response.status}`
            );
        }

        const data = await response.json();

        if (!data.optimized_code) {

            throw new Error("No converted code was returned.");
        }

        const result = data.optimized_code.trim();

        if (
            result.startsWith("Server Error:") ||
            result.startsWith("API Error:") ||
            result.startsWith("Unexpected API response:")
        ) {

            throw new Error(result);
        }

        outputCode.textContent = result;

        hasConvertedCode = true;

        updateLineCounts();

        showStatus(
            "Code converted successfully! Your result is ready.",
            "success"
        );

    } catch (error) {

        console.error("Algomancer conversion error:", error);

        resetOutput();

        showStatus(
            error.message.includes("Failed to fetch")
                ? "Unable to connect to the backend. Please check the server and try again."
                : `Conversion failed: ${error.message}`,
            "error"
        );

    } finally {

        setLoading(false);
    }
}


/* =========================================
   COPY OUTPUT CODE
========================================= */

async function copyCode() {

    if (!hasConvertedCode) {

        showStatus(
            "There is no converted code to copy yet.",
            "error"
        );

        return;
    }

    const code = outputCode.textContent;

    try {

        await navigator.clipboard.writeText(code);

        showStatus(
            "Converted code copied to clipboard!",
            "success"
        );

    } catch (error) {

        console.error("Clipboard error:", error);

        showStatus(
            "Unable to copy. Please select and copy the code manually.",
            "error"
        );
    }
}


/* =========================================
   DOWNLOAD OUTPUT CODE
========================================= */

function downloadCode() {

    if (!hasConvertedCode) {

        showStatus(
            "There is no converted code to download yet.",
            "error"
        );

        return;
    }

    const code = outputCode.textContent;

    const extensionMap = {

        python: "py",
        java: "java",
        javascript: "js",
        c: "c",
        cpp: "cpp"

    };

    const extension = extensionMap[outputLanguage.value];

    const blob = new Blob(
        [code],
        { type: "text/plain;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = `algomancer_output.${extension}`;

    document.body.appendChild(link);

    link.click();

    document.body.removeChild(link);

    URL.revokeObjectURL(url);

    showStatus(
        "Your converted code has been downloaded!",
        "success"
    );
}


/* =========================================
   CLEAR SOURCE CODE
========================================= */

function clearCode() {

    codeInput.value = "";

    resetOutput();

    clearStatus();

    codeInput.focus();
}


/* =========================================
   SWAP LANGUAGES
========================================= */

function swapLanguages() {

    const previousInput = inputLanguage.value;

    inputLanguage.value = outputLanguage.value;

    outputLanguage.value = previousInput;

    updateLanguageLabels();

    clearStatus();

    resetOutput();
}


/* =========================================
   EVENT LISTENERS
========================================= */

convertButton.addEventListener("click", optimizeCode);

copyButton.addEventListener("click", copyCode);

downloadButton.addEventListener("click", downloadCode);

clearButton.addEventListener("click", clearCode);

swapButton.addEventListener("click", swapLanguages);

inputLanguage.addEventListener("change", () => {

    updateLanguageLabels();
    clearStatus();

});

outputLanguage.addEventListener("change", () => {

    updateLanguageLabels();
    clearStatus();

});

codeInput.addEventListener("input", () => {

    updateLineCounts();
    clearStatus();

});


/* INITIALIZE */

updateLanguageLabels();

updateLineCounts();

resetOutput();

console.log("Algomancer AI frontend initialized successfully.");