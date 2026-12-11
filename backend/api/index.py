"""Vercel Serverless entrypoint for the Home Nest FastAPI backend."""

from app.main import create_app

app = create_app()
