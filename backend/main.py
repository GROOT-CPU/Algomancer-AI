import os
import requests

from dotenv import load_dotenv
from fastapi import FastAPI
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware


# Load local .env file (Render uses its own environment variables)
load_dotenv()

# Read OpenRouter API key securely
API_KEY = os.getenv("OPENROUTER_API_KEY")

app = FastAPI()

# Allow frontend connection
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request structure for code conversion
class CodeRequest(BaseModel):
    code: str
    input_language: str
    output_language: str


# Request structure for code explanation
class ExplainRequest(BaseModel):
    code: str
    input_language: str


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
