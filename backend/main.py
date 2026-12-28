
import os
import requests

from dotenv import load_dotenv
from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware


# ==========================================
# ENVIRONMENT CONFIGURATION
# ==========================================

load_dotenv()

API_KEY = os.getenv("OPENROUTER_API_KEY")

app = FastAPI(
    title="Algomancer AI API",
    description="AI-powered code conversion, explanation and generation.",
    version="1.1.0"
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


# ==========================================
# AI CODE CONVERSION
# ==========================================

@app.post("/optimize")
async def optimize_code(request: CodeRequest):

    if not API_KEY:
        return {
            "optimized_code": "Server Error: OpenRouter API key is not configured."
        }

    prompt = f"""
Convert the following {request.input_language} code into
{request.output_language} and optimize it.

IMPORTANT:
Return ONLY the final code.
Do NOT explain anything.
Do NOT include headings.
Do NOT include markdown formatting.

Code:
{request.code}
"""

    try:

        response = requests.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "model": "openrouter/auto",
                "messages": [
                    {
                        "role": "user",
                        "content": prompt
                    }
                ]
            },
            timeout=60
        )

        data = response.json()

        if "error" in data:
            return {
                "optimized_code": f"API Error: {data['error']['message']}"
            }

        if "choices" not in data:
            return {
                "optimized_code": f"Unexpected API response: {data}"
            }

        optimized_code = data["choices"][0]["message"]["content"]

        return {
            "optimized_code": optimized_code.strip()
        }

    except Exception as e:

        return {
            "optimized_code": f"Server Error: {str(e)}"
        }


# ==========================================
# AI CODE EXPLANATION
# ==========================================

@app.post("/explain")
async def explain_code(request: ExplainRequest):

    if not API_KEY:
        return {
            "explanation": "Server Error: OpenRouter API key is not configured."
        }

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
Explain the complexity when it can be determined.
Do not invent complexity values if the code does not provide enough information.

6. EXAMPLE EXECUTION
Provide a simple example of how the code works.

IMPORTANT:
- Use professional but beginner-friendly English.
- Preserve technical accuracy.
- Do not invent functionality that is not present.
- Mention potential errors or limitations when relevant.
- Format the response using Markdown.
- If the code is incomplete, clearly mention that.

CODE:
{request.code}
"""

    try:

        response = requests.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "model": "openrouter/auto",
                "messages": [
                    {
                        "role": "user",
                        "content": prompt
                    }
                ]
            },
            timeout=60
        )

        data = response.json()

        if "error" in data:
            return {
                "explanation": f"API Error: {data['error']['message']}"
            }

        if "choices" not in data:
            return {
                "explanation": "Unexpected API response from OpenRouter."
            }

        explanation = data["choices"][0]["message"]["content"]

        return {
            "explanation": explanation.strip()
        }

    except Exception as e:

        return {
            "explanation": f"Server Error: {str(e)}"
        }


# ==========================================
# AI CODE GENERATOR
# ==========================================

@app.post("/generate")
async def generate_code(request: GenerateRequest):

    # Check API key

    if not API_KEY:
        return {
            "generated_code": "Server Error: OpenRouter API key is not configured."
        }

    # Validate prompt

    if not request.prompt.strip():
        return {
            "generated_code": "Please describe the program you want to generate."
        }

    # Validate language

    language = request.language.strip()

    if language not in SUPPORTED_LANGUAGES:
        return {
            "generated_code": (
                f"Unsupported language: {language}. "
                "Please select a supported language."
            )
        }

    # ======================================
    # LANGUAGE-SPECIFIC INSTRUCTIONS
    # ======================================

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

Use standard SQL syntax unless the user specifies a database
such as MySQL, PostgreSQL, SQLite or SQL Server.

Use appropriate CREATE, INSERT, SELECT, UPDATE, DELETE,
JOIN, GROUP BY and other SQL operations when required.

Do not invent table names or columns beyond the requirements.
If a schema is missing, define a reasonable example schema
when necessary and make it clear in SQL comments.
""",

        "Angular": """
Generate Angular application code using TypeScript.

Use Angular components, services, templates and dependency
injection where appropriate.

Follow modern Angular conventions.
Use standalone components by default unless the user requests
a different project structure.

When multiple files are necessary, separate them using clear
file-name comments inside the generated output.
""",

        "React": """
Generate React application code.

Use JavaScript JSX by default unless the user requests TypeScript.

Use functional components and React Hooks where appropriate.

Follow modern React conventions.
When multiple files are necessary, separate them using clear
file-name comments inside the generated output.
"""
    }

    specific_instruction = language_instructions[language]

    # ======================================
    # AI GENERATION PROMPT
    # ======================================

    prompt = f"""
You are an expert software developer and software architect.

Your task is to generate complete, correct and useful code
based on the user's requirements.

SELECTED TECHNOLOGY:
{language}

LANGUAGE-SPECIFIC INSTRUCTIONS:
{specific_instruction}

USER REQUIREMENTS:
{request.prompt}

IMPORTANT INSTRUCTIONS:

1. Follow the selected technology strictly.
2. Generate complete code whenever the requirements allow it.
3. Use correct syntax and appropriate conventions.
4. Use meaningful variable, function and component names.
5. Handle common errors and edge cases.
6. Avoid unnecessary complexity.
7. Add useful comments where they improve understanding.
8. Do not invent requirements that the user has not requested.
9. For frameworks, generate appropriate framework-specific code.
10. For SQL, generate valid database queries.
11. If multiple files are needed, clearly identify file names
    using comments inside the output.
12. Do not include explanations outside the generated code.
13. Do not include Markdown code fences.
14. Do not include introductory headings.

Return ONLY the generated source code.
"""

    # ======================================
    # SEND REQUEST TO OPENROUTER
    # ======================================

    try:

        response = requests.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {API_KEY}",
                "Content-Type": "application/json"
            },
            json={
                "model": "openrouter/auto",
                "messages": [
                    {
                        "role": "user",
                        "content": prompt
                    }
                ]
            },
            timeout=60
        )

        data = response.json()

        # Handle API errors

        if "error" in data:
            return {
                "generated_code": (
                    f"API Error: "
                    f"{data['error'].get('message', 'Unknown API error')}"
                )
            }

        # Validate response

        if "choices" not in data or not data["choices"]:
            return {
                "generated_code": "Unexpected API response from OpenRouter."
            }

        generated_code = data["choices"][0]["message"]["content"]

        if not generated_code:
            return {
                "generated_code": (
                    "The AI did not generate any code. Please try again."
                )
            }

        return {
            "generated_code": generated_code.strip()
        }

    except Exception as e:

        return {
            "generated_code": f"Server Error: {str(e)}"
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
            "Code Conversion",
            "AI Code Explanation",
            "AI Code Generation"
        ],
        "supported_generation_languages": list(SUPPORTED_LANGUAGES)
    }
