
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


/* =========================================
   GET CONVERTER HTML ELEMENTS
========================================= */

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


/* =========================================
   GET AI EXPLANATION HTML ELEMENTS
========================================= */

const explainCodeInput = document.getElementById("explainCodeInput");

const explainLanguage = document.getElementById("explainLanguage");

const explainLanguageLabel = document.getElementById(
    "explainLanguageLabel"
);

const explainButton = document.getElementById("explainButton");

const explainButtonText = document.getElementById(
    "explainButtonText"
);

const explanationOutput = document.getElementById(
    "explanationOutput"
);

const explanationStatus = document.getElementById(
    "explanationStatus"
);

const explainInputLineCount = document.getElementById(
    "explainInputLineCount"
);

const explainClearButton = document.getElementById(
    "explainClearButton"
);

const copyExplanationButton = document.getElementById(
    "copyExplanationButton"
);

const explainStatusMessage = document.getElementById(
    "explainStatusMessage"
);


/* =========================================
   INITIAL VALUES
========================================= */

const DEFAULT_OUTPUT =
    "Your converted code will appear here...";

const DEFAULT_EXPLANATION =
    "Your code explanation will appear here...";

let hasConvertedCode = false;

let hasExplanation = false;


/* =========================================
   CONVERTER LANGUAGE LABELS
========================================= */

function updateLanguageLabels() {

    sourceLanguageLabel.textContent =
        inputLanguage.options[
            inputLanguage.selectedIndex
        ].text.toUpperCase();

    targetLanguageLabel.textContent =
        outputLanguage.options[
            outputLanguage.selectedIndex
        ].text.toUpperCase();
}


/* =========================================
   UPDATE CONVERTER LINE COUNTS
========================================= */

function updateLineCounts() {

    const inputLines = codeInput.value
        ? codeInput.value.split("\n").length
        : 0;

    const outputText = hasConvertedCode
        ? outputCode.textContent
        : "";

    const outputLines = outputText
        ? outputText.split("\n").length
        : 0;

    inputLineCount.textContent =
        `${inputLines} ${inputLines === 1 ? "line" : "lines"}`;

    outputLineCount.textContent =
        `${outputLines} ${outputLines === 1 ? "line" : "lines"}`;
}


/* =========================================
   CONVERTER STATUS MESSAGE
========================================= */

function showStatus(message, type) {

    statusMessage.textContent = message;

    statusMessage.className =
        `status-message ${type}`;
}


function clearStatus() {

    statusMessage.textContent = "";

    statusMessage.className = "status-message";
}


/* =========================================
   RESET CONVERTER OUTPUT
========================================= */

function resetOutput() {

    outputCode.textContent = DEFAULT_OUTPUT;

    hasConvertedCode = false;

    updateLineCounts();
}


/* =========================================
   CONVERTER LOADING STATE
========================================= */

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

        showStatus(
            "Please enter your source code first.",
            "error"
        );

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

        console.error(
            "Algomancer conversion error:",
            error
        );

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

    try {

        await navigator.clipboard.writeText(
            outputCode.textContent
        );

        showStatus(
            "Converted code copied to clipboard!",
            "success"
        );

    } catch (error) {

        console.error("Clipboard error:", error);

        showStatus(
            "Unable to copy. Please copy the code manually.",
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

    const extension =
        extensionMap[outputLanguage.value];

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
   CLEAR CONVERTER SOURCE CODE
========================================= */

function clearCode() {

    codeInput.value = "";

    resetOutput();

    clearStatus();

    codeInput.focus();
}


/* =========================================
   SWAP CONVERTER LANGUAGES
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
   AI EXPLANATION LANGUAGE LABEL
========================================= */

function updateExplanationLanguageLabel() {

    explainLanguageLabel.textContent =
        explainLanguage.options[
            explainLanguage.selectedIndex
        ].text.toUpperCase();
}


/* =========================================
   UPDATE EXPLANATION LINE COUNT
========================================= */

function updateExplanationLineCount() {

    const lines = explainCodeInput.value
        ? explainCodeInput.value.split("\n").length
        : 0;

    explainInputLineCount.textContent =
        `${lines} ${lines === 1 ? "line" : "lines"}`;
}


/* =========================================
   AI EXPLANATION STATUS MESSAGE
========================================= */

function showExplanationStatus(message, type) {

    explainStatusMessage.textContent = message;

    explainStatusMessage.className =
        `status-message ${type}`;
}


function clearExplanationStatus() {

    explainStatusMessage.textContent = "";

    explainStatusMessage.className = "status-message";
}


/* =========================================
   EXPLANATION LOADING STATE
========================================= */

function setExplanationLoading(isLoading) {

    explainButton.disabled = isLoading;

    if (isLoading) {

        explainButtonText.textContent =
            "Analyzing Code...";

        explanationStatus.textContent =
            "AI is analyzing your code...";

    } else {

        explainButtonText.textContent =
            "Explain Code";
    }
}


/* =========================================
   RESET EXPLANATION OUTPUT
========================================= */

function resetExplanation() {

    explanationOutput.textContent =
        DEFAULT_EXPLANATION;

    explanationStatus.textContent =
        "Waiting for code";

    hasExplanation = false;
}


/* =========================================
   AI CODE EXPLANATION
========================================= */

async function explainCode() {

    const code = explainCodeInput.value.trim();

    const language = explainLanguage.value;

    clearExplanationStatus();

    if (!code) {

        showExplanationStatus(
            "Please enter your code first.",
            "error"
        );

        explainCodeInput.focus();

        return;
    }

    resetExplanation();

    setExplanationLoading(true);

    showExplanationStatus(
        "Algomancer AI is analyzing your code. Please wait...",
        "loading"
    );

    try {

        console.log(
            "Explanation API URL:",
            `${API_URL}/explain`
        );

        const response = await fetch(`${API_URL}/explain`, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                code: code,

                input_language: language

            })

        });

        console.log(
            "Backend HTTP Status:",
            response.status
        );

        const responseText = await response.text();

        console.log(
            "Backend Raw Response:",
            responseText
        );

        let data;

        try {

            data = JSON.parse(responseText);

        } catch {

            throw new Error(
                `Backend returned an invalid JSON response: ${responseText}`
            );
        }

        if (!response.ok) {

            throw new Error(
                data.detail ||
                data.explanation ||
                `Backend returned HTTP ${response.status}`
            );
        }

        if (!data.explanation) {

            throw new Error(
                "No explanation was returned by the backend."
            );
        }

        const result = data.explanation.trim();

        if (
            result.startsWith("Server Error:") ||
            result.startsWith("API Error:") ||
            result.startsWith("Unexpected API response:")
        ) {

            throw new Error(result);
        }

        explanationOutput.textContent = result;

        hasExplanation = true;

        explanationStatus.textContent =
            "Explanation generated successfully";

        showExplanationStatus(
            "Code explanation generated successfully!",
            "success"
        );

    } catch (error) {

        console.error(
            "Algomancer explanation error:",
            error
        );

        resetExplanation();

        showExplanationStatus(
            error.message.includes("Failed to fetch")
                ? "Unable to connect to the backend. Please check the server and try again."
                : `Explanation failed: ${error.message}`,
            "error"
        );

    } finally {

        setExplanationLoading(false);
    }
}


/* =========================================
   COPY AI EXPLANATION
========================================= */

async function copyExplanation() {

    if (!hasExplanation) {

        showExplanationStatus(
            "There is no explanation to copy yet.",
            "error"
        );

        return;
    }

    try {

        await navigator.clipboard.writeText(
            explanationOutput.textContent
        );

        showExplanationStatus(
            "AI explanation copied to clipboard!",
            "success"
        );

    } catch (error) {

        console.error(
            "Explanation clipboard error:",
            error
        );

        showExplanationStatus(
            "Unable to copy. Please copy the explanation manually.",
            "error"
        );
    }
}


/* =========================================
   CLEAR AI EXPLANATION INPUT
========================================= */

function clearExplanationCode() {

    explainCodeInput.value = "";

    resetExplanation();

    updateExplanationLineCount();

    clearExplanationStatus();

    explainCodeInput.focus();
}


/* =========================================
   EVENT LISTENERS - CONVERTER
========================================= */

convertButton.addEventListener(
    "click",
    optimizeCode
);

copyButton.addEventListener(
    "click",
    copyCode
);

downloadButton.addEventListener(
    "click",
    downloadCode
);

clearButton.addEventListener(
    "click",
    clearCode
);

swapButton.addEventListener(
    "click",
    swapLanguages
);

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


/* =========================================
   EVENT LISTENERS - AI EXPLANATION
========================================= */

explainButton.addEventListener(
    "click",
    explainCode
);

copyExplanationButton.addEventListener(
    "click",
    copyExplanation
);

explainClearButton.addEventListener(
    "click",
    clearExplanationCode
);

explainLanguage.addEventListener("change", () => {

    updateExplanationLanguageLabel();

    clearExplanationStatus();

});

explainCodeInput.addEventListener("input", () => {

    updateExplanationLineCount();

    clearExplanationStatus();

});


/* =========================================
   INITIALIZE FRONTEND
========================================= */

updateLanguageLabels();

updateLineCounts();

resetOutput();

updateExplanationLanguageLabel();

updateExplanationLineCount();

resetExplanation();

console.log(
    "Algomancer AI frontend initialized successfully."
);
