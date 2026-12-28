# Portable image for the jobs collector (e.g. a Cloud Run job in asia-northeast1).
# Build from bots/jobs-bot: docker build -t grantdeck-jobs-bot .
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app/bots/jobs-bot

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
RUN useradd --create-home bot
USER bot

CMD ["python", "run_jobs.py"]
