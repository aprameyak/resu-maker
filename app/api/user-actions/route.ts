import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/database';
import { authOptions } from '@/lib/authOptions';

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const body = await request.json().catch(() => null);
    const action = typeof body?.action === 'string' ? body.action.trim() : '';
    if (!action) {
      return NextResponse.json({ error: 'action is required' }, { status: 400 });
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
