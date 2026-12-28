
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


# Request structure
class CodeRequest(BaseModel):
    code: str
    input_language: str
    output_language: str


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

        # API error handling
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


