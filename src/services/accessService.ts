import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type AccessStatus = 'pending' | 'approved' | 'rejected';

export interface AccessRequestDoc {
  uid: string;
  name: string;
  email: string;
  info: string;
  photoUrl: string;
  recordingUrl: string;
  status: AccessStatus;
  reviewedBy?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export async function uploadMedia(
  idToken: string,
  kind: 'photo' | 'recording',
  blob: Blob,
): Promise<string> {
  const contentType =
    blob.type || (kind === 'photo' ? 'image/jpeg' : 'video/webm');
  const res = await fetch(`/api/media/upload?kind=${kind}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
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
  idToken: string,
  mediaUrl: string,
): Promise<string> {
  if (!mediaUrl.startsWith('/api/media/')) {
    throw new Error('Invalid media URL');
  }
  const res = await fetch(mediaUrl, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!res.ok) {
    throw new Error('Failed to load protected media');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function submitAccessRequest(params: {
  uid: string;
  email: string;
  name: string;
  info: string;
  photoUrl: string;
  recordingUrl: string;
}): Promise<void> {
  const docPath = `accessRequests/${params.uid}`;
  const docRef = doc(db, 'accessRequests', params.uid);

  const trimmedName = params.name.trim().slice(0, 100);
  const trimmedInfo = params.info.trim().slice(0, 500);

  let existingSnap;
  try {
    existingSnap = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  if (!existingSnap.exists()) {
    try {
      await setDoc(docRef, {
        uid: params.uid,
        email: params.email,
        name: trimmedName,
        info: trimmedInfo,
        photoUrl: params.photoUrl,
        recordingUrl: params.recordingUrl,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
    return;
  }

  try {
    await updateDoc(docRef, {
      name: trimmedName,
      info: trimmedInfo,
      photoUrl: params.photoUrl,
      recordingUrl: params.recordingUrl,
      status: 'pending',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function reviewAccessRequest(
  requestId: string,
  adminUid: string,
  decision: 'approved' | 'rejected',
): Promise<void> {
  const docPath = `accessRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'accessRequests', requestId), {
      status: decision,
      reviewedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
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

export async function fetchCameraFeedback(idToken: string): Promise<CameraFeedbackEntry[]> {
  const res = await fetch('/api/camera-feedback', {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!res.ok) {
    throw new Error('Failed to load camera feedback');
  }
  const data = (await res.json()) as { feedback?: CameraFeedbackEntry[] };
  return data.feedback ?? [];
}
