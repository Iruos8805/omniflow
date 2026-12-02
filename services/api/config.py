from pydantic_settings import BaseSettings
import os

class Settings(BaseSettings):
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6380
    DATABASE_URL: str = os.getenv(
    "DATABASE_URL",
    "postgresql://omni:omnipassword@postgres:5432/omniflow"
)
    S3_ENDPOINT: str = os.getenv("S3_ENDPOINT", "http://localstack:4566")
    AWS_ACCESS_KEY_ID: str = "test"
    AWS_SECRET_ACCESS_KEY: str = "test"
    AWS_REGION: str = "us-east-1"
    S3_BUCKET: str = "omniflow-uploads"


    class Config:
        env_file = ".env"

settings = Settings()