'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../contexts/AuthContext';
import ResumePreview from '../components/ResumePreview';
import ResumeExporter from '../components/ResumeExporter';
import { SectionType } from '../constants';

export const dynamic = 'force-dynamic';

interface Section {
  id: string;
  type: SectionType;
  title: string;
  content: string;
}

export default function PreviewPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [sections, setSections] = useState<Section[]>([]);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/auth');
    }
  }, [user, loading, router]);

  useEffect(() => {
    const raw = sessionStorage.getItem('resumaker-preview');
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) setSections(parsed);
    } catch {
      setSections([]);
    }
  }, []);

  if (loading || !user) return null;

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #eff6ff 0%, #ffffff 50%, #eef2ff 100%)',
      padding: '80px 16px 64px 16px'
    }}>
      <div style={{ maxWidth: '1024px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: '36px', fontWeight: 'bold', color: '#111827' }}>Preview & Export</h1>
          <button
            onClick={() => router.push('/create')}
            style={{
              padding: '12px 20px',
              border: '1px solid #2563eb',
              borderRadius: '8px',
              background: 'transparent',
              color: '#2563eb',
              cursor: 'pointer'
            }}
          >
            Back to editor
          </button>
        </div>
        {sections.length === 0 ? (
          <p style={{ color: '#4b5563' }}>No resume sections to preview. Go back to the editor and add content first.</p>
        ) : (
          <>
            <ResumePreview sections={sections} />
            <ResumeExporter sections={sections} />
          </>
        )}
      </div>
    </div>
  );
}
