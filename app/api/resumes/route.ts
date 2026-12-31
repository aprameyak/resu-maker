import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/database';
import { authOptions } from '@/lib/authOptions';

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const sections = body?.sections;
    if (!Array.isArray(sections)) {
      return NextResponse.json({ error: 'sections is required' }, { status: 400 });
    }
    const title = typeof body?.title === 'string' ? body.title : 'Untitled Resume';
    const template = typeof body?.template === 'string' ? body.template : 'modern';
    const resumeId = typeof body?.id === 'string' ? body.id : undefined;

    if (resumeId) {
      const existing = await prisma.resume.findUnique({ where: { id: resumeId } });
      if (!existing || existing.userId !== userId) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
      }
    }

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
