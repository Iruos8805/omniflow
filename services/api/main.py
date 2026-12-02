import os
import uuid
import boto3
from pydantic import BaseModel
from botocore.client import Config
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Depends
from arq import create_pool
from arq.connections import RedisSettings
from config import settings
from contextlib import asynccontextmanager
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from database import init_db, get_db, JobRecord, JobStatus

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    try:
        s3_client.head_bucket(Bucket=settings.S3_BUCKET)
    except Exception:
        s3_client.create_bucket(Bucket=settings.S3_BUCKET)
        print(f"[API] Initialized S3 bucket: {settings.S3_BUCKET}")

    yield

app = FastAPI(title="Omniflow API Gateway", version="1.0.0", lifespan=lifespan)

# S3 Client configured for LocalStack
s3_client = boto3.client(
    "s3",
    endpoint_url = settings.S3_ENDPOINT,
    aws_access_key_id = settings.AWS_ACCESS_KEY_ID,
    aws_secret_access_key = settings.AWS_SECRET_ACCESS_KEY,
    region_name = settings.AWS_REGION,
    config=Config(s3={"addressing_style": "path"})
)

class JobRequest(BaseModel):
    task_type:str
    file_key:str
    params:dict={}

@app.get("/healthz")
async def health_check():
    return {"status": "ok", "service": "omniflow-api"}

@app.post("/jobs/enqueue")
async def enqueue_job(job_req: JobRequest):
    job_id = str(uuid.uuid4())
    redis_conn = await create_pool(
        RedisSettings(
            host = settings.REDIS_HOST,
            port = settings.REDIS_PORT
        )
    )
    
    await redis_conn.enqueue_job(
        "process_media_task",
        job_id=job_id,
        task_type = job_req.task_type,
        file_key = job_req.file_key,
        params = job_req.params,
        _job_id = job_id
    )

    return {
        "status" : "QUEUED",
        "job_id" : job_id,
        "message" : f"Task '{job_req.task_type}' successfully enqueued."
    }

@app.post("/files/upload")
async def upload_and_process(
    file: UploadFile = File(...),
    target_width : int = Form(300),
    target_height : int = Form(300),
    db: Session = Depends(get_db)
):
    job_id = str(uuid.uuid4())
    extension = file.filename.split(".")[-1] if "." in file.filename else "png"
    raw_s3_key = f"raw/{job_id}.{extension}"

    try:
        s3_client.upload_fileobj(
            file.file,
            settings.S3_BUCKET,
            raw_s3_key,
            ExtraArgs = {"ContentType": file.content_type or "image/png"}
        )
    except Exception as e :
        raise HTTPException(
            status_code = 500,
            detail=f"S3 Upload failed: {str(e)}"
        )

    # 2. Record initial state in PostgreSQL
    job_record = JobRecord(
        id = job_id,
        task_type = "resize_image",
        status = JobStatus.QUEUED,
        input_file_key = raw_s3_key,
        params = {
            "width" : target_width,
            "height" : target_height
        }
    )

    db.add(job_record)
    db.commit()

    # 3. Enqueue the processing job in Redis
    redis_conn = await create_pool(
        RedisSettings(
            host = settings.REDIS_HOST,
            port = settings.REDIS_PORT
        )
    )

    await redis_conn.enqueue_job(
        "process_media_task",
        job_id = job_id,
        task_type = "resize_image",
        file_key = raw_s3_key,
        params = {"width" : target_width, "height" : target_height},
        _job_id = job_id
    )

    return {
            "status": "QUEUED",
            "job_id": job_id,
            "input_file": raw_s3_key,
            "bucket": settings.S3_BUCKET,
        }

app.add_middleware(CORSMiddleware,
                   allow_origins = ["*"],
                   allow_credentials = True,
                   allow_methods = ["*"],
                   allow_headers = ["*"])

@app.get("/jobs/{job_id}")
def get_job_status(job_id: str, db: Session = Depends(get_db)):
    job = db.query(JobRecord).filter(
        JobRecord.id == job_id
    ).first()

    if not job:
        raise HTTPException(
            status_code=404,
            detail="Job not found"
        )

    download_url = None

    if job.status == JobStatus.COMPLETED and job.output_file_key:
        download_url = s3_client.generate_presigned_url(
            ClientMethod = "get_object",
            Params = {
                "Bucket" : settings.S3_BUCKET,
                "Key" : job.output_file_key
            },
            ExpiresIn = 3600
        )

    s3_public_endpoint = os.getenv("S3_PUBLIC_ENDPOINT", "http://localhost:4566")
    #check
    if "localstack:4566" in download_url:
        download_url = download_url.replace(
            "http://localstack:4566", s3_public_endpoint
        )

    return {
        "job_id": job.id,
        "task_type": job.task_type,
        "status": job.status,
        "input_file_key": job.input_file_key,
        "output_file_key": job.output_file_key,
        "download_url": download_url,
        "created_at": job.created_at,
        "updated_at": job.updated_at
    }
