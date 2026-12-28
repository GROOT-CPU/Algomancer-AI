
import os
import requests

from dotenv import load_dotenv
from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware


# ==========================================
# ENVIRONMENT CONFIGURATION
# ==========================================

# Load local .env file (Render uses its own environment variables)
load_dotenv()

# Read OpenRouter API key securely
API_KEY = os.getenv("OPENROUTER_API_KEY")

app = FastAPI(
    title="Algomancer AI API",
    description="AI-powered code conversion, explanation and generation.",
    version="1.0.0"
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
# REQUEST MODELS
# ==========================================

# Request structure for code conversion
class CodeRequest(BaseModel):
    code: str
    input_language: str
    output_language: str


# Request structure for code explanation
class ExplainRequest(BaseModel):
    code: str
    input_language: str


# Request structure for AI code generation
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
Convert the following {request.input_language} code into {request.output_language} and optimize it.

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

Analyze the following {request.input_language} code and provide a
clear, technically accurate explanation.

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

    # Check API key configuration
    if not API_KEY:
        return {
            "generated_code": "Server Error: OpenRouter API key is not configured."
        }

    # Validate user prompt
    if not request.prompt.strip():
        return {
            "generated_code": "Please describe the program you want to generate."
        }

    # Validate programming language
    if not request.language.strip():
        return {
            "generated_code": "Please select a programming language."
        }

    prompt = f"""
You are an expert software developer with strong knowledge
of programming languages, algorithms and software development.

Your task is to generate a complete, correct and efficient
program based on the user's requirements.

TARGET PROGRAMMING LANGUAGE:
{request.language}

USER REQUIREMENTS:
{request.prompt}

IMPORTANT INSTRUCTIONS:

1. Generate the solution using only the selected programming language.
2. Write complete and executable code whenever the requirements allow it.
3. Use correct syntax and appropriate programming conventions.
4. Include meaningful variable and function names.
5. Handle common edge cases where relevant.
6. Avoid unnecessary complexity.
7. Add useful comments where they improve understanding.
8. Do not invent requirements that the user has not requested.
9. Do not include explanations outside the code.
10. Do not include Markdown code fences.
11. Do not include headings or introductory text.

Return ONLY the generated source code.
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

        # Handle OpenRouter API errors
        if "error" in data:
            return {
                "generated_code": (
                    f"API Error: {data['error'].get('message', 'Unknown API error')}"
                )
            }

        # Validate API response
        if "choices" not in data or not data["choices"]:
            return {
                "generated_code": "Unexpected API response from OpenRouter."
            }

        generated_code = data["choices"][0]["message"]["content"]

        if not generated_code:
            return {
                "generated_code": "The AI did not generate any code. Please try again."
            }

        return {
            "generated_code": generated_code.strip()
        }

    except Exception as e:

        return {
            "generated_code": f"Server Error: {str(e)}"
        }
