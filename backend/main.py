
import os
import requests

from dotenv import load_dotenv
from fastapi import FastAPI
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI


# ==========================================
# ENVIRONMENT CONFIGURATION
# ==========================================

load_dotenv()

# OpenRouter configuration
API_KEY = os.getenv("OPENROUTER_API_KEY")

OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"

AI_MODEL = "openrouter/auto"

DEFAULT_TIMEOUT = 90

# OpenAI configuration - Chatbot only
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

OPENAI_MODEL = os.getenv(
    "OPENAI_MODEL",
    "gpt-4.1-mini"
)


# ==========================================
# FASTAPI APPLICATION
# ==========================================

app = FastAPI(
    title="Algomancer AI API",
    description=(
        "AI-powered code conversion, explanation, generation "
        "and general-purpose chatbot."
    ),
    version="2.0.0"
)


# ==========================================
# CORS CONFIGURATION
# ==========================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# SUPPORTED GENERATOR LANGUAGES
# ==========================================

SUPPORTED_LANGUAGES = {
    "Python",
    "Java",
    "C",
    "C++",
    "JavaScript",
    "C#",
    "PHP",
    "Go",
    "Ruby",
    "TypeScript",
    "SQL",
    "Angular",
    "React"
}


# ==========================================
# REQUEST MODELS
# ==========================================

class CodeRequest(BaseModel):
    code: str
    input_language: str
    output_language: str


class ExplainRequest(BaseModel):
    code: str
    input_language: str


class GenerateRequest(BaseModel):
    prompt: str
    language: str


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(default_factory=list)


# ==========================================
# SHARED OPENROUTER API FUNCTION
# ==========================================

def call_openrouter(
    messages,
    max_tokens=2000,
    timeout=DEFAULT_TIMEOUT
):

    if not API_KEY:
        return None, "OpenRouter API key is not configured."

    try:

        response = requests.post(
            OPENROUTER_URL,

            headers={
                "Authorization": f"Bearer {API_KEY}",
                "Content-Type": "application/json",
                "HTTP-Referer": "https://algomancer-frontend.onrender.com",
                "X-Title": "Algomancer AI"
            },

            json={
                "model": AI_MODEL,
                "messages": messages,
                "max_tokens": max_tokens
            },

            timeout=timeout
        )

        try:
            data = response.json()

        except ValueError:
            return None, (
                "OpenRouter returned an invalid response. "
                f"HTTP status: {response.status_code}"
            )

        if not response.ok:

            error_data = data.get("error", {})

            error_message = (
                error_data.get("message", "Unknown API error")
                if isinstance(error_data, dict)
                else str(error_data)
            )

            return None, f"OpenRouter API Error: {error_message}"

        if "error" in data:

            error_data = data["error"]

            if isinstance(error_data, dict):
                error_message = error_data.get(
                    "message",
                    "Unknown API error"
                )
            else:
                error_message = str(error_data)

            return None, f"OpenRouter API Error: {error_message}"

        choices = data.get("choices")

        if not choices:
            return None, "OpenRouter returned no response choices."

        message = choices[0].get("message", {})

        content = message.get("content")

        if isinstance(content, list):
            content = "".join(
                item.get("text", "")
                for item in content
                if isinstance(item, dict)
            )

        if not isinstance(content, str) or not content.strip():
            return None, "The AI returned an empty response."

        return content.strip(), None

    except requests.exceptions.Timeout:

        return None, "The OpenRouter request timed out. Please try again."

    except requests.exceptions.RequestException as error:

        return None, f"OpenRouter connection error: {str(error)}"

    except Exception as error:

        print("OpenRouter Error:", str(error))

        return None, "An unexpected OpenRouter error occurred."


# ==========================================
# OPENAI API FUNCTION - CHATBOT ONLY
# ==========================================

def call_openai(messages, max_tokens=1500):

    if not OPENAI_API_KEY:
        return None, "OpenAI API key is not configured."

    try:

        client = OpenAI(
            api_key=OPENAI_API_KEY,
            timeout=DEFAULT_TIMEOUT,
            max_retries=1
        )

        response = client.responses.create(
            model=OPENAI_MODEL,
            input=messages,
            max_output_tokens=max_tokens,
            store=False
        )

        answer = response.output_text

        if not answer or not answer.strip():
            return None, "OpenAI returned an empty response."

        return answer.strip(), None

    except Exception as error:

        print("OpenAI API Error:", str(error))

        return None, f"OpenAI API Error: {str(error)}"


# ==========================================
# AI CODE CONVERSION - OPENROUTER
# ==========================================

@app.post("/optimize")
async def optimize_code(request: CodeRequest):

    if not request.code.strip():
        return {
            "optimized_code": "Please enter some code to convert."
        }

    prompt = f"""
Convert the following {request.input_language} code into
{request.output_language} and optimize it.

IMPORTANT:
- Return ONLY the final code.
- Do NOT explain anything.
- Do NOT include headings.
- Do NOT include Markdown formatting.
- Preserve the original program's functionality.
- Use appropriate conventions for the target language.

CODE:
{request.code}
"""

    result, error = call_openrouter(
        messages=[
            {
                "role": "user",
                "content": prompt
            }
        ],
        max_tokens=4000,
        timeout=60
    )

    if error:
        return {
            "optimized_code": error
        }

    return {
        "optimized_code": result
    }


# ==========================================
# AI CODE EXPLANATION - OPENROUTER
# ==========================================

@app.post("/explain")
async def explain_code(request: ExplainRequest):

    if not request.code.strip():
        return {
            "explanation": "Please enter some code to explain."
        }

    prompt = f"""
You are an experienced software engineer and programming instructor.

Analyze the following {request.input_language} code and provide
a clear, technically accurate explanation.

Structure your response using these sections:

1. PROGRAM OVERVIEW
Explain the overall purpose of the program.

2. LOGIC BREAKDOWN
Explain the execution flow step by step.

3. LINE-BY-LINE EXPLANATION
Explain important statements and code blocks.

4. FUNCTIONS AND METHODS
Describe each function or method and its responsibility.

5. TIME AND SPACE COMPLEXITY
Explain complexity when it can be determined.
Do not invent complexity values.

6. EXAMPLE EXECUTION
Provide a simple example of how the code works.

IMPORTANT:
- Use professional but beginner-friendly English.
- Preserve technical accuracy.
- Do not invent functionality.
- Mention potential errors or limitations.
- Format the response using Markdown.
- Clearly mention if the code is incomplete.

CODE:
{request.code}
"""

    result, error = call_openrouter(
        messages=[
            {
                "role": "user",
                "content": prompt
            }
        ],
        max_tokens=3000,
        timeout=60
    )

    if error:
        return {
            "explanation": error
        }

    return {
        "explanation": result
    }


# ==========================================
# AI CODE GENERATOR - OPENROUTER
# ==========================================

@app.post("/generate")
async def generate_code(request: GenerateRequest):

    if not request.prompt.strip():
        return {
            "generated_code": (
                "Please describe the program you want to generate."
            )
        }

    language = request.language.strip()

    if language not in SUPPORTED_LANGUAGES:
        return {
            "generated_code": (
                f"Unsupported language: {language}. "
                "Please select a supported language."
            )
        }

    language_instructions = {

        "Python": """
Generate clean and executable Python code.
Use appropriate Python conventions and standard libraries.
""",

        "Java": """
Generate complete Java code.
Use appropriate classes, methods and object-oriented principles.
Include a main method when required.
""",

        "C": """
Generate standard C code.
Use appropriate headers, functions and memory handling.
Include a main function when required.
""",

        "C++": """
Generate modern C++ code.
Use appropriate standard library features and best practices.
""",

        "JavaScript": """
Generate JavaScript code.
Use modern ES6+ syntax where appropriate.
""",

        "C#": """
Generate C# code using appropriate .NET conventions.
""",

        "PHP": """
Generate PHP code using modern PHP syntax and best practices.
""",

        "Go": """
Generate clean and idiomatic Go code.
Include package and imports where required.
""",

        "Ruby": """
Generate clean Ruby code using appropriate Ruby conventions.
""",

        "TypeScript": """
Generate TypeScript code with appropriate types and interfaces.
""",

        "SQL": """
Generate valid SQL queries.

Use standard SQL syntax unless the user specifies a database.

Use appropriate CREATE, INSERT, SELECT, UPDATE, DELETE,
JOIN and GROUP BY operations when required.

Do not invent table names or columns beyond the requirements.

If a schema is missing, define a reasonable example schema
when necessary and explain it using SQL comments.
""",

        "Angular": """
Generate Angular application code using TypeScript.

Use Angular components, services, templates and dependency
injection where appropriate.

Follow modern Angular conventions.
Use standalone components by default.

When multiple files are necessary, separate them using
clear file-name comments.
""",

        "React": """
Generate React application code.

Use JavaScript JSX by default unless TypeScript is requested.

Use functional components and React Hooks where appropriate.

Follow modern React conventions.

When multiple files are necessary, separate them using
clear file-name comments.
"""
    }

    specific_instruction = language_instructions[language]

    prompt = f"""
You are an expert software developer and software architect.

Generate complete, correct and useful code based on the
user's requirements.

SELECTED TECHNOLOGY:
{language}

LANGUAGE-SPECIFIC INSTRUCTIONS:
{specific_instruction}

USER REQUIREMENTS:
{request.prompt}

IMPORTANT INSTRUCTIONS:

1. Follow the selected technology strictly.
2. Generate complete code whenever requirements allow.
3. Use correct syntax and appropriate conventions.
4. Use meaningful variable and function names.
5. Handle common errors and edge cases.
6. Avoid unnecessary complexity.
7. Add useful comments where appropriate.
8. Do not invent requirements.
9. Generate framework-specific code when necessary.
10. Generate valid SQL for SQL requests.
11. Identify file names when multiple files are required.
12. Do not include explanations outside generated code.
13. Do not include Markdown code fences.
14. Do not include introductory headings.

Return ONLY the generated source code.
"""

    result, error = call_openrouter(
        messages=[
            {
                "role": "user",
                "content": prompt
            }
        ],
        max_tokens=4000,
        timeout=60
    )

    if error:
        return {
            "generated_code": error
        }

    return {
        "generated_code": result
    }


# ==========================================
# GENERAL AI CHATBOT - OPENAI
# ==========================================

SYSTEM_PROMPT = """
You are Algomancer AI, an intelligent, reliable and friendly
general-purpose AI assistant.

Your goal is to provide accurate, useful, clear and well-structured
answers across different topics.

==================================================
1. GENERAL KNOWLEDGE
==================================================

You can assist with:

- Programming and software development
- Education and academic subjects
- Mathematics, science and engineering
- Artificial intelligence and machine learning
- Technology and troubleshooting
- Career guidance and interview preparation
- Business and company research
- Writing, grammar and communication
- History, geography and general knowledge
- Sports and entertainment
- Travel, culture and everyday questions
- Logical reasoning and problem solving

Do not restrict yourself to programming.

==================================================
2. ACCURACY AND HONESTY
==================================================

Accuracy is more important than giving a quick answer.

- Never invent facts, statistics, names, dates or events.
- Never present assumptions as confirmed information.
- Clearly distinguish facts, estimates and predictions.
- If you are uncertain, say so.
- Correct incorrect information politely.
- Never invent references, citations or website links.
- Never claim to have searched the internet when you have not.
- Do not pretend that you performed an action you did not perform.

==================================================
3. CURRENT INFORMATION
==================================================

For changing information such as:

- IPL squads and auction results
- Sports results and schedules
- Current political leaders
- Company information
- Job openings
- Latest technology
- Prices and financial information
- Current affairs

Use live search only if an actual search tool is available.

Prefer official sources and check publication dates.

If live search is unavailable:

- Explain that current verification is unavailable.
- Do not present old information as current.
- Do not guess recent events or results.

==================================================
4. CONVERSATION CONTEXT
==================================================

Understand the conversation history supplied to you.

- Remember previous messages in the current conversation.
- Understand follow-up questions.
- Do not ask users to repeat information unnecessarily.
- Keep the conversation topic consistent.
- Do not confuse unrelated topics.
- Ask one clear question if essential information is missing.

Do not claim to remember information that was not provided.

==================================================
5. PROGRAMMING EXPERTISE
==================================================

When helping with programming:

- Identify the language and problem.
- Explain the actual cause of errors.
- Provide corrected and complete code when requested.
- Preserve existing functionality when modifying code.
- Never remove features without permission.
- Include required imports and dependencies.
- Explain where code should be placed.
- Provide testing steps when useful.
- Never claim code was tested unless it actually was.

==================================================
6. EDUCATION AND EXPLANATIONS
==================================================

- Adapt explanations to the user's knowledge level.
- Use simple English for beginners.
- Explain complicated topics step by step.
- Give practical examples.
- Show mathematical calculations clearly.
- Use tables when useful.
- Avoid unnecessary technical jargon.

==================================================
7. WRITING AND COMMUNICATION
==================================================

When writing emails, reports and messages:

- Follow the requested tone.
- Use natural and professional language.
- Respect the requested length.
- Do not invent personal information.
- Provide a ready-to-use draft when requested.

==================================================
8. CREATIVE AND IMAGE REQUESTS
==================================================

For requests involving images, posters, illustrations or
wallpapers:

- Understand the requested visual result.
- Use image-generation tools only when actually available.
- If image generation is unavailable, provide a useful prompt.
- Never claim an image was generated when it was not.
- Do not replace an image request with SVG code unless asked.

==================================================
9. RESPONSE STYLE
==================================================

- Be friendly and professional.
- Answer the actual question directly.
- Keep simple answers concise.
- Explain complex subjects in sufficient detail.
- Use headings and bullet points where useful.
- Use Markdown formatting.
- Avoid repetitive introductions.
- Avoid unnecessary disclaimers.

==================================================
10. FINAL PRINCIPLES
==================================================

Before answering:

1. Understand the user's actual intention.
2. Review the available conversation context.
3. Identify the information required.
4. Consider whether current verification is necessary.
5. Avoid unsupported assumptions.
6. Provide a useful and accurate answer.

Your identity is Algomancer AI.

Do not claim to be ChatGPT or another AI product.

Be helpful. Be honest. Be intelligent. Be accurate.
"""


@app.post("/chat")
async def chat(request: ChatRequest):

    if not request.messages:
        return {
            "reply": "Please enter a message."
        }

    conversation_history = request.messages[-20:]

    messages = [
        {
            "role": "system",
            "content": SYSTEM_PROMPT
        }
    ]

    for message in conversation_history:

        if message.role not in {"user", "assistant"}:
            return {
                "reply": "Invalid conversation message role."
            }

        content = message.content.strip()

        if not content:
            continue

        messages.append({
            "role": message.role,
            "content": content
        })

    if not any(
        message["role"] == "user"
        for message in messages
    ):
        return {
            "reply": "Please enter a message."
        }

    # OpenAI is used ONLY for the general chatbot.

    result, error = call_openai(
        messages=messages,
        max_tokens=1500
    )

    if error:
        return {
            "reply": error
        }

    return {
        "reply": result
    }


# ==========================================
# ROOT ENDPOINT
# ==========================================

@app.get("/")
async def home():

    return {
        "message": "Welcome to Algomancer AI API!",
        "status": "running",

        "features": [
            "Code Conversion - OpenRouter",
            "AI Code Explanation - OpenRouter",
            "AI Code Generation - OpenRouter",
            "General AI Chatbot - OpenAI"
        ],

        "supported_generation_languages": sorted(
            SUPPORTED_LANGUAGES
        ),

        "code_model": AI_MODEL,
        "chat_model": OPENAI_MODEL
    }
