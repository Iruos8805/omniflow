FROM python:3.12-slim-bookworm

COPY --from=ghcr.io/astral-sh/uv:latest /uv /bin/uv

WORKDIR /app

ENV PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app

COPY pyproject.toml uv.lock* ./
RUN uv pip install --system --no-cache -r pyproject.toml

COPY . .

RUN groupadd -r omni && useradd -r -g omni omni && \
    chown -R omni:omni /app

USER omni

CMD ["python", "-m", "arq", "worker.WorkerSettings"]