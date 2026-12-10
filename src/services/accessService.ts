import { getSupabaseClient } from '../supabase';

export type AccessStatus = 'pending' | 'approved' | 'rejected';

export interface AccessRequestDoc {
  uid: string;
  name: string;
  email: string;
  info: string;
  photoUrl: string;
  recordingUrl: string;
  status: AccessStatus;
  reviewedBy?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface AccessRequestRow {
  uid: string;
  name: string;
  email: string;
  info: string;
  photo_url: string;
  recording_url: string;
  status: AccessStatus;
  reviewed_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export function mapAccessRequestRow(row: AccessRequestRow): AccessRequestDoc {
  return {
    uid: row.uid,
    name: row.name,
    email: row.email,
    info: row.info,
    photoUrl: row.photo_url,
    recordingUrl: row.recording_url,
    status: row.status,
    reviewedBy: row.reviewed_by ?? null,
    createdAt: row.created_at ?? null,
    updatedAt: row.updated_at ?? null,
  };
}

export async function uploadMedia(
  accessToken: string,
  kind: 'photo' | 'recording',
  blob: Blob,
): Promise<string> {
  const contentType =
    blob.type || (kind === 'photo' ? 'image/jpeg' : 'video/webm');
  const res = await fetch(`/api/media/upload?kind=${kind}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': contentType,
    },
    body: blob,
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || `Failed to upload ${kind}`);
  }

  const data = (await res.json()) as { url: string };
  return data.url;
}

export async function fetchProtectedMediaObjectUrl(
  accessToken: string,
  mediaUrl: string,
): Promise<string> {
  if (!mediaUrl.startsWith('/api/media/')) {
    throw new Error('Invalid media URL');
  }
  const res = await fetch(mediaUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!res.ok) {
    throw new Error('Failed to load protected media');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function getAccessRequest(uid: string): Promise<AccessRequestDoc | null> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('access_requests')
    .select('*')
    .eq('uid', uid)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Failed to fetch access request.');
  }

  return data ? mapAccessRequestRow(data as AccessRequestRow) : null;
}

export async function listAccessRequests(): Promise<AccessRequestDoc[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('access_requests')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    throw new Error(error.message || 'Failed to load access requests.');
  }

  return (data || []).map((row) => mapAccessRequestRow(row as AccessRequestRow));
}

export async function submitAccessRequest(params: {
  uid: string;
  email: string;
  name: string;
  info: string;
  photoUrl: string;
  recordingUrl: string;
}): Promise<void> {
  const supabase = getSupabaseClient();
  const trimmedName = params.name.trim().slice(0, 100);
  const trimmedInfo = params.info.trim().slice(0, 500);

  const { data: existing, error: fetchError } = await supabase
    .from('access_requests')
    .select('uid, status')
    .eq('uid', params.uid)
    .maybeSingle();

  if (fetchError) {
    throw new Error(fetchError.message || 'Failed to check existing access request.');
  }

  if (!existing) {
    const { error: insertError } = await supabase.from('access_requests').insert({
      uid: params.uid,
      email: params.email,
      name: trimmedName,
      info: trimmedInfo,
      photo_url: params.photoUrl,
      recording_url: params.recordingUrl,
      status: 'pending',
    });

    if (insertError) {
      throw new Error(insertError.message || 'Failed to submit access request.');
    }
    return;
  }

  const { error: updateError } = await supabase
    .from('access_requests')
    .update({
      name: trimmedName,
      info: trimmedInfo,
      photo_url: params.photoUrl,
      recording_url: params.recordingUrl,
      status: 'pending',
      reviewed_by: null,
    })
    .eq('uid', params.uid);

  if (updateError) {
    throw new Error(updateError.message || 'Failed to update access request.');
  }
}

export async function reviewAccessRequest(
  requestId: string,
  adminUid: string,
  decision: 'approved' | 'rejected',
): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('access_requests')
    .update({
      status: decision,
      reviewed_by: adminUid,
    })
    .eq('uid', requestId);

  if (error) {
    throw new Error(error.message || 'Failed to update access decision.');
  }
}

export interface CameraFeedbackEntry {
  id: string;
  errorName: string;
  reason: string;
  mediaDevicesAvailable: boolean;
  note: string;
  createdAt: string;
}

export async function reportCameraBlockedFeedback(payload: {
  errorName: string;
  reason: string;
  mediaDevicesAvailable: boolean;
  note?: string;
}): Promise<void> {
  const res = await fetch('/api/camera-feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error('Failed to send camera feedback to backend.');
  }
}

export async function fetchCameraFeedback(accessToken: string): Promise<CameraFeedbackEntry[]> {
  const res = await fetch('/api/camera-feedback', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!res.ok) {
    throw new Error('Failed to load camera feedback');
  }
  const data = (await res.json()) as { feedback?: CameraFeedbackEntry[] };
  return data.feedback ?? [];
}
