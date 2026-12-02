import React, { useState, useRef } from 'react';
import axios from 'axios';

interface JobRecord {
  job_id: string;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  file_name?: string;
  download_url?: string;
  error_message?: string;
  dimensions?: string;
}

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [targetWidth, setTargetWidth] = useState(300);
  const [targetHeight, setTargetHeight] = useState(300);
  const [uploading, setUploading] = useState(false);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pollJobStatus = (jobId: string) => {
    const timer = setInterval(async () => {
      try {
        const res = await axios.get(`http://localhost:8000/jobs/${jobId}`);
        setJobs((prev) =>
          prev.map((j) => (j.job_id === jobId ? { ...j, ...res.data } : j))
        );
        if (res.data.status === 'COMPLETED' || res.data.status === 'FAILED') {
          clearInterval(timer);
        }
      } catch {
        clearInterval(timer);
      }
    }, 1000);
  };

  const handleDispatch = async () => {
    if (!file || uploading) return;
    setUploading(true);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('target_width', targetWidth.toString());
    formData.append('target_height', targetHeight.toString());

    try {
      const res = await axios.post('http://localhost:8000/files/upload', formData);
      const newJob: JobRecord = {
        job_id: res.data.job_id,
        status: 'QUEUED',
        file_name: file.name,
        dimensions: `${targetWidth}×${targetHeight}`,
      };
      setJobs((prev) => [newJob, ...prev]);
      pollJobStatus(res.data.job_id);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch {
      alert('Error: FastAPI server unreachable at http://localhost:8000');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#27341e', // Dark moss green background
      backgroundImage: `
        linear-gradient(rgba(0,0,0,0.2) 2px, transparent 2px),
        linear-gradient(90deg, rgba(0,0,0,0.2) 2px, transparent 2px)
      `,
      backgroundSize: '24px 24px',
      color: '#ffffff',
      fontFamily: 'Consolas, "SF Mono", Monaco, "Courier New", monospace',
      padding: '40px 20px',
      boxSizing: 'border-box'
    }}>
      <div style={{ maxWidth: '840px', margin: '0 auto' }}>

        {/* Header Block */}
        <header style={{
          backgroundColor: '#3b5368', // Deep sky-slate block
          border: '4px solid #162430',
          boxShadow: '0 6px 0 #0d1720',
          padding: '20px 24px',
          marginBottom: '24px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px'
        }}>
          <div>
            <h1 style={{
              margin: '0 0 6px 0',
              fontSize: '22px',
              fontWeight: 900,
              letterSpacing: '1px',
              textShadow: '2px 2px 0 #000'
            }}>
              OMNIFLOW // CLUSTER CONSOLE
            </h1>
            <div style={{ fontSize: '12px', color: '#cde4f7', textShadow: '1px 1px 0 #000' }}>
              Distributed Asynchronous Ingestion & Media Processing Pipeline
            </div>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <span style={telemetryBadgeStyle('#166534', '#bbf7d0', '#14532d')}>REDIS: ONLINE</span>
            <span style={telemetryBadgeStyle('#1e40af', '#bfdbfe', '#1e3a8a')}>S3: BOUND</span>
            <span style={telemetryBadgeStyle('#854d0e', '#fef08a', '#713f12')}>WORKERS: ARQ</span>
          </div>
        </header>

        {/* Execution Grid */}
        <section style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '20px',
          marginBottom: '28px'
        }}>

          {/* Grass Block Upload Station */}
          <div style={{
            border: '4px solid #161a10',
            boxShadow: '0 6px 0 #0d1009',
            backgroundColor: '#4e3422', // Rich readable dirt brown
            display: 'flex',
            flexDirection: 'column'
          }}>
            {/* Top Green Grass Cap */}
            <div style={{
              backgroundColor: '#4ade80',
              borderBottom: '4px solid #16a34a',
              padding: '10px 16px',
              fontWeight: 900,
              fontSize: '12px',
              color: '#052e16',
              letterSpacing: '0.5px'
            }}>
              ■ INGESTION_SLOT // DIRECT_S3_STREAM
            </div>

            {/* Upload Zone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              style={{
                flex: 1,
                padding: '30px 20px',
                textAlign: 'center',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                minHeight: '160px'
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />

              {file ? (
                <div style={{
                  backgroundColor: '#18181b',
                  border: '3px solid #3f3f46',
                  padding: '12px 18px',
                  width: '90%',
                  boxSizing: 'border-box'
                }}>
                  <div style={{ color: '#facc15', fontWeight: 700, fontSize: '13px', wordBreak: 'break-all' }}>
                    {file.name}
                  </div>
                  <div style={{ color: '#a1a1aa', fontSize: '11px', marginTop: '4px' }}>
                    {(file.size / 1024).toFixed(1)} KB — Ready to enqueue
                  </div>
                </div>
              ) : (
                <div style={{
                  border: '2px dashed #a1a1aa',
                  backgroundColor: 'rgba(0, 0, 0, 0.3)',
                  padding: '24px 16px',
                  width: '90%',
                  boxSizing: 'border-box'
                }}>
                  <div style={{ fontSize: '14px', fontWeight: 900, textShadow: '2px 2px 0 #000' }}>
                    [ CLICK TO SELECT ARTIFACT ]
                  </div>
                  <div style={{ fontSize: '11px', color: '#e4e4e7', marginTop: '6px' }}>
                    Binary streams to LocalStack S3 raw/
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Obsidian / Control Station */}
          <div style={{
            backgroundColor: '#18181b',
            border: '4px solid #09090b',
            boxShadow: '0 6px 0 #000000',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between'
          }}>
            <div>
              <div style={{
                color: '#c084fc',
                fontWeight: 900,
                fontSize: '12px',
                borderBottom: '2px solid #3f3f46',
                paddingBottom: '8px',
                marginBottom: '16px'
              }}>
                ■ TASK_PARAMETERS // PILLOW RESIZE
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '11px', color: '#d4d4d8', marginBottom: '6px' }}>
                  TARGET_WIDTH (PX)
                </label>
                <input
                  type="number"
                  value={targetWidth}
                  onChange={(e) => setTargetWidth(Number(e.target.value))}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '11px', color: '#d4d4d8', marginBottom: '6px' }}>
                  TARGET_HEIGHT (PX)
                </label>
                <input
                  type="number"
                  value={targetHeight}
                  onChange={(e) => setTargetHeight(Number(e.target.value))}
                  style={inputStyle}
                />
              </div>
            </div>

            <button
              onClick={handleDispatch}
              disabled={!file || uploading}
              style={{
                marginTop: '20px',
                backgroundColor: !file || uploading ? '#3f3f46' : '#22c55e',
                border: '3px solid #ffffff',
                borderRightColor: !file || uploading ? '#18181b' : '#14532d',
                borderBottomColor: !file || uploading ? '#18181b' : '#14532d',
                color: !file || uploading ? '#a1a1aa' : '#052e16',
                padding: '12px',
                fontFamily: 'inherit',
                fontWeight: 900,
                fontSize: '13px',
                cursor: !file || uploading ? 'not-allowed' : 'pointer',
                letterSpacing: '0.5px'
              }}
            >
              {uploading ? 'ENQUEUING TO REDIS...' : 'DISPATCH TASK TO ARQ'}
            </button>
          </div>
        </section>

        {/* Ledger Block */}
        <section style={{
          backgroundColor: '#334155', // Slate block
          border: '4px solid #0f172a',
          boxShadow: '0 6px 0 #020617',
          padding: '20px'
        }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
            color: '#f8fafc',
            fontWeight: 900,
            fontSize: '13px',
            textShadow: '2px 2px 0 #000'
          }}>
            <span>■ POSTGRES_AUDIT_LOG // DISPATCHED TASKS</span>
            <span>TOTAL: {jobs.length}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {jobs.length === 0 ? (
              <div style={{
                backgroundColor: '#1e293b',
                padding: '24px',
                textAlign: 'center',
                color: '#94a3b8',
                border: '2px dashed #475569',
                fontSize: '12px'
              }}>
                No jobs dispatched in current session. Drop an image above to start.
              </div>
            ) : (
              jobs.map((job) => (
                <div
                  key={job.job_id}
                  style={{
                    backgroundColor: '#1e293b',
                    border: '3px solid #0f172a',
                    padding: '12px 16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px'
                  }}
                >
                  <div style={{ minWidth: '220px' }}>
                    <div style={{ fontWeight: 700, color: '#f8fafc', fontSize: '13px' }}>
                      {job.file_name || 'Uploaded File'}
                    </div>
                    <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>
                      ID: #{job.job_id.slice(0, 8)}... | TARGET: {job.dimensions}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={statusBadgeStyle(job.status)}>
                      {job.status}
                    </span>

                    {job.download_url ? (
                      <a
                        href={job.download_url}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          backgroundColor: '#facc15',
                          border: '2px solid #ffffff',
                          borderRightColor: '#854d0e',
                          borderBottomColor: '#854d0e',
                          color: '#422006',
                          padding: '6px 12px',
                          textDecoration: 'none',
                          fontWeight: 900,
                          fontSize: '11px'
                        }}
                      >
                        DOWNLOAD ARTIFACT
                      </a>
                    ) : (
                      <span style={{ fontSize: '11px', color: '#64748b' }}>PROCESSING...</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  backgroundColor: '#09090b',
  border: '3px solid #3f3f46',
  color: '#f4f4f5',
  padding: '8px 10px',
  fontFamily: 'inherit',
  fontWeight: 700,
  fontSize: '13px'
};

function telemetryBadgeStyle(bg: string, text: string, border: string): React.CSSProperties {
  return {
    fontSize: '11px',
    fontWeight: 900,
    backgroundColor: bg,
    color: text,
    padding: '4px 8px',
    border: `2px solid ${border}`
  };
}

function statusBadgeStyle(status: string): React.CSSProperties {
  switch (status) {
    case 'COMPLETED':
      return { backgroundColor: '#15803d', color: '#f0fdf4', border: '2px solid #22c55e', padding: '4px 8px', fontSize: '11px', fontWeight: 900 };
    case 'PROCESSING':
      return { backgroundColor: '#a16207', color: '#fefce8', border: '2px solid #eab308', padding: '4px 8px', fontSize: '11px', fontWeight: 900 };
    case 'FAILED':
      return { backgroundColor: '#b91c1c', color: '#fef2f2', border: '2px solid #ef4444', padding: '4px 8px', fontSize: '11px', fontWeight: 900 };
    default:
      return { backgroundColor: '#334155', color: '#f8fafc', border: '2px solid #64748b', padding: '4px 8px', fontSize: '11px', fontWeight: 900 };
  }
}