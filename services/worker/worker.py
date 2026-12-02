import io
import os
import boto3
from botocore.client import Config
from PIL import Image
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from arq.connections import RedisSettings
from arq.worker import func


REDIS_HOST = os.getenv("REDIS_HOST", "redis")
REDIS_PORT = int(os.getenv("REDIS_PORT", 6379))

# LocalStack S3 configuration
S3_ENDPOINT = os.getenv("S3_ENDPOINT", "http://localstack:4566")
S3_BUCKET = os.getenv("S3_BUCKET", "omniflow-uploads")

# Database configuration
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://omni:omnipassword@postgres:5432/omniflow"
)

s3 = boto3.client(
    "s3",
    endpoint_url=S3_ENDPOINT,
    aws_access_key_id="test",
    aws_secret_access_key="test",
    region_name="us-east-1",
    config=Config(s3={"addressing_style": "path"})
)

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(bind=engine)


def update_job_state(job_id : str, status:str, output_key : str = None, error: str = None):
    with SessionLocal() as db:
        db.execute(
        text("""
        UPDATE jobs 
        SET status = :status,
            output_file_key = :output_key,
            error_message = :error,
            updated_at = NOW() 
        WHERE id = :id
        """),
        {
            "status": status,
            "output_key": output_key,
            "error": error,
            "id": job_id
        }
        )
        db.commit()

async def process_media_task(ctx, job_id:str, task_type:str, file_key:str, params:dict):
    print(f"\n[Worker] Start Job {job_id} | File: {file_key}")
    update_job_state(job_id, "PROCESSING")

    try:
        # 1. Download source image from S3 into memory
        input_stream = io.BytesIO()
        s3.download_fileobj(S3_BUCKET, file_key, input_stream)
        input_stream.seek(0)

        # 2. Resize using Pillow
        with Image.open(input_stream) as img:
            target_w = params.get("width", 300)
            target_h = params.get("height", 300)
            
            img.thumbnail(
                (target_w,target_h),
                Image.Resampling.LANCZOS
            )

            output_stream = io.BytesIO()
            img_format = img.format if img.format else "PNG"

            img.save(output_stream, format=img_format)
            output_stream.seek(0)

        # 3. Upload processed image to S3 under processed/
        filename = file_key.split("/")[-1]
        output_key = f"processed/{filename}"

        s3.upload_fileobj(
            output_stream,
            S3_BUCKET,
            output_key,
            ExtraArgs={
                "ContentType" : f"image/{img_format.lower()}"
            }
        )

        print(f"[Worker] SUCCESS: Saved output to s3://{S3_BUCKET}/{output_key}\n")

        update_job_state(
            job_id,
            "COMPLETED",
            output_key=output_key
        )

        return {
            "status" : "SUCCESS",
            "job_id" : job_id,
            "output_key" : output_key
        }
    except Exception as e:
        print(f"[Worker] FAILED: {str(e)}")
        update_job_state(job_id, "FAILED", error=str(e))
        raise e

class WorkerSettings:
    functions = [process_media_task]
    redis_settings = RedisSettings(host=REDIS_HOST, port=REDIS_PORT)