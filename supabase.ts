import React, { useState, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';

const ACCEPTED_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/msword': 'doc',
  'text/plain': 'txt',
  'application/json': 'json',
  'text/html': 'html',
  'application/rtf': 'rtf',
  'text/rtf': 'rtf',
};

const ACCEPT_ATTR = Object.keys(ACCEPTED_TYPES).join(',') + ',.pdf,.docx,.doc,.txt,.json,.html,.rtf';

interface FileEntry {
  id: string;
  file: File;
  status: 'queued' | 'reading' | 'uploading' | 'done' | 'failed';
  error?: string;
}

interface BatchSummary {
  id: string;
  label: string;
  total_files: number;
  processed: number;
  failed: number;
  status: string;
  created_at: string;
}

const CONCURRENT_LIMIT = 20;

async function extractText(file: File, type: string): Promise<string> {
  if (type === 'pdf') {
    // For PDFs: read as binary and extract visible text via a simple heuristic
    // (a full PDF parser would require a heavy lib; we do best-effort text extraction)
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let text = '';
    for (let i = 0; i < bytes.length - 1; i++) {
      const c = bytes[i];
      if (c >= 0x20 && c < 0x7f) {
        text += String.fromCharCode(c);
      } else if (c === 0x0a || c === 0x0d) {
        text += '\n';
      }
    }
    // Collapse runs of non-printable garbage
    return text.replace(/[^\x20-\x7e\n]{3,}/g, ' ').replace(/ {4,}/g, ' ');
  }
  // For all text-based formats (docx treated as XML, rtf, html, txt, json)
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string) || '');
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

async function processFile(
  entry: FileEntry,
  batchId: string,
  fileRowId: string,
  onUpdate: (id: string, patch: Partial<FileEntry>) => void
) {
  const ext = entry.file.name.split('.').pop()?.toLowerCase() || 'txt';
  const mimeType = entry.file.type;
  const fileType = ACCEPTED_TYPES[mimeType] || ext;

  onUpdate(entry.id, { status: 'reading' });

  let rawText: string;
  try {
    rawText = await extractText(entry.file, fileType);
  } catch (err) {
    onUpdate(entry.id, { status: 'failed', error: 'Could not read file' });
    await supabase.from('resume_files').update({ status: 'failed', error_message: 'Could not read file' }).eq('id', fileRowId);
    return;
  }

  onUpdate(entry.id, { status: 'uploading' });

  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/parse-resume`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify({ file_id: fileRowId, raw_text: rawText, file_type: fileType }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = (body as { error?: string }).error || `HTTP ${res.status}`;
    onUpdate(entry.id, { status: 'failed', error: msg });
    return;
  }

  onUpdate(entry.id, { status: 'done' });
}

async function runConcurrent<T>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<void>
) {
  const iter = items[Symbol.iterator]();
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (let next = iter.next(); !next.done; next = iter.next()) {
      await fn(next.value);
    }
  });
  await Promise.all(workers);
}

interface ResumeUploadViewProps {
  onUploadComplete?: () => void;
}

export default function ResumeUploadView({ onUploadComplete }: ResumeUploadViewProps) {
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [batches, setBatches] = useState<BatchSummary[]>([]);
  const [dragging, setDragging] = useState(false);
  const [running, setRunning] = useState(false);
  const [batchLabel, setBatchLabel] = useState('');
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [tab, setTab] = useState<'upload' | 'history'>('upload');
  const fileRef = useRef<HTMLInputElement>(null);

  const loadBatches = useCallback(async () => {
    setLoadingBatches(true);
    const { data } = await supabase
      .from('resume_upload_batches')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    setBatches((data as BatchSummary[]) || []);
    setLoadingBatches(false);
  }, []);

  const addFiles = useCallback((incoming: File[]) => {
    const valid = incoming.filter(f => {
      const ext = f.name.split('.').pop()?.toLowerCase() || '';
      return ACCEPTED_TYPES[f.type] || ['pdf', 'docx', 'doc', 'txt', 'json', 'html', 'rtf'].includes(ext);
    });
    setFiles(prev => [
      ...prev,
      ...valid.map(f => ({ id: crypto.randomUUID(), file: f, status: 'queued' as const })),
    ]);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const items = Array.from(e.dataTransfer.files);
    addFiles(items);
  }, [addFiles]);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(Array.from(e.target.files));
    e.target.value = '';
  };

  const updateEntry = useCallback((id: string, patch: Partial<FileEntry>) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, ...patch } : f));
  }, []);

  const startProcessing = async () => {
    if (files.length === 0 || running) return;
    setRunning(true);

    // Create batch record
    const { data: batch, error: batchErr } = await supabase
      .from('resume_upload_batches')
      .insert({ total_files: files.length, status: 'processing', label: batchLabel || null })
      .select('id')
      .single();

    if (batchErr || !batch) {
      setRunning(false);
      return;
    }

    // Insert all file metadata rows upfront
    const fileRows = files.map(e => ({
      batch_id: batch.id,
      filename: e.file.name,
      file_type: ACCEPTED_TYPES[e.file.type] || e.file.name.split('.').pop()?.toLowerCase() || 'txt',
      file_size: e.file.size,
      status: 'pending',
    }));

    const { data: insertedFiles } = await supabase
      .from('resume_files')
      .insert(fileRows)
      .select('id');

    if (!insertedFiles) {
      setRunning(false);
      return;
    }

    // Map local entry id → db row id
    const dbIds = files.map((e, i) => ({ entry: e, dbId: insertedFiles[i]?.id as string }));

    await runConcurrent(dbIds, CONCURRENT_LIMIT, async ({ entry, dbId }) => {
      await processFile(entry, batch.id, dbId, updateEntry);
    });

    setRunning(false);
    setFiles([]);
    setBatchLabel('');
    setTab('history');
    loadBatches();
    onUploadComplete?.();
  };

  const removeFile = (id: string) => {
    if (running) return;
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  const clearAll = () => {
    if (!running) setFiles([]);
  };

  const queued = files.filter(f => f.status === 'queued').length;
  const processing = files.filter(f => f.status === 'reading' || f.status === 'uploading').length;
  const done = files.filter(f => f.status === 'done').length;
  const failed = files.filter(f => f.status === 'failed').length;
  const progress = files.length > 0 ? Math.round(((done + failed) / files.length) * 100) : 0;

  const statusColor: Record<FileEntry['status'], string> = {
    queued: 'text-slate-400',
    reading: 'text-blue-400',
    uploading: 'text-cyan-400',
    done: 'text-emerald-400',
    failed: 'text-red-400',
  };

  const statusLabel: Record<FileEntry['status'], string> = {
    queued: 'Queued',
    reading: 'Reading...',
    uploading: 'Parsing...',
    done: 'Done',
    failed: 'Failed',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Resume Upload</h2>
          <p className="text-slate-400 text-sm mt-1">Upload resumes in bulk — PDF, DOCX, TXT, JSON, HTML, RTF supported</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => { setTab('upload'); }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab === 'upload' ? 'bg-teal-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
          >
            Upload
          </button>
          <button
            onClick={() => { setTab('history'); loadBatches(); }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab === 'history' ? 'bg-teal-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
          >
            History
          </button>
        </div>
      </div>

      {tab === 'upload' && (
        <div className="space-y-4">
          {/* Drop zone */}
          <div
            onDragOver={e => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => fileRef.current?.click()}
            className={`relative border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all select-none ${
              dragging ? 'border-teal-400 bg-teal-900/20' : 'border-slate-600 hover:border-slate-500 hover:bg-slate-800/50'
            }`}
          >
            <input
              ref={fileRef}
              type="file"
              multiple
              accept={ACCEPT_ATTR}
              onChange={onFileChange}
              className="hidden"
            />
            <div className="w-14 h-14 bg-slate-700 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <svg className="w-7 h-7 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <p className="text-white font-semibold text-lg mb-1">Drop resumes here or click to browse</p>
            <p className="text-slate-400 text-sm">PDF · DOCX · DOC · TXT · JSON · HTML · RTF &mdash; unlimited files</p>
          </div>

          {/* Batch label + controls */}
          {files.length > 0 && (
            <div className="flex items-center gap-3">
              <input
                value={batchLabel}
                onChange={e => setBatchLabel(e.target.value)}
                placeholder="Batch label (optional)"
                disabled={running}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
              />
              <button
                onClick={startProcessing}
                disabled={running || files.length === 0}
                className="btn-primary flex items-center gap-2 whitespace-nowrap"
              >
                {running ? (
                  <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> Processing...</>
                ) : (
                  <><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>Upload {files.length.toLocaleString()} resume{files.length > 1 ? 's' : ''}</>
                )}
              </button>
              {!running && (
                <button onClick={clearAll} className="px-3 py-2 rounded-lg text-sm text-slate-400 hover:text-white hover:bg-slate-700 transition-colors">
                  Clear all
                </button>
              )}
            </div>
          )}

          {/* Progress bar */}
          {running && files.length > 0 && (
            <div className="card space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-300 font-medium">Processing {files.length.toLocaleString()} resumes</span>
                <span className="text-teal-400 font-semibold">{progress}%</span>
              </div>
              <div className="w-full bg-slate-700 rounded-full h-2">
                <div
                  className="bg-gradient-to-r from-teal-500 to-cyan-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex gap-4 text-xs text-slate-400">
                <span>Queued: <span className="text-white">{queued}</span></span>
                <span>Processing: <span className="text-cyan-400">{processing}</span></span>
                <span>Done: <span className="text-emerald-400">{done}</span></span>
                {failed > 0 && <span>Failed: <span className="text-red-400">{failed}</span></span>}
              </div>
            </div>
          )}

          {/* File list */}
          {files.length > 0 && (
            <div className="card p-0 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-700 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-300">{files.length.toLocaleString()} file{files.length > 1 ? 's' : ''} selected</span>
                <div className="flex gap-3 text-xs text-slate-400">
                  {done > 0 && <span className="text-emerald-400">{done} done</span>}
                  {failed > 0 && <span className="text-red-400">{failed} failed</span>}
                  {queued > 0 && <span>{queued} queued</span>}
                </div>
              </div>
              <div className="overflow-y-auto max-h-96 divide-y divide-slate-700/50">
                {files.slice(0, 500).map(entry => (
                  <div key={entry.id} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-700/30 transition-colors group">
                    <FileIcon ext={entry.file.name.split('.').pop()?.toLowerCase() || ''} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-white truncate">{entry.file.name}</p>
                      <p className="text-xs text-slate-500">{formatBytes(entry.file.size)}</p>
                    </div>
                    <span className={`text-xs font-medium ${statusColor[entry.status]}`}>
                      {entry.status === 'uploading' || entry.status === 'reading' ? (
                        <span className="flex items-center gap-1">
                          <span className="inline-block w-2 h-2 rounded-full bg-current animate-pulse" />
                          {statusLabel[entry.status]}
                        </span>
                      ) : (
                        statusLabel[entry.status]
                      )}
                    </span>
                    {entry.error && <span className="text-xs text-red-400 truncate max-w-32" title={entry.error}>{entry.error}</span>}
                    {!running && entry.status === 'queued' && (
                      <button onClick={() => removeFile(entry.id)} className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 transition-all">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    )}
                  </div>
                ))}
                {files.length > 500 && (
                  <div className="px-4 py-3 text-sm text-slate-400 text-center">
                    ...and {(files.length - 500).toLocaleString()} more files
                  </div>
                )}
              </div>
            </div>
          )}

          {files.length === 0 && (
            <div className="grid grid-cols-3 gap-4 pt-2">
              {[
                { icon: '📄', label: 'Multiple formats', desc: 'PDF, DOCX, TXT, JSON, HTML, RTF' },
                { icon: '⚡', label: 'Bulk processing', desc: `Up to ${CONCURRENT_LIMIT} resumes parsed in parallel` },
                { icon: '🧠', label: 'Smart parsing', desc: 'Skills, experience & education auto-extracted' },
              ].map(item => (
                <div key={item.label} className="card text-center">
                  <div className="text-2xl mb-2">{item.icon}</div>
                  <p className="text-sm font-medium text-white">{item.label}</p>
                  <p className="text-xs text-slate-400 mt-1">{item.desc}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-4">
          <button onClick={loadBatches} disabled={loadingBatches} className="text-sm text-teal-400 hover:text-teal-300 flex items-center gap-1 transition-colors">
            {loadingBatches ? <span className="animate-spin inline-block w-3 h-3 border border-teal-400 border-t-transparent rounded-full" /> : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            )}
            Refresh
          </button>
          {batches.length === 0 && !loadingBatches && (
            <div className="text-center py-12 text-slate-400">No upload batches yet</div>
          )}
          <div className="space-y-3">
            {batches.map(b => (
              <div key={b.id} className="card">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-white">{b.label || `Batch ${b.id.slice(0, 8)}`}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{new Date(b.created_at).toLocaleString()}</p>
                  </div>
                  <BatchStatusBadge status={b.status} />
                </div>
                <div className="mt-3">
                  <div className="flex gap-4 text-sm text-slate-400 mb-2">
                    <span>Total: <span className="text-white">{b.total_files.toLocaleString()}</span></span>
                    <span>Processed: <span className="text-emerald-400">{b.processed.toLocaleString()}</span></span>
                    {b.failed > 0 && <span>Failed: <span className="text-red-400">{b.failed.toLocaleString()}</span></span>}
                  </div>
                  {b.total_files > 0 && (
                    <div className="w-full bg-slate-700 rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-all ${b.failed > 0 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                        style={{ width: `${Math.round(((b.processed + b.failed) / b.total_files) * 100)}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function BatchStatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: 'badge-info',
    processing: 'badge-warning',
    complete: 'badge-success',
    failed: 'badge-error',
  };
  return <span className={`badge ${map[status] || 'badge-info'}`}>{status}</span>;
}

function FileIcon({ ext }: { ext: string }) {
  const colors: Record<string, string> = {
    pdf: 'bg-red-900/50 text-red-400',
    docx: 'bg-blue-900/50 text-blue-400',
    doc: 'bg-blue-900/50 text-blue-400',
    txt: 'bg-slate-700 text-slate-400',
    json: 'bg-amber-900/50 text-amber-400',
    html: 'bg-orange-900/50 text-orange-400',
    rtf: 'bg-purple-900/50 text-purple-400',
  };
  return (
    <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${colors[ext] || 'bg-slate-700 text-slate-400'}`}>
      {ext.toUpperCase().slice(0, 3)}
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
