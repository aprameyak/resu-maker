import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/database';

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const userId = request.nextUrl.searchParams.get('userId')?.trim() || '';
    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }
    const resume = await prisma.resume.findFirst({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
    });
    return NextResponse.json({ resume: resume || null });
  } catch (error) {
    console.error('Error loading resume:', error);
    return NextResponse.json({ error: 'Failed to load resume' }, { status: 500 });
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json().catch(() => null);
    const userId = typeof body?.userId === 'string' ? body.userId.trim() : '';
    const sections = body?.sections;
    if (!userId || !Array.isArray(sections)) {
      return NextResponse.json({ error: 'userId and sections are required' }, { status: 400 });
    }
    const title = typeof body?.title === 'string' ? body.title : 'Untitled Resume';
    const template = typeof body?.template === 'string' ? body.template : 'modern';
    const resumeId = typeof body?.id === 'string' ? body.id : undefined;

    const resume = resumeId
      ? await prisma.resume.update({
          where: { id: resumeId },
          data: { title, template, content: sections },
        })
      : await prisma.resume.create({
          data: { userId, title, template, content: sections },
        });

    return NextResponse.json({ resume }, { status: resumeId ? 200 : 201 });
  } catch (error) {
    console.error('Error saving resume:', error);
    return NextResponse.json({ error: 'Failed to save resume' }, { status: 500 });
  }
}
