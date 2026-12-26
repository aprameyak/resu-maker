import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/database';

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json().catch(() => null);
    const userId = typeof body?.userId === 'string' ? body.userId.trim() : '';
    const action = typeof body?.action === 'string' ? body.action.trim() : '';
    if (!userId || !action) {
      return NextResponse.json({ error: 'userId and action are required' }, { status: 400 });
    }
    const metadata = body?.metadata && typeof body.metadata === 'object' ? body.metadata : {};
    const record = await prisma.userAction.create({
      data: { userId, action, metadata },
    });
    return NextResponse.json({ id: record.id }, { status: 201 });
  } catch (error) {
    console.error('Error saving user action:', error);
    return NextResponse.json({ error: 'Failed to save user action' }, { status: 500 });
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const userId = request.nextUrl.searchParams.get('userId')?.trim() || '';
    if (!userId) {
      return NextResponse.json({ error: 'userId is required' }, { status: 400 });
    }
    const actions = await prisma.userAction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    const actionCounts: Record<string, number> = {};
    for (const item of actions) {
      actionCounts[item.action] = (actionCounts[item.action] || 0) + 1;
    }
    const resumeCount = await prisma.resume.count({ where: { userId } });
    return NextResponse.json({
      resumeCount,
      actionCounts,
      totalActions: actions.length,
    });
  } catch (error) {
    console.error('Error loading user actions:', error);
    return NextResponse.json({ resumeCount: 0, actionCounts: {}, totalActions: 0 });
  }
}
